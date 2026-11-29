import { standardMovesInto } from "./standardMovegen.js";
import { Board96 } from "../nativeBoard96.js";
import { nativeFromLegacyPosition, nativePositionProjection, normalizeNativeWord, moveFromNativeWord, nativeWordFromMove } from "./nativePositionBridge.js";
// src/chess.ts — core chess rules, Position/Setup, dests, isLegal, isCheck, perft etc
// MIT gigachess, clean-room from specs + FIDE notes (no G P L)

import * as sq from "../squareSet.js";
import type { SquareSet } from "../squareSet.js";
import * as board from "./board.js";
import { Board, type Undo as BoardUndo, type NullUndo } from "./board.js";
import * as attacks from "../attacks.js";
import { Color, Role } from "../types.js";
import type { Setup, Move, Result, CastlingRights, Position } from "../types.js";
import { opposite, squareFile, squareRank, parseSquare, squareName } from "../util.js";
import { zobristTablesLoaded, zobristAfterMove, zobristAfterNullMove, calculateZobrist, zobristHex, epIsHashable, keyLo, keyHi, IDX_EP } from "../zobrist.js";
import type { ZobristKey } from "../zobrist.js";
import { parseFen, makeFen } from "./fen.js";
import { parseSan, makeSan, parseUci, makeUci } from "./san.js";
import {
  packOf,
  packedToMoves,
  isNullMove,
  nullMove,
  PROMO_NONE,
  PROMO_KNIGHT,
  PROMO_BISHOP,
  PROMO_ROOK,
  PROMO_QUEEN,
} from "../packedMove.js";
import { build as buildTreeWrapper, pgnImport as pgnImportData } from "../chesstree.js";
import type { TreeNode, TreeWrapper } from "../chesstree.js";
import { pieceAt } from "./board.js";
import {
  CASTLE_WK,
  CASTLE_WQ,
  CASTLE_BK,
  CASTLE_BQ,
  CASTLE_CLEAR_STD,
  CASTLING_RIGHTS_TABLE,
  PLAN_WHITE_K,
  PLAN_WHITE_Q,
  PLAN_BLACK_K,
  PLAN_BLACK_Q,
  getCastlingMask,
  CASTLE_PATH_LO,
  CASTLE_PATH_HI,
  CASTLE_TRAVERSAL_WHITE,
  CASTLE_TRAVERSAL_BLACK,
} from "../castling.js";


// helpers

export function isCheck(pos: Position): boolean {
  if (pos.checkers !== undefined) {
    return ((pos.checkers.lo | pos.checkers.hi) !== 0);
  }
  const ksq = board.kingSquare(pos.board, pos.turn);
  if (ksq === undefined) return false;
  const attacker = opposite(pos.turn);
  return attacks.isAttacked(pos.board, ksq, attacker);
}

export function kingAttackers(pos: Position, color: Color): SquareSet {
  return attacks.kingAttackers(pos.board, color);
}

/**
 * In-check test computed FRESH from the attack tables — never from the cached
 * `checkers` bitboard.
 *
 * The null-move legality gate must use this: a caller that reached a pass
 * through a cache-free make holds a `checkers` value describing some earlier
 * position, and reading it would accept or refuse the wrong positions. The scan
 * costs one `attackersTo` on a path taken roughly once per ten thousand plies.
 * Mirrors gigachess-rs `make_null_move` (board.rs).
 */
export function isCheckFresh(pos: Position): boolean {
  const ksq = board.kingSquare(pos.board, pos.turn);
  if (ksq === undefined) return false;
  const them = opposite(pos.turn);
  return !sq.isEmpty(attacks.attackersTo(pos.board, ksq, them, pos.board.occupied));
}

/**
 * A pass is legal iff the side to move is NOT in check (a null move answers no
 * check). Always judged from the attack tables — see {@link isCheckFresh}.
 */
export function isNullMoveLegal(pos: Position): boolean {
  return !isCheckFresh(pos);
}

// insufficient material per spec
export function isInsufficientMaterial(pos: Position): boolean {
  const b = pos.board;
  // only kings
  if (sq.equals(b.occupied, b.king)) return true;
  // count pieces
  const whitePawns = sq.popcnt(sq.and(b.white, b.pawn));
  const blackPawns = sq.popcnt(sq.and(b.black, b.pawn));
  const whiteRooks = sq.popcnt(sq.and(b.white, b.rook));
  const blackRooks = sq.popcnt(sq.and(b.black, b.rook));
  const whiteQueens = sq.popcnt(sq.and(b.white, b.queen));
  const blackQueens = sq.popcnt(sq.and(b.black, b.queen));
  if (whitePawns > 0 || blackPawns > 0 || whiteRooks > 0 || blackRooks > 0 || whiteQueens > 0 || blackQueens > 0) {
    return false;
  }
  const whiteKnights = sq.popcnt(sq.and(b.white, b.knight));
  const blackKnights = sq.popcnt(sq.and(b.black, b.knight));
  const whiteBishops = sq.popcnt(sq.and(b.white, b.bishop));
  const blackBishops = sq.popcnt(sq.and(b.black, b.bishop));

  const totalKnights = whiteKnights + blackKnights;
  const totalBishops = whiteBishops + blackBishops;

  // K vs K already handled
  // K+B vs K, K+N vs K
  if (totalKnights === 1 && totalBishops === 0) return true;
  if (totalBishops === 1 && totalKnights === 0) return true;

  // K+B vs K+B same color bishops
  if (totalBishops === 2 && totalKnights === 0) {
    // find bishop squares
    let firstB = sq.first(sq.or(sq.and(b.white, b.bishop), sq.and(b.black, b.bishop)));
    // Actually need both bishops
    const bishops = sq.or(sq.and(b.white, b.bishop), sq.and(b.black, b.bishop));
    const iter = [...sq.iter(bishops)];
    if (iter.length === 2) {
      const c1 = (squareFile(iter[0]) + squareRank(iter[0])) % 2;
      const c2 = (squareFile(iter[1]) + squareRank(iter[1])) % 2;
      if (c1 === c2) return true;
    }
  }

  // K+B vs K+B same color insufficient, opposite color sufficient -> false
  // K+N vs K+N etc not insufficient
  return false;
}

export function isFiftyMoveDraw(pos: Position): boolean {
  return (pos.halfmoves ?? pos.halfmove ?? 0) >= 100;
}
export function isSeventyFiveMoveDraw(pos: Position): boolean {
  return (pos.halfmoves ?? pos.halfmove ?? 0) >= 150;
}

export function isThreefoldRepetition(history: Position[]): boolean {
  if (history.length < 3) return false;
  const last = history[history.length - 1];
  let count = 0;
  for (const h of history) {
    if (positionsEqualForRepetition(h, last)) count++;
    if (count >= 3) return true;
  }
  return false;
}
export function isFivefoldRepetition(history: Position[]): boolean {
  if (history.length < 5) return false;
  const last = history[history.length - 1];
  let count = 0;
  for (const h of history) if (positionsEqualForRepetition(h, last)) count++;
  return count >= 5;
}

/**
 * FIDE repetition key, matching gigachess-rs `Board::repetition_key()`.
 * Polyglot Zobrist hashing deliberately remains pseudo-legal EP-based;
 * this key excludes the EP contribution when there is no LEGAL EP capture.
 * Requires `ensureZobristLoaded()` to have completed, like other key APIs.
 */
export function repetitionKey(pos: Position): ZobristKey {
  if (!zobristTablesLoaded() || !keyLo || !keyHi) {
    throw new Error("zobrist tables not loaded — call ensureZobristLoaded() first");
  }
  // Match Rust's cached-hash fast path for stateful Boards, while still
  // supporting immutable parsed Setups without incremental hash fields.
  const key = pos.zobristLo !== undefined && pos.zobristHi !== undefined
    ? { lo: pos.zobristLo, hi: pos.zobristHi }
    : calculateZobrist(pos);
  const ep = pos.epSquare;
  if (ep === null || !epIsHashable(pos, ep, pos.turn) || legalRepetitionEp(pos) !== null) {
    return key;
  }
  const idx = IDX_EP + (ep & 7);
  return { lo: (key.lo ^ keyLo[idx]) >>> 0, hi: (key.hi ^ keyHi[idx]) >>> 0 };
}

function positionsEqualForRepetition(a: Position, b: Position): boolean {
  if (a.turn !== b.turn) return false;
  if (!board.boardEquals(a.board, b.board)) return false;
  // castling sets equality
  if (a.castling.white.size !== b.castling.white.size) return false;
  if (a.castling.black.size !== b.castling.black.size) return false;
  for (const s of a.castling.white) if (!b.castling.white.has(s)) return false;
  for (const s of a.castling.black) if (!b.castling.black.has(s)) return false;
  // FIDE repetition requires identical LEGAL moves. Polyglot's hash instead
  // includes a geometrically capturable EP file, and must stay unchanged.
  return a.epSquare === b.epSquare || legalRepetitionEp(a) === legalRepetitionEp(b);
}

function legalRepetitionEp(pos: Position): number | null {
  const to = pos.epSquare;
  if (to === null) return null;
  const white = pos.turn === Color.White;
  // A white pawn captures from ep-7/ep-9; a black pawn from ep+7/ep+9.
  const candidates = white ? [to - 9, to - 7] : [to + 7, to + 9];
  for (const from of candidates) {
    if (from < 0 || from >= 64 || Math.abs((from & 7) - (to & 7)) !== 1) continue;
    if (sq.has(pos.board.pawn, from) && sq.has(white ? pos.board.white : pos.board.black, from)
      && isLegal(pos, { from, to })) return to;
  }
  return null;
}

// ---------- castling: one detect/apply path (ADR-013 as amended) ----------
// ADR-013 bake-off result (change purechess-gates-green, task 1.1): the
// baseline-style king-captures-rook representation (e1h1) is the single
// canonical OUTPUT encoding used by dests/allDests/genLegalMoves (and hence
// makeUci). It measured equal-or-faster than the normalized-landing encoding
// (perft d3 11.26 vs 11.42 ms median; makeMove walk 425 vs 430 ms; allDests
// 6.27 vs 6.39 ms — see bench/castling-bakeoff.mjs) and deletes the
// canonicalization layer: standard-chess and Chess960 handling converge and
// dests are byte-identical to baseline. Both INPUT forms are still accepted
// by detectCastling (king→rook square e1h1, and king→landing e1g1 as a
// two-file step) so `parseUci("e1g1")` in standard chess and 960 `e1h1`
// input keep working (UCI protocol boundary documented in ADR-013: engines
// are sent e1g1 for standard castling; conversion belongs to the engine
// boundary, not to makeUci).
import {
  detectCastling,
  castlingPlanFor,
  planForDest,
} from "../castling.js";
import type { CastlingPlan } from "../castling.js";

export {
  detectCastling,
  castlingPlanFor,
  planForDest,
};
export type { CastlingPlan };

// ---------- move execution (play) ----------
/**
 * Shared board-edit sequence used by BOTH the pure `makeMove` and the
 * hot-loop scratch tester below — a single source of truth so the fast path
 * can never drift from the pure path.
 */
function computeCaptured(
  pos: Position,
  origTo: number,
  to: number,
  isCastling: boolean,
  piece: { color: Color; role: Role },
): { color: Color; role: Role } | undefined {
  // capture handling (re-evaluate after normalization; for castling, captured is the rook but we handle rook move separately)
  // if we normalized 960 castling, original captured is rook but normalized to is now empty dest, so captured should be undefined for that case
  if (isCastling && piece.role === Role.King) {
    // For 960 normalized, the original rook capture is not a capture in normal sense; we should not treat as capture
    // Check if original move was king-captures-rook: then captured was rook, but after normalization we don't want to treat as capture of piece on dest (dest is empty)
    const origTarget = board.pieceAt(pos.board, origTo);
    if (origTarget && origTarget.color === piece.color && origTarget.role === Role.Rook) {
      return undefined;
    }
    return board.pieceAt(pos.board, to);
  }
  return board.pieceAt(pos.board, to);
}

function applyBoardEdits(
  nb: board.WritableBoard,
  pos: Position,
  from: number,
  to: number, // normalized dest (castling → G1/C1/G8/C8)
  origTo: number, // move.to before normalization (for capture removal)
  piece: { color: Color; role: Role },
  isEnPassant: boolean,
  plan: CastlingPlan | null, // non-null ⇒ castling, with the full king+rook plan
  isPromotion: boolean,
  promotion: Role | null,
  captured: { color: Color; role: Role } | undefined,
): void {
  // remove moving piece from from
  board.clearSquareInPlace(nb, from);
  // if en passant, remove captured pawn which is not on to square
  if (isEnPassant) {
    const epCaptureRank = pos.turn === Color.White ? squareRank(to) - 1 : squareRank(to) + 1;
    const epCaptureSq = epCaptureRank * 8 + squareFile(to);
    board.clearSquareInPlace(nb, epCaptureSq);
  } else if (captured) {
    // captured is only ever non-undefined when to === origTo (capture removal
    // square), so removing at origTo is exactly equivalent to the original
    // `removePiece(nb, to)`.
    board.clearSquareInPlace(nb, origTo);
  }

  // handle castling: king + rook relocation + rights context all come from the
  // single detectCastling plan (design D2) — no per-site rook scanning left.
  if (plan) {
    board.clearSquareInPlace(nb, plan.rookFrom);
    board.putPieceInPlace(nb, plan.rookTo, { color: pos.turn, role: Role.Rook });
    // place king on destination (to)
    board.putPieceInPlace(nb, to, { color: pos.turn, role: Role.King });
  } else {
    // normal move: place moving piece (with promotion)
    let role = piece.role;
    if (isPromotion && promotion !== undefined && promotion !== null) {
      role = promotion;
    }
    board.putPieceInPlace(nb, to, { color: piece.color, role });
  }
}

/**
 * Plays a null move (pass): the position stays, the side to move flips.
 *
 * Semantics mirror an ordinary move's state transition: castling rights are
 * untouched, the en-passant square clears (any pending double push lapses), the
 * halfmove clock advances and the move always completes a full move (a pass is
 * a move, not a half-move: after the pass White is to move with the number
 * advanced, whoever passed). The incremental Polyglot hash and the cached
 * `checkers` are maintained, so `zobrist()` still equals a full recompute and
 * `isCheck` stays branch-free.
 *
 * Throws when the side to move is in check: a pass answers no check. The test
 * is computed from the bitboards rather than read from the cache — see
 * {@link isCheckFresh}.
 *
 * Mirrors gigachess-rs `Board::make_null_move` (board.rs).
 */
export function makeNullMove(pos: Position): Position {
  if (!isNullMoveLegal(pos)) {
    throw new Error("illegal null move: the side to move is in check");
  }
  const us = pos.turn;
  const newTurn = opposite(us);
  const newHalf = (pos.halfmoves ?? pos.halfmove ?? 0) + 1;
  // A pass is a move, not a half-move: the number advances whoever passed
  // (this is what keeps FEN's "White to move" and number incremented
  // consistent).
  const newFull = (pos.fullmoves ?? pos.fullmove ?? 1) + 1;
  const nextKingSq: [number, number] = pos.kingSq
    ? [pos.kingSq[0], pos.kingSq[1]]
    : [board.kingSquare(pos.board, Color.White) ?? -1, board.kingSquare(pos.board, Color.Black) ?? -1];
  const newPos: Position = {
    // A pass moves no piece, so the board is carried over untouched (the input
    // position is never mutated).
    board: pos.board,
    turn: newTurn,
    castling: pos.castling,
    castlingMask: pos.castlingMask,
    isChess960: pos.isChess960 ?? false,
    epSquare: null,
    halfmoves: newHalf,
    fullmoves: newFull,
    halfmove: newHalf,
    fullmove: newFull,
    kingSq: nextKingSq,
    checkers: attacks.kingAttackers(pos.board, newTurn),
  };
  if (zobristTablesLoaded()) {
    const zk = zobristAfterNullMove(pos);
    (newPos as { zobristLo?: number; zobristHi?: number }).zobristLo = zk.lo;
    (newPos as { zobristLo?: number; zobristHi?: number }).zobristHi = zk.hi;
  }
  return newPos;
}

export function makeMove(pos: Position, move: Move): Position {
  // First-class pass: the null sentinel dispatches here, before any from/to
  // interpretation (a pass has no origin square).
  if (isNullMove(move)) return makeNullMove(pos);
  let from = move.from;
  let to = move.to;
  let piece = board.pieceAt(pos.board, from);
  if (!piece) throw new Error("no piece at from");
  // Single castling detection for BOTH input representations (normalized
  // landing e1g1 and baseline/960 king-captures-rook e1h1) — fixes the defect
  // where `makeMove(pos, {from: king, to: landing})` moved only the king and
  // left the rook behind.
  let isEnPassant = !!move.isEnPassant;
  // Robust ep derivation: a pawn moving DIAGONALLY onto the ep square is an
  // en-passant capture even when the caller did not set the flag (external
  // move objects) — keeps the board edit AND the Zobrist delta correct.
  if (
    !isEnPassant &&
    piece.role === Role.Pawn &&
    pos.epSquare !== null &&
    move.to === pos.epSquare &&
    squareFile(move.from) !== squareFile(move.to)
  ) {
    isEnPassant = true;
  }
  // Single castling detection for BOTH input representations (normalized
  // landing e1g1 and baseline/960 king-captures-rook e1h1) — fixes the defect
  // where `makeMove(pos, {from: king, to: landing})` moved only the king and
  // left the rook behind. detectCastling is the ONLY castling apply path
  // (design D2: no second castling code path); a move explicitly flagged
  // isCastling whose rights no longer support detection is not castling.
  let plan: CastlingPlan | null = null;
  if (piece.role === Role.King) {
    plan = detectCastling(pos, from, to);
  }
  const isCastling = plan !== null;
  if (plan) to = plan.kingTo;
  const isPromotion = !!move.isPromotion || move.promotion !== undefined && move.promotion !== null;
  // Board construction: clone→mutate-clone (spec-sanctioned technique). `nb`
  // is a fresh writable board owned locally and returned as a read-only Board;
  // the input position is never touched, so the observable contract stays pure.
  // The edit sequence itself lives in applyBoardEdits (shared with the
  // hot-loop scratch tester).
  const nb = board.cloneAsWritable(pos.board);
  const captured = computeCaptured(pos, move.to, to, isCastling, piece);
  applyBoardEdits(nb, pos, from, to, move.to, piece, isEnPassant, plan, isPromotion, move.promotion ?? null, captured);

  // handle promotion: pawn must promote if reaching back rank
  // Already handled via move.promotion

  // update castling rights — standard chess uses 4-bit integer mask and O(1) table lookup
  let newCastling: CastlingRights;
  let newMask: number | undefined;
  if (!pos.isChess960) {
    const mask = pos.castlingMask ?? getCastlingMask(pos);
    newMask = (mask & CASTLE_CLEAR_STD[from] & CASTLE_CLEAR_STD[to]) >>> 0;
    newCastling = CASTLING_RIGHTS_TABLE[newMask];
  } else {
    let newWhite: ReadonlySet<number> = pos.castling.white;
    let newBlack: ReadonlySet<number> = pos.castling.black;
    if (piece.role === Role.King) {
      if (pos.turn === Color.White) {
        if (newWhite.size > 0) newWhite = new Set<number>();
      } else {
        if (newBlack.size > 0) newBlack = new Set<number>();
      }
    }
    if (piece.role === Role.Rook) {
      if (pos.turn === Color.White) {
        if (newWhite.has(from)) { const next = new Set(newWhite); next.delete(from); newWhite = next; }
      } else {
        if (newBlack.has(from)) { const next = new Set(newBlack); next.delete(from); newBlack = next; }
      }
    }
    if (captured && captured.role === Role.Rook) {
      if (captured.color === Color.White) {
        if (newWhite.has(to)) { const next = new Set(newWhite); next.delete(to); newWhite = next; }
      } else {
        if (newBlack.has(to)) { const next = new Set(newBlack); next.delete(to); newBlack = next; }
      }
    }
    newCastling = {
      white: newWhite,
      black: newBlack,
      whiteKing: newWhite.has(7),
      whiteQueen: newWhite.has(0),
      blackKing: newBlack.has(63),
      blackQueen: newBlack.has(56),
    };
  }

  // en passant square for next position
  let newEp: number | null = null;
  if (piece.role === Role.Pawn && Math.abs(squareRank(to) - squareRank(from)) === 2) {
    // double push
    const epRank = pos.turn === Color.White ? squareRank(from) + 1 : squareRank(from) - 1;
    newEp = epRank * 8 + squareFile(from);
  }

  // halfmove
  const isCapture = !!captured || isEnPassant;
  const isPawnMove = piece.role === Role.Pawn;
  const newHalf = isCapture || isPawnMove ? 0 : (pos.halfmoves ?? pos.halfmove ?? 0) + 1;
  // fullmove
  const newFull = pos.turn === Color.Black ? (pos.fullmoves ?? pos.fullmove ?? 1) + 1 : (pos.fullmoves ?? pos.fullmove ?? 1);

  const newTurn = opposite(pos.turn);
  const nextKingSq: [number, number] = pos.kingSq
    ? [pos.kingSq[0], pos.kingSq[1]]
    : [board.kingSquare(pos.board, Color.White) ?? -1, board.kingSquare(pos.board, Color.Black) ?? -1];
  if (piece.role === Role.King) {
    nextKingSq[pos.turn] = to;
  }
  (nb as { kingSq?: readonly [number, number] }).kingSq = nextKingSq;
  const newCheckers = attacks.kingAttackers(nb, newTurn);
  const newPos: Position = {
    board: nb,
    turn: newTurn,
    castling: newCastling,
    castlingMask: newMask,
    isChess960: pos.isChess960 ?? false,
    epSquare: newEp,
    halfmoves: newHalf,
    fullmoves: newFull,
    halfmove: newHalf,
    fullmove: newFull,
    kingSq: nextKingSq,
    checkers: newCheckers,
  };
  // Incremental O(1) Zobrist maintenance (design D2). Skipped (positions
  // carry no zobrist fields) until the Polyglot key tables have loaded via
  // ensureZobristLoaded() — the same lazy-loading contract as the magic
  // tables. The input position is never mutated: the key is attached to the
  // freshly built newPos before it escapes.
  if (zobristTablesLoaded()) {
    const zk = zobristAfterMove(pos, move, plan, isEnPassant, captured, newPos);
    (newPos as { zobristLo?: number; zobristHi?: number }).zobristLo = zk.lo;
    (newPos as { zobristLo?: number; zobristHi?: number }).zobristHi = zk.hi;
  }
  return newPos;
}

// alias play
export const play = makeMove;

// ---------- pseudo-legal generation ----------
const P_W_P = { color: Color.White, role: Role.Pawn };
const P_W_N = { color: Color.White, role: Role.Knight };
const P_W_B = { color: Color.White, role: Role.Bishop };
const P_W_R = { color: Color.White, role: Role.Rook };
const P_W_Q = { color: Color.White, role: Role.Queen };
const P_W_K = { color: Color.White, role: Role.King };

const P_B_P = { color: Color.Black, role: Role.Pawn };
const P_B_N = { color: Color.Black, role: Role.Knight };
const P_B_B = { color: Color.Black, role: Role.Bishop };
const P_B_R = { color: Color.Black, role: Role.Rook };
const P_B_Q = { color: Color.Black, role: Role.Queen };
const P_B_K = { color: Color.Black, role: Role.King };

function whitePawnPseudoDests(pos: Position, from: number): SquareSet {
  const occ = pos.board.occupied;
  const them = pos.board.black;
  let lo = 0, hi = 0;
  const to1 = from + 8;
  if (!sq.has(occ, to1)) {
    if (to1 < 32) lo |= (1 << to1) >>> 0; else hi |= (1 << (to1 - 32)) >>> 0;
    if (from >= 8 && from <= 15) {
      const to2 = from + 16;
      if (!sq.has(occ, to2)) {
        lo |= (1 << to2) >>> 0;
      }
    }
  }
  const f = from & 7;
  if (f > 0) {
    const capL = from + 7;
    if (sq.has(them, capL) || pos.epSquare === capL) {
      if (capL < 32) lo |= (1 << capL) >>> 0; else hi |= (1 << (capL - 32)) >>> 0;
    }
  }
  if (f < 7) {
    const capR = from + 9;
    if (sq.has(them, capR) || pos.epSquare === capR) {
      if (capR < 32) lo |= (1 << capR) >>> 0; else hi |= (1 << (capR - 32)) >>> 0;
    }
  }
  return { lo: lo >>> 0, hi: hi >>> 0 };
}

function blackPawnPseudoDests(pos: Position, from: number): SquareSet {
  const occ = pos.board.occupied;
  const them = pos.board.white;
  let lo = 0, hi = 0;
  const to1 = from - 8;
  if (!sq.has(occ, to1)) {
    if (to1 < 32) lo |= (1 << to1) >>> 0; else hi |= (1 << (to1 - 32)) >>> 0;
    if (from >= 48 && from <= 55) {
      const to2 = from - 16;
      if (!sq.has(occ, to2)) {
        hi |= (1 << (to2 - 32)) >>> 0;
      }
    }
  }
  const f = from & 7;
  if (f > 0) {
    const capL = from - 9;
    if (sq.has(them, capL) || pos.epSquare === capL) {
      if (capL < 32) lo |= (1 << capL) >>> 0; else hi |= (1 << (capL - 32)) >>> 0;
    }
  }
  if (f < 7) {
    const capR = from - 7;
    if (sq.has(them, capR) || pos.epSquare === capR) {
      if (capR < 32) lo |= (1 << capR) >>> 0; else hi |= (1 << (capR - 32)) >>> 0;
    }
  }
  return { lo: lo >>> 0, hi: hi >>> 0 };
}

function genPseudoDests(pos: Position, from: number, piece?: { color: Color; role: Role }): SquareSet {
  const p = piece ?? board.pieceAt(pos.board, from);
  if (!p || p.color !== pos.turn) return sq.empty();
  const occ = pos.board.occupied;
  const own = p.color === Color.White ? pos.board.white : pos.board.black;
  let pseudo: SquareSet;
  switch (p.role) {
    case Role.Pawn:
      pseudo = p.color === Color.White ? whitePawnPseudoDests(pos, from) : blackPawnPseudoDests(pos, from);
      break;
    case Role.Knight:
      pseudo = attacks.knightAttacks(from);
      pseudo = sq.minus(pseudo, own);
      break;
    case Role.Bishop:
      pseudo = attacks.bishopAttacks(from, occ);
      pseudo = sq.minus(pseudo, own);
      break;
    case Role.Rook:
      pseudo = attacks.rookAttacks(from, occ);
      pseudo = sq.minus(pseudo, own);
      break;
    case Role.Queen:
      pseudo = attacks.queenAttacks(from, occ);
      pseudo = sq.minus(pseudo, own);
      break;
    case Role.King: {
      pseudo = attacks.kingAttacks(from);
      pseudo = sq.minus(pseudo, own);
      // castling destinations
      const ks = from;
      // `from` IS this color's king square by definition (invariant: exactly
      // one king per color), so no kingSquare lookup is needed here.
      // Conditions to add castling dest: rights exist, between empty, not in check, traversal not attacked
      if (!pos.isChess960) {
        const mask = pos.castlingMask ?? getCastlingMask(pos);
        if (p.color === Color.White) {
          if (ks === 4 && (mask & (CASTLE_WK | CASTLE_WQ)) !== 0 && !isCheck(pos)) {
            const occLo = occ.lo;
            if ((mask & CASTLE_WK) !== 0 && (occLo & 0x60) === 0) {
              const rp = board.pieceAt(pos.board, 7);
              if (rp && rp.color === Color.White && rp.role === Role.Rook) {
                if (!attacks.isAttacked(pos.board, 5, Color.Black) && !attacks.isAttacked(pos.board, 6, Color.Black)) {
                  pseudo = sq.or(pseudo, sq.singleton(7));
                }
              }
            }
            if ((mask & CASTLE_WQ) !== 0 && (occLo & 0x0E) === 0) {
              const rp = board.pieceAt(pos.board, 0);
              if (rp && rp.color === Color.White && rp.role === Role.Rook) {
                if (!attacks.isAttacked(pos.board, 3, Color.Black) && !attacks.isAttacked(pos.board, 2, Color.Black)) {
                  pseudo = sq.or(pseudo, sq.singleton(0));
                }
              }
            }
          }
        } else {
          if (ks === 60 && (mask & (CASTLE_BK | CASTLE_BQ)) !== 0 && !isCheck(pos)) {
            const occHi = occ.hi;
            if ((mask & CASTLE_BK) !== 0 && (occHi & 0x60000000) === 0) {
              const rp = board.pieceAt(pos.board, 63);
              if (rp && rp.color === Color.Black && rp.role === Role.Rook) {
                if (!attacks.isAttacked(pos.board, 61, Color.White) && !attacks.isAttacked(pos.board, 62, Color.White)) {
                  pseudo = sq.or(pseudo, sq.singleton(63));
                }
              }
            }
            if ((mask & CASTLE_BQ) !== 0 && (occHi & 0x0E000000) === 0) {
              const rp = board.pieceAt(pos.board, 56);
              if (rp && rp.color === Color.Black && rp.role === Role.Rook) {
                if (!attacks.isAttacked(pos.board, 59, Color.White) && !attacks.isAttacked(pos.board, 58, Color.White)) {
                  pseudo = sq.or(pseudo, sq.singleton(56));
                }
              }
            }
          }
        }
      } else {
        // Chess960 fallback using precomputed CASTLE_PATH and traversal tables
        if (p.color === Color.White) {
          if (pos.castling.white.size > 0 && !isCheck(pos)) {
            const kingFile = ks & 7;
            for (const rs of pos.castling.white) {
              const rp = board.pieceAt(pos.board, rs);
              if (!rp || rp.color !== p.color || rp.role !== Role.Rook) continue;
              const rookFile = rs & 7;
              const idx = (kingFile << 3) | rookFile;
              if (((CASTLE_PATH_LO[idx] & occ.lo) | (CASTLE_PATH_HI[idx] & occ.hi)) !== 0) continue;
              const trav = CASTLE_TRAVERSAL_WHITE[idx];
              let attacked = false;
              for (let ti = 0; ti < trav.length; ti++) {
                if (attacks.isAttacked(pos.board, trav[ti], Color.Black)) { attacked = true; break; }
              }
              if (attacked) continue;
              pseudo = sq.or(pseudo, sq.singleton(rs));
            }
          }
        } else {
          if (pos.castling.black.size > 0 && !isCheck(pos)) {
            const kingFile = ks & 7;
            for (const rs of pos.castling.black) {
              const rp = board.pieceAt(pos.board, rs);
              if (!rp || rp.color !== p.color || rp.role !== Role.Rook) continue;
              const rookFile = rs & 7;
              const idx = 64 | (kingFile << 3) | rookFile;
              if (((CASTLE_PATH_LO[idx] & occ.lo) | (CASTLE_PATH_HI[idx] & occ.hi)) !== 0) continue;
              const trav = CASTLE_TRAVERSAL_BLACK[idx & 63];
              let attacked = false;
              for (let ti = 0; ti < trav.length; ti++) {
                if (attacks.isAttacked(pos.board, trav[ti], Color.White)) { attacked = true; break; }
              }
              if (attacked) continue;
              pseudo = sq.or(pseudo, sq.singleton(rs));
            }
          }
        }
      }
      break;
    }
    default:
      pseudo = sq.empty();
  }
  return pseudo;
}

// ---------- dests filtered for legality ----------
// ---- Hot-loop scratch (see FP policy in board.ts) ---------------------------
// `destScratch` is owned exclusively by moveLeavesKingSafe, a leaf function:
// while the scratch is live it only calls board/attacks helpers that never
// re-enter movegen, so no re-entrant caller can observe intermediate state.
// The public API remains pure — the scratch never escapes and its state is
// fully rewritten from the input position before each use.
const destScratch: board.WritableBoard = board.newScratchBoard();

/**
 * Hot-loop legality tester: applies the shared board-edit sequence
 * (applyBoardEdits — same code path as makeMove) to the reusable scratch
 * board, then checks whether our king is left attacked. Semantically
 * identical to `makeMove(pos, mv)` + `!isAttacked(our king)`, minus all the
 * per-pseudo-move allocation (Position, Sets, Move object, 3 board spreads).
 * Mutation is sanctioned here per the FP policy: hot loop, locally owned
 * scratch, inputs never mutated.
 */
function moveLeavesKingSafe(
  pos: Position,
  piece: { color: Color; role: Role },
  from: number,
  to: number, // normalized dest
  origTo: number, // move.to before normalization
  isEnPassant: boolean,
  plan: CastlingPlan | null, // non-null ⇒ castling (exact king+rook apply)
  isPromotion: boolean,
  promotion: Role | null,
): boolean {
  board.copyBoardInto(destScratch, pos.board);
  const captured = computeCaptured(pos, origTo, to, plan !== null, piece);
  applyBoardEdits(destScratch, pos, from, to, origTo, piece, isEnPassant, plan, isPromotion, promotion, captured);
  const ksq = board.kingSquare(destScratch, pos.turn);
  if (ksq === undefined) return false;
  return !attacks.isAttacked(destScratch, ksq, opposite(pos.turn));
}

// ---- Per-position check/pin-mask analysis (baseline-style legality) --------
// Computed ONCE per position, then reused for every piece's dests. This
// replaces per-pseudo-move play-and-test for the common cases; the exact
// play-and-test (moveLeavesKingSafe) remains only for the rare trap cases:
// en-passant (double horizontal pawn removal can expose the king along the
// rank) and castling (the rook's landing square can block back-rank attacks
// on the king destination).

type CheckContext = {
  us: Color;
  ksq: number;
  doubleCheck: boolean;
  /** squares that resolve a single check (block or capture); FULL when not in check */
  checkMask: SquareSet;
  /** squares the king may move to (not attacked with our king removed from occupancy) */
  kingSafe: SquareSet;
  /** pinned own pieces bitmask */
  pinned: SquareSet;
  /**
   * Castling plans for the side to move (empty when no rights / kingless),
   * computed once per position so the hot loops never re-run detectCastling
   * per king move. Legality is still filtered exactly in destsFast.
   */
  castlingPlans: CastlingPlan[];
};

export type { CheckContext };

/**
 * Per-position, caller-owned reusable analysis context. A global scratch
 * castling-plan array is unsafe: a nested analysis or retained CheckContext
 * silently changed rights for an earlier position, especially in Chess960.
 * A caller may pass its OWN context to reuse allocations (e.g. perft ply),
 * never a shared global singleton.
 */
// Precompute empty-board rank/file/diagonal king rays once. If no enemy
// slider shares a line with the king, there cannot be a pin; skip expensive
// magic-indexed sniper queries entirely.
const ROOK_KING_RAYS: SquareSet[] = Array.from({ length: 64 }, (_, i) =>
  attacks.rookAttacksForTest(i, sq.EMPTY));
const BISHOP_KING_RAYS: SquareSet[] = Array.from({ length: 64 }, (_, i) =>
  attacks.bishopAttacksForTest(i, sq.EMPTY));

export function analyzeCheckContext(pos: Position, reuse?: CheckContext, perftOnly = false): CheckContext {
  return analyzeCheckContextInternal(pos, reuse, perftOnly, false);
}

function analyzeCheckContextInternal(pos: Position, reuse?: CheckContext, perftOnly = false, nonKingOnly = false): CheckContext {
  const us = pos.turn;
  const them = opposite(us);
  const ksq = board.kingSquare(pos.board, us);
  const ctx: CheckContext = reuse ?? {
    us, ksq: -1, doubleCheck: false, checkMask: sq.FULL,
    kingSafe: sq.EMPTY, pinned: sq.EMPTY, castlingPlans: [],
  };
  ctx.us = us;
  ctx.ksq = ksq ?? -1;
  ctx.doubleCheck = false;
  ctx.checkMask = sq.FULL;
  ctx.kingSafe = sq.EMPTY;
  ctx.pinned = sq.EMPTY;
  ctx.castlingPlans.length = 0;
  if (ksq === undefined) return ctx;

  // Precompute the position's castling plans once (design D2): the hot loops
  // (destsFast king branch, genLegalMoves) look them up instead of re-running
  // detectCastling per king move. The plans belong to THIS context only.
  if (!nonKingOnly && !pos.isChess960) {
    const mask = pos.castlingMask ?? getCastlingMask(pos);
    if (us === Color.White) {
      if ((mask & CASTLE_WK) !== 0 && ksq === 4) {
        if (perftOnly) {
          if ((pos.board.occupied.lo & 0x60) === 0 &&
              (pos.board.white.lo & pos.board.rook.lo & 0x80) !== 0)
            ctx.castlingPlans.push(PLAN_WHITE_K);
        } else {
          const rp = board.pieceAt(pos.board, 7);
          if (rp && rp.color === Color.White && rp.role === Role.Rook) ctx.castlingPlans.push(PLAN_WHITE_K);
        }
      }
      if ((mask & CASTLE_WQ) !== 0 && ksq === 4) {
        if (perftOnly) {
          if ((pos.board.occupied.lo & 0x0e) === 0 &&
              (pos.board.white.lo & pos.board.rook.lo & 0x01) !== 0)
            ctx.castlingPlans.push(PLAN_WHITE_Q);
        } else {
          const rp = board.pieceAt(pos.board, 0);
          if (rp && rp.color === Color.White && rp.role === Role.Rook) ctx.castlingPlans.push(PLAN_WHITE_Q);
        }
      }
    } else {
      if ((mask & CASTLE_BK) !== 0 && ksq === 60) {
        if (perftOnly) {
          if ((pos.board.occupied.hi & 0x60000000) === 0 &&
              (pos.board.black.hi & pos.board.rook.hi & 0x80000000) !== 0)
            ctx.castlingPlans.push(PLAN_BLACK_K);
        } else {
          const rp = board.pieceAt(pos.board, 63);
          if (rp && rp.color === Color.Black && rp.role === Role.Rook) ctx.castlingPlans.push(PLAN_BLACK_K);
        }
      }
      if ((mask & CASTLE_BQ) !== 0 && ksq === 60) {
        if (perftOnly) {
          if ((pos.board.occupied.hi & 0x0e000000) === 0 &&
              (pos.board.black.hi & pos.board.rook.hi & 0x01000000) !== 0)
            ctx.castlingPlans.push(PLAN_BLACK_Q);
        } else {
          const rp = board.pieceAt(pos.board, 56);
          if (rp && rp.color === Color.Black && rp.role === Role.Rook) ctx.castlingPlans.push(PLAN_BLACK_Q);
        }
      }
    }
  } else if (!nonKingOnly) {
    const rights = us === Color.White ? pos.castling.white : pos.castling.black;
    if (rights.size > 0) {
      for (const rs of rights) {
        const rp = board.pieceAt(pos.board, rs);
        if (rp && rp.color === us && rp.role === Role.Rook) {
          // Each analysis context owns its plans; the returned object is fresh
          // and can never overwrite a previously returned context.
          ctx.castlingPlans.push(castlingPlanFor(us, ksq, rs));
        }
      }
    }
  }
  const checkers = pos.checkers ?? attacks.kingAttackers(pos.board, us);
  // Most positions are not in check. Avoid two popcounts for zero checkers;
  // distinguish single from double checks with just bit identity tests.
  if ((checkers.lo | checkers.hi) !== 0) {
    if (sq.moreThanOne(checkers)) ctx.doubleCheck = true;
    else {
      const c = sq.first(checkers)!;
      ctx.checkMask = sq.or(attacks.between(ksq, c), sq.singleton(c));
    }
  }
  // Pinned pieces: enemy slider "snipers" x-raying our king with exactly one
  // blocker between; if the blocker is ours, it is pinned to the sniper's ray.
  const themOcc = them === Color.White ? pos.board.white : pos.board.black;
  const themBQ = {
    lo: (themOcc.lo & (pos.board.bishop.lo | pos.board.queen.lo)) >>> 0,
    hi: (themOcc.hi & (pos.board.bishop.hi | pos.board.queen.hi)) >>> 0,
  };
  const themRQ = {
    lo: (themOcc.lo & (pos.board.rook.lo | pos.board.queen.lo)) >>> 0,
    hi: (themOcc.hi & (pos.board.rook.hi | pos.board.queen.hi)) >>> 0,
  };
  // Enemy occupancy stops sniper rays beyond an intervening enemy piece.
  // A farther slider behind another opponent piece cannot pin a friendly
  // blocker, so filtering these rays avoids redundant BETWEEN work.
  // Mirror gigachess-rs compute_pinned_split's enemy-occupancy geometry.
  const rRay = ROOK_KING_RAYS[ksq];
  const bRay = BISHOP_KING_RAYS[ksq];
  const hasRookLine = (((themRQ.lo & rRay.lo) | (themRQ.hi & rRay.hi)) >>> 0) !== 0;
  const hasBishopLine = (((themBQ.lo & bRay.lo) | (themBQ.hi & bRay.hi)) >>> 0) !== 0;
  const rookSniperRays = hasRookLine ? attacks.rookAttacks(ksq, themOcc) : sq.EMPTY;
  const bishopSniperRays = hasBishopLine ? attacks.bishopAttacks(ksq, themOcc) : sq.EMPTY;
  const snipers = {
    lo: ((themRQ.lo & rookSniperRays.lo) | (themBQ.lo & bishopSniperRays.lo)) >>> 0,
    hi: ((themRQ.hi & rookSniperRays.hi) | (themBQ.hi & bishopSniperRays.hi)) >>> 0,
  };
  let pinnedLo = 0, pinnedHi = 0;
  let sLo = snipers.lo >>> 0, sHi = snipers.hi >>> 0;
  while (sLo !== 0) {
    const lsb = (sLo & -sLo) >>> 0;
    const sniper = Math.clz32(lsb) ^ 31;
    sLo = (sLo ^ lsb) >>> 0;
    const b = attacks.between(ksq, sniper);
    const bLo = (b.lo & pos.board.occupied.lo) >>> 0;
    const bHi = (b.hi & pos.board.occupied.hi) >>> 0;
    // One blocker iff exactly one halfboard is nonzero and power-of-two.
    const blockerBits = (bLo | bHi) >>> 0;
    if (blockerBits !== 0 && (bLo === 0 || bHi === 0)
        && (blockerBits & (blockerBits - 1)) === 0) {
      pinnedLo |= bLo & ~themOcc.lo;
      pinnedHi |= bHi & ~themOcc.hi;
    }
  }
  while (sHi !== 0) {
    const lsb = (sHi & -sHi) >>> 0;
    const sniper = 32 + (Math.clz32(lsb) ^ 31);
    sHi = (sHi ^ lsb) >>> 0;
    const b = attacks.between(ksq, sniper);
    const bLo = (b.lo & pos.board.occupied.lo) >>> 0;
    const bHi = (b.hi & pos.board.occupied.hi) >>> 0;
    // One blocker iff exactly one halfboard is nonzero and power-of-two.
    const blockerBits = (bLo | bHi) >>> 0;
    if (blockerBits !== 0 && (bLo === 0 || bHi === 0)
        && (blockerBits & (blockerBits - 1)) === 0) {
      pinnedLo |= bLo & ~themOcc.lo;
      pinnedHi |= bHi & ~themOcc.hi;
    }
  }
  ctx.pinned = { lo: pinnedLo >>> 0, hi: pinnedHi >>> 0 };

  if (nonKingOnly) return ctx;

  // Only reachable king destinations require attack checks. King surrounded
  // by its own pieces is an especially common leaf: no attack map necessary.
  const usOcc = us === Color.White ? pos.board.white : pos.board.black;
  const adjacent = attacks.kingAttacks(ksq);
  const candidate = {
    lo: (adjacent.lo & ~usOcc.lo) >>> 0,
    hi: (adjacent.hi & ~usOcc.hi) >>> 0,
  };
  if ((candidate.lo | candidate.hi) === 0) {
    ctx.kingSafe = sq.EMPTY;
  } else {
    const occWithoutKing = sq.minus(pos.board.occupied, sq.singleton(ksq));
    // A single-pass attack map is best for sparse material or king mobility.
    // For cramped kings with many attackers, direct king-target probes win.
    if (sq.popcount(themOcc) <= 8 || sq.popcount(candidate) >= 4) {
      const danger = attacks.attackedSquares(pos.board, them, occWithoutKing);
      ctx.kingSafe = {
        lo: (candidate.lo & ~danger.lo) >>> 0,
        hi: (candidate.hi & ~danger.hi) >>> 0,
      };
    } else {
      // Reuse the enemy slider masks already obtained for pin analysis.
      // Filter non-sliders before magic probes; never rebuild the enemy
      // role partition for each target or allocate an attackers bitboard.
      const b = pos.board;
      const pLo = themOcc.lo & b.pawn.lo, pHi = themOcc.hi & b.pawn.hi;
      const nLo = themOcc.lo & b.knight.lo, nHi = themOcc.hi & b.knight.hi;
      const kLo = themOcc.lo & b.king.lo, kHi = themOcc.hi & b.king.hi;
      let kingLo = 0, kingHi = 0;
      for (let half = 0; half < 2; half++) {
        let bits = half === 0 ? candidate.lo : candidate.hi;
        while (bits !== 0) {
          const lsb = bits & -bits;
          const d = (half << 5) + 31 - Math.clz32(lsb);
          bits = (bits & (bits - 1)) >>> 0;
          const p = attacks.pawnAttacks(us, d);
          const n = attacks.knightAttacks(d);
          const k = attacks.kingAttacks(d);
          if (((p.lo & pLo) | (p.hi & pHi) | (n.lo & nLo) |
               (n.hi & nHi) | (k.lo & kLo) | (k.hi & kHi)) !== 0) continue;
          const br = BISHOP_KING_RAYS[d];
          if (((br.lo & themBQ.lo) | (br.hi & themBQ.hi)) !== 0) {
            const at = attacks.bishopAttacks(d, occWithoutKing);
            if (((at.lo & themBQ.lo) | (at.hi & themBQ.hi)) !== 0) continue;
          }
          const rr = ROOK_KING_RAYS[d];
          if (((rr.lo & themRQ.lo) | (rr.hi & themRQ.hi)) !== 0) {
            const at = attacks.rookAttacks(d, occWithoutKing);
            if (((at.lo & themRQ.lo) | (at.hi & themRQ.hi)) !== 0) continue;
          }
          if (half === 0) kingLo |= lsb;
          else kingHi |= lsb;
        }
      }
      ctx.kingSafe = { lo: kingLo >>> 0, hi: kingHi >>> 0 };
    }
  }
  return ctx;
}
/**
 * dests for one piece, given the per-position CheckContext. Legality is a
 * pure set intersection for all cases except the trap cases listed above.
 */
export function destsFast(pos: Position, from: number, piece: { color: Color; role: Role }, ctx: CheckContext): SquareSet {
  // Piece-specialized hot path: retain exact check/pin constraints while
  // avoiding generic pseudo generation, own-occupancy subtraction and
  // temporary SquareSet objects for every non-pawn non-king piece.
  if (piece.role !== Role.Pawn && piece.role !== Role.King) {
    if (piece.color !== ctx.us || ctx.doubleCheck) return sq.EMPTY;
    const own = piece.color === Color.White ? pos.board.white : pos.board.black;
    let attacksBB: SquareSet;
    switch (piece.role) {
      case Role.Knight: attacksBB = attacks.knightAttacks(from); break;
      case Role.Bishop: attacksBB = attacks.bishopAttacks(from, pos.board.occupied); break;
      case Role.Rook: attacksBB = attacks.rookAttacks(from, pos.board.occupied); break;
      case Role.Queen: attacksBB = attacks.queenAttacks(from, pos.board.occupied); break;
      default: return sq.EMPTY;
    }
    let lo = (attacksBB.lo & ~own.lo & ctx.checkMask.lo) >>> 0;
    let hi = (attacksBB.hi & ~own.hi & ctx.checkMask.hi) >>> 0;
    if (sq.has(ctx.pinned, from)) {
      const idx = (ctx.ksq << 6) | from;
      lo = (lo & attacks.LINE_RAY_LO[idx]) >>> 0;
      hi = (hi & attacks.LINE_RAY_HI[idx]) >>> 0;
    }
    return { lo, hi };
  }
  // In most positions there are no usable castling rights. Normal king
  // destinations are already masked by the per-position kingSafe bitboard;
  // bypass the king's castling/check/traversal and per-destination callbacks.
  if (piece.role === Role.King && ctx.castlingPlans.length === 0) {
    const adjacent = attacks.kingAttacks(from);
    const own = piece.color === Color.White ? pos.board.white : pos.board.black;
    return {
      lo: (adjacent.lo & ctx.kingSafe.lo & ~own.lo) >>> 0,
      hi: (adjacent.hi & ctx.kingSafe.hi & ~own.hi) >>> 0,
    };
  }
  const pseudo = piece.role === Role.Pawn
    ? (piece.color !== pos.turn ? sq.EMPTY : (piece.color === Color.White
      ? whitePawnPseudoDests(pos, from) : blackPawnPseudoDests(pos, from)))
    : genPseudoDests(pos, from, piece);
  if (sq.isEmpty(pseudo)) return pseudo;
  if (piece.role === Role.King) {
    // Castling dests (detected by the shared detectCastling path — fixes the
    // defect where ANY king move to {6,2,62,58} was treated as castling while
    // ANY color held rights, corrupting the scratch board via fallback rook
    // placement) keep the exact play-and-test semantics; other king dests come
    // from the precomputed king-safe mask.
    let lo = 0, hi = 0;
    const plans = ctx.castlingPlans;
    sq.forEachSquare(pseudo, (to) => {
      // Castling dests (precomputed per-position plans — the shared
      // detectCastling semantics, without the per-move cost) keep the exact
      // play-and-test semantics; other king dests come from the precomputed
      // king-safe mask.
      const plan = planForDest(plans, to);
      if (plan) {
        if (moveLeavesKingSafe(pos, piece, from, plan.kingTo, to, false, plan, false, null)) {
          if (to < 32) lo |= (1 << to) >>> 0;
          else hi |= (1 << (to - 32)) >>> 0;
        }
      } else if (sq.has(ctx.kingSafe, to)) {
        if (to < 32) lo |= (1 << to) >>> 0;
        else hi |= (1 << (to - 32)) >>> 0;
      }
    });
    return { lo: lo >>> 0, hi: hi >>> 0 };
  }
  // Any single non-king move can never resolve a double check.
  if (ctx.doubleCheck) return { lo: 0, hi: 0 };
  let nonEp = pseudo;
  let epLegal = false;
  const epSquare = pos.epSquare;
  if (piece.role === Role.Pawn && epSquare !== null && sq.has(pseudo, epSquare)) {
    nonEp = sq.minus(pseudo, sq.singleton(epSquare));
    epLegal = moveLeavesKingSafe(pos, piece, from, epSquare, epSquare, true, null, false, null);
  }
  let result = sq.and(nonEp, ctx.checkMask);
  if (sq.has(ctx.pinned, from)) {
    const pIdx = (ctx.ksq << 6) | from;
    result = {
      lo: (result.lo & attacks.LINE_RAY_LO[pIdx]) >>> 0,
      hi: (result.hi & attacks.LINE_RAY_HI[pIdx]) >>> 0,
    };
  }
  if (epLegal && epSquare !== null) result = sq.or(result, sq.singleton(epSquare));
  return result;
}

/** For one non-king origin, only that origin's pin can affect its legal
 * destinations. Use exactly the same check mask as full-context analysis. */
function singlePieceContext(pos: Position, from: number): CheckContext {
  const us = pos.turn, them = opposite(us), b = pos.board;
  const ksq = board.kingSquare(b, us);
  if (ksq === undefined || ksq > 63 || from < 0 || from > 63 || !Number.isInteger(from))
    return analyzeCheckContextInternal(pos, undefined, false, true);
  const ctx: CheckContext = { us, ksq, doubleCheck: false, checkMask: sq.FULL,
    kingSafe: sq.EMPTY, pinned: sq.EMPTY, castlingPlans: [] };
  const checkers = pos.checkers ?? attacks.kingAttackers(b, us);
  if ((checkers.lo | checkers.hi) !== 0) {
    if (sq.moreThanOne(checkers)) { ctx.doubleCheck = true; return ctx; }
    const c = sq.first(checkers)!;
    ctx.checkMask = sq.or(attacks.between(ksq, c), sq.singleton(c));
  }
  // A nonaligned origin cannot be the sole blocker on a king-slider line.
  const i = (ksq << 6) | from;
  const lineLo = attacks.LINE_RAY_LO[i], lineHi = attacks.LINE_RAY_HI[i];
  if ((lineLo | lineHi) === 0) return ctx;
  const diagonal = (ksq & 7) !== (from & 7) && (ksq >> 3) !== (from >> 3);
  const role = diagonal ? b.bishop : b.rook;
  const enemy = them === Color.White ? b.white : b.black;
  if ((enemy.lo & ~b.occupied.lo) || (enemy.hi & ~b.occupied.hi))
    return analyzeCheckContextInternal(pos, undefined, false, true);
  let lo = enemy.lo & (role.lo | b.queen.lo) & lineLo;
  let hi = enemy.hi & (role.hi | b.queen.hi) & lineHi;
  const fl = from < 32 ? 1 << from : 0, fh = from >= 32 ? 1 << (from - 32) : 0;
  // Full analysis never marks an enemy square as pinned.
  if ((enemy.lo & fl) || (enemy.hi & fh)) return ctx;
  while (lo || hi) {
    let slider: number;
    if (lo) { slider = 31 - Math.clz32(lo & -lo); lo &= lo - 1; }
    else { slider = 63 - Math.clz32(hi & -hi); hi &= hi - 1; }
    const bt = attacks.between(ksq, slider);
    if ((bt.lo & b.occupied.lo) === fl && (bt.hi & b.occupied.hi) === fh) {
      ctx.pinned = { lo: fl >>> 0, hi: fh >>> 0 }; break;
    }
  }
  return ctx;
}

export function dests(pos: Position, from: number): SquareSet {
  const piece = board.pieceAt(pos.board, from);
  if (!piece) return { lo: 0, hi: 0 };
  return destsFast(pos, from, piece, piece.role === Role.King ? analyzeCheckContext(pos) : singlePieceContext(pos, from));
}

export function allDests(pos: Position): Map<number, SquareSet> {
  const m = new Map<number, SquareSet>();
  const ctx = analyzeCheckContext(pos);
  const isWhite = pos.turn === Color.White;
  const own = isWhite ? pos.board.white : pos.board.black;

  // 1. King
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kingPiece = isWhite ? P_W_K : P_B_K;
    const d = destsFast(pos, ksq, kingPiece, ctx);
    if (!sq.isEmpty(d)) m.set(ksq, d);
  }
  if (ctx.doubleCheck) return m;

  const addRole = (roleBB: SquareSet, piece: { color: Color; role: Role }) => {
    sq.forEachSquare(sq.and(own, roleBB), (sqIdx) => {
      const d = destsFast(pos, sqIdx, piece, ctx);
      if (!sq.isEmpty(d)) m.set(sqIdx, d);
    });
  };

  addRole(pos.board.pawn, isWhite ? P_W_P : P_B_P);
  addRole(pos.board.knight, isWhite ? P_W_N : P_B_N);
  addRole(pos.board.bishop, isWhite ? P_W_B : P_B_B);
  addRole(pos.board.rook, isWhite ? P_W_R : P_B_R);
  addRole(pos.board.queen, isWhite ? P_W_Q : P_B_Q);
  return m;
}

/** Internal packed replay path: caller already decoded a valid own role. */
export function isLegalKnownRole(pos: Position, from: number, to: number, role: Role): boolean {
  if (role === Role.King) {
    const castle = detectCastling(pos, from, to);
    if (castle) return sq.has(dests(pos, from), castle.rookFrom);
  }
  const piece = { color: pos.turn, role };
  const context = role === Role.King ? analyzeCheckContext(pos) : singlePieceContext(pos, from);
  return sq.has(destsFast(pos, from, piece, context), to);
}

export function isLegal(pos: Position, move: Move): boolean {
  // A pass is legal iff the side to move is not in check — judged fresh from
  // the attack tables, never from the cached `checkers` bitboard.
  if (isNullMove(move)) return isNullMoveLegal(pos);
  // Single castling path (design D2): both the normalized (e1g1) and the
  // baseline/960 (e1h1) input forms resolve through detectCastling.
  const castling = detectCastling(pos, move.from, move.to);
  if (castling) {
    const d = dests(pos, move.from);
    // dests emits the rook-square representation (ADR-013 as amended); the
    // normalized e1g1 input form is accepted via the plan's rook square.
    return sq.has(d, castling.rookFrom);
  }
  const piece = board.pieceAt(pos.board, move.from);
  const to = move.to;
  if (!piece) return false;
  const d = destsFast(pos, move.from, piece, piece.role === Role.King ? analyzeCheckContext(pos) : singlePieceContext(pos, move.from));
  if (!sq.has(d, to)) return false;
  if (piece && piece.role === Role.Pawn) {
    const destRank = squareRank(to);
    const isPromoRank = (piece.color === Color.White && destRank === 7) || (piece.color === Color.Black && destRank === 0);
    if (isPromoRank && !move.promotion) return false;
  }
  return true;
}

// helpers for checkmate/stalemate
function hasAnyLegalMove(pos: Position): boolean {
  const ctx = analyzeCheckContext(pos);
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kd = destsFast(pos, ksq, { color: pos.turn, role: Role.King }, ctx);
    if (!sq.isEmpty(kd)) return true;
  }
  if (ctx.doubleCheck) return false;

  const own = pos.turn === Color.White ? pos.board.white : pos.board.black;
  let ownLo = own.lo >>> 0, ownHi = own.hi >>> 0;
  while (ownLo !== 0 || ownHi !== 0) {
    let from: number;
    if (ownLo !== 0) {
      const lsb = (ownLo & -ownLo) >>> 0;
      from = Math.clz32(lsb) ^ 31;
      ownLo = (ownLo ^ lsb) >>> 0;
    } else {
      const lsb = (ownHi & -ownHi) >>> 0;
      from = 32 + (Math.clz32(lsb) ^ 31);
      ownHi = (ownHi ^ lsb) >>> 0;
    }
    if (from === ksq) continue;
    const piece = board.pieceAt(pos.board, from);
    if (!piece) continue;
    const d = destsFast(pos, from, piece, ctx);
    if (!sq.isEmpty(d)) return true;
  }
  return false;
}

export function isCheckmate(pos: Position): boolean {
  return isCheck(pos) && !hasAnyLegalMove(pos);
}
export function isStalemate(pos: Position): boolean {
  return !isCheck(pos) && !hasAnyLegalMove(pos);
}

// ---------- perft ----------
export function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  if (depth === 1) {
    return countLegalMoves(pos);
  }
  let nodes = 0;
  const moves = genLegalMoves(pos);
  for (const m of moves) {
    const next = makeMove(pos, m);
    nodes += perft(next, depth - 1);
  }
  return nodes;
}

export class MoveCounter {
  count = 0;
  add(set: SquareSet): void {
    this.count += sq.popcount(set);
  }
  addPawns(legal: SquareSet, isWhite: boolean): void {
    const total = sq.popcount(legal);
    const promos = isWhite
      ? sq.popcount({ lo: 0, hi: (legal.hi & 0xff000000) >>> 0 })
      : sq.popcount({ lo: (legal.lo & 0x000000ff) >>> 0, hi: 0 });
    this.count += total + promos * 3;
  }
  reset(): void {
    this.count = 0;
  }
}

export function countLegalMoves(pos: Position, existingContext?: CheckContext): number {
  const ctx = existingContext ?? analyzeCheckContext(pos);
  const us = pos.turn;
  const isWhite = us === Color.White;
  const own = isWhite ? pos.board.white : pos.board.black;
  let count = 0;

  // 1. King
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kingPiece = isWhite ? P_W_K : P_B_K;
    count += sq.popcount(destsFast(pos, ksq, kingPiece, ctx));
  }
  if (ctx.doubleCheck) return count;

  // 2. Pawn mobility in parallel by 32-bit halfboard shifts.
  // When not in check, no pawn pinned, and no EP square, each pawn move is
  // independently legal. Popcount the four pawn categories directly; this
  // avoids 8–16 separate per-pawn destination and safety operations.
  const pawnPiece = isWhite ? P_W_P : P_B_P;
  let pLo = (own.lo & pos.board.pawn.lo) >>> 0;
  let pHi = (own.hi & pos.board.pawn.hi) >>> 0;
  if (pos.epSquare === null && ctx.checkMask === sq.FULL
      && (((ctx.pinned.lo & pLo) | (ctx.pinned.hi & pHi)) === 0)) {
    const occ = pos.board.occupied;
    const them = isWhite ? pos.board.black : pos.board.white;
    const emptyLo = ~occ.lo, emptyHi = ~occ.hi;
    let oneLo: number, oneHi: number, twoLo: number, twoHi: number;
    let leftLo: number, leftHi: number, rightLo: number, rightHi: number;
    const westLo = (pLo & 0xfefefefe) >>> 0;
    const westHi = (pHi & 0xfefefefe) >>> 0;
    const eastLo = (pLo & 0x7f7f7f7f) >>> 0;
    const eastHi = (pHi & 0x7f7f7f7f) >>> 0;
    if (isWhite) {
      oneLo = ((pLo << 8) & emptyLo) >>> 0;
      oneHi = (((pHi << 8) | (pLo >>> 24)) & emptyHi) >>> 0;
      twoLo = (((oneLo & 0x00ff0000) << 8) & emptyLo) >>> 0;
      twoHi = 0;
      leftLo = ((westLo << 7) & them.lo) >>> 0;
      leftHi = (((westHi << 7) | (westLo >>> 25)) & them.hi) >>> 0;
      rightLo = ((eastLo << 9) & them.lo) >>> 0;
      rightHi = (((eastHi << 9) | (eastLo >>> 23)) & them.hi) >>> 0;
      // Only white pawns on rank 7 can promote in one move. Avoid three
      // expensive popcounts in almost every ordinary leaf position.
      if ((pHi & 0x00ff0000) !== 0) {
        count += 3 * (
          sq.popcountParts(oneHi & 0xff000000, 0) +
          sq.popcountParts(leftHi & 0xff000000, 0) +
          sq.popcountParts(rightHi & 0xff000000, 0)
        );
      }
    } else {
      oneLo = (((pLo >>> 8) | (pHi << 24)) & emptyLo) >>> 0;
      oneHi = ((pHi >>> 8) & emptyHi) >>> 0;
      twoLo = 0;
      twoHi = (((oneHi & 0x0000ff00) >>> 8) & emptyHi) >>> 0;
      leftLo = (((westLo >>> 9) | (westHi << 23)) & them.lo) >>> 0;
      leftHi = ((westHi >>> 9) & them.hi) >>> 0;
      rightLo = (((eastLo >>> 7) | (eastHi << 25)) & them.lo) >>> 0;
      rightHi = ((eastHi >>> 7) & them.hi) >>> 0;
      if ((pLo & 0x0000ff00) !== 0) {
        count += 3 * (
          sq.popcountParts(oneLo & 0x000000ff, 0) +
          sq.popcountParts(leftLo & 0x000000ff, 0) +
          sq.popcountParts(rightLo & 0x000000ff, 0)
        );
      }
    }
    count += sq.popcountParts(oneLo, oneHi);
    count += sq.popcountParts(twoLo, twoHi);
    count += sq.popcountParts(leftLo, leftHi);
    count += sq.popcountParts(rightLo, rightHi);
  } else {
    // Fallback handles checks, pins and en-passant discovered-check traps.
    while (pLo !== 0) {
      const lsb = (pLo & -pLo) >>> 0;
      const from = Math.clz32(lsb) ^ 31;
      pLo = (pLo ^ lsb) >>> 0;
      const legal = destsFast(pos, from, pawnPiece, ctx);
      const total = sq.popcountParts(legal.lo, legal.hi);
      const promos = isWhite
        ? ((from >= 48 && from < 56) ? sq.popcountParts(legal.hi & 0xff000000, 0) : 0)
        : ((from >= 8 && from < 16) ? sq.popcountParts(legal.lo & 0x000000ff, 0) : 0);
      count += total + promos * 3;
    }
    while (pHi !== 0) {
      const lsb = (pHi & -pHi) >>> 0;
      const from = 32 + (Math.clz32(lsb) ^ 31);
      pHi = (pHi ^ lsb) >>> 0;
      const legal = destsFast(pos, from, pawnPiece, ctx);
      const total = sq.popcountParts(legal.lo, legal.hi);
      const promos = isWhite
        ? ((from >= 48 && from < 56) ? sq.popcountParts(legal.hi & 0xff000000, 0) : 0)
        : ((from >= 8 && from < 16) ? sq.popcountParts(legal.lo & 0x000000ff, 0) : 0);
      count += total + promos * 3;
    }
  }

  // 3. All non-pawn, non-king pieces in one bit traversal. Unlike four
  // per-role calls this performs one two-half scan and chooses role from
  // disjoint piece role bitboards. Still applies the same pin and check masks.
  const allRoles = pos.board;
  let piecesLo = (own.lo & (allRoles.knight.lo | allRoles.bishop.lo
    | allRoles.rook.lo | allRoles.queen.lo)) >>> 0;
  let piecesHi = (own.hi & (allRoles.knight.hi | allRoles.bishop.hi
    | allRoles.rook.hi | allRoles.queen.hi)) >>> 0;
  const pinnedLo = ctx.pinned.lo;
  const pinnedHi = ctx.pinned.hi;
  const occ = allRoles.occupied;
  const cLo = (ctx.checkMask.lo & ~own.lo) >>> 0;
  const cHi = (ctx.checkMask.hi & ~own.hi) >>> 0;
  for (let half = 0; half < 2; half++) {
    let bits = half === 0 ? piecesLo : piecesHi;
    const knightBits = half === 0 ? allRoles.knight.lo : allRoles.knight.hi;
    const bishopBits = half === 0 ? allRoles.bishop.lo : allRoles.bishop.hi;
    const rookBits = half === 0 ? allRoles.rook.lo : allRoles.rook.hi;
    const pins = half === 0 ? pinnedLo : pinnedHi;
    while (bits !== 0) {
      const lsb = (bits & -bits) >>> 0;
      const from = (half << 5) + (31 - Math.clz32(lsb));
      bits = (bits ^ lsb) >>> 0;
      let target: SquareSet;
      if ((lsb & knightBits) !== 0) target = attacks.knightAttacks(from);
      else if ((lsb & bishopBits) !== 0) target = attacks.bishopAttacks(from, occ);
      else if ((lsb & rookBits) !== 0) target = attacks.rookAttacks(from, occ);
      else target = attacks.queenAttacks(from, occ);
      let lo = (target.lo & cLo) >>> 0;
      let hi = (target.hi & cHi) >>> 0;
      if ((lsb & pins) !== 0) {
        const idx = (ctx.ksq << 6) | from;
        lo &= attacks.LINE_RAY_LO[idx];
        hi &= attacks.LINE_RAY_HI[idx];
      }
      count += sq.popcountParts(lo, hi);
    }
  }

  return count;
}


export function legalMovesInto(pos: Position, out: Uint16Array | Uint32Array, existingContext?: CheckContext): number {
  if (existingContext === undefined) {
    const direct = standardMovesInto(pos, out);
    if (direct !== undefined) return direct;
  }
  let count = 0;
  const ctx = existingContext ?? analyzeCheckContext(pos);
  const us = pos.turn;
  const isWhite = us === Color.White;
  const own = isWhite ? pos.board.white : pos.board.black;

  // 1. King
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kingPiece = isWhite ? P_W_K : P_B_K;
    const kd = destsFast(pos, ksq, kingPiece, ctx);
    let dLo = kd.lo >>> 0, dHi = kd.hi >>> 0;
    while (dLo !== 0) {
      const lsb = (dLo & -dLo) >>> 0;
      const to = Math.clz32(lsb) ^ 31;
      dLo = (dLo ^ lsb) >>> 0;
      out[count++] = (ksq | (to << 6)) >>> 0;
    }
    while (dHi !== 0) {
      const lsb = (dHi & -dHi) >>> 0;
      const to = 32 + (Math.clz32(lsb) ^ 31);
      dHi = (dHi ^ lsb) >>> 0;
      out[count++] = (ksq | (to << 6)) >>> 0;
    }
  }

  if (ctx.doubleCheck) return count;

  // 2. Pawns
  const pawnPiece = isWhite ? P_W_P : P_B_P;
  let pLo = (own.lo & pos.board.pawn.lo) >>> 0;
  let pHi = (own.hi & pos.board.pawn.hi) >>> 0;
  const promoRank = isWhite ? 7 : 0;
  const fastPawns = pos.epSquare === null && ctx.checkMask === sq.FULL
    && (((ctx.pinned.lo & pLo) | (ctx.pinned.hi & pHi)) === 0);
  const occ = pos.board.occupied;
  const enemy = isWhite ? pos.board.black : pos.board.white;

  const emitPawnDests = (from: number) => {
    let dLo = 0, dHi = 0;
    if (fastPawns) {
      // Exactly the standard pawn pseudo-destination set: when there is no
      // check, pawn pin or en-passant trap, this is already the legal set.
      if (isWhite) {
        const one = from + 8;
        if (!sq.has(occ, one)) {
          if (one < 32) dLo |= 1 << one;
          else dHi |= 1 << (one - 32);
          if (from >= 8 && from <= 15 && !sq.has(occ, from + 16)) dLo |= 1 << (from + 16);
        }
        if ((from & 7) !== 0 && sq.has(enemy, from + 7)) {
          const to = from + 7;
          if (to < 32) dLo |= 1 << to;
          else dHi |= 1 << (to - 32);
        }
        if ((from & 7) !== 7 && sq.has(enemy, from + 9)) {
          const to = from + 9;
          if (to < 32) dLo |= 1 << to;
          else dHi |= 1 << (to - 32);
        }
      } else {
        const one = from - 8;
        if (!sq.has(occ, one)) {
          if (one < 32) dLo |= 1 << one;
          else dHi |= 1 << (one - 32);
          if (from >= 48 && from <= 55 && !sq.has(occ, from - 16)) dHi |= 1 << (from - 48);
        }
        if ((from & 7) !== 0 && sq.has(enemy, from - 9)) {
          const to = from - 9;
          if (to < 32) dLo |= 1 << to;
          else dHi |= 1 << (to - 32);
        }
        if ((from & 7) !== 7 && sq.has(enemy, from - 7)) {
          const to = from - 7;
          if (to < 32) dLo |= 1 << to;
          else dHi |= 1 << (to - 32);
        }
      }
      dLo >>>= 0; dHi >>>= 0;
    } else {
      const legal = destsFast(pos, from, pawnPiece, ctx);
      dLo = legal.lo >>> 0; dHi = legal.hi >>> 0;
    }
    while (dLo !== 0) {
      const lsb = (dLo & -dLo) >>> 0;
      const to = Math.clz32(lsb) ^ 31;
      dLo = (dLo ^ lsb) >>> 0;
      if ((to >> 3) === promoRank) {
        out[count++] = (from | (to << 6) | (PROMO_QUEEN << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_ROOK << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_BISHOP << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_KNIGHT << 12)) >>> 0;
      } else {
        out[count++] = (from | (to << 6)) >>> 0;
      }
    }
    while (dHi !== 0) {
      const lsb = (dHi & -dHi) >>> 0;
      const to = 32 + (Math.clz32(lsb) ^ 31);
      dHi = (dHi ^ lsb) >>> 0;
      if ((to >> 3) === promoRank) {
        out[count++] = (from | (to << 6) | (PROMO_QUEEN << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_ROOK << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_BISHOP << 12)) >>> 0;
        out[count++] = (from | (to << 6) | (PROMO_KNIGHT << 12)) >>> 0;
      } else {
        out[count++] = (from | (to << 6)) >>> 0;
      }
    }
  };

  while (pLo !== 0) {
    const lsb = (pLo & -pLo) >>> 0;
    const from = Math.clz32(lsb) ^ 31;
    pLo = (pLo ^ lsb) >>> 0;
    emitPawnDests(from);
  }
  while (pHi !== 0) {
    const lsb = (pHi & -pHi) >>> 0;
    const from = 32 + (Math.clz32(lsb) ^ 31);
    pHi = (pHi ^ lsb) >>> 0;
    emitPawnDests(from);
  }

  // 3. Knights, Bishops, Rooks, Queens
  const emitRole = (roleBB: SquareSet, piece: { color: Color; role: Role }) => {
    let rLo = (own.lo & roleBB.lo) >>> 0;
    let rHi = (own.hi & roleBB.hi) >>> 0;
    while (rLo !== 0) {
      const lsb = (rLo & -rLo) >>> 0;
      const from = Math.clz32(lsb) ^ 31;
      rLo = (rLo ^ lsb) >>> 0;
      const d = destsFast(pos, from, piece, ctx);
      let dLo = d.lo >>> 0, dHi = d.hi >>> 0;
      while (dLo !== 0) {
        const lsbD = (dLo & -dLo) >>> 0;
        const to = Math.clz32(lsbD) ^ 31;
        dLo = (dLo ^ lsbD) >>> 0;
        out[count++] = (from | (to << 6)) >>> 0;
      }
      while (dHi !== 0) {
        const lsbD = (dHi & -dHi) >>> 0;
        const to = 32 + (Math.clz32(lsbD) ^ 31);
        dHi = (dHi ^ lsbD) >>> 0;
        out[count++] = (from | (to << 6)) >>> 0;
      }
    }
    while (rHi !== 0) {
      const lsb = (rHi & -rHi) >>> 0;
      const from = 32 + (Math.clz32(lsb) ^ 31);
      rHi = (rHi ^ lsb) >>> 0;
      const d = destsFast(pos, from, piece, ctx);
      let dLo = d.lo >>> 0, dHi = d.hi >>> 0;
      while (dLo !== 0) {
        const lsbD = (dLo & -dLo) >>> 0;
        const to = Math.clz32(lsbD) ^ 31;
        dLo = (dLo ^ lsbD) >>> 0;
        out[count++] = (from | (to << 6)) >>> 0;
      }
      while (dHi !== 0) {
        const lsbD = (dHi & -dHi) >>> 0;
        const to = 32 + (Math.clz32(lsbD) ^ 31);
        dHi = (dHi ^ lsbD) >>> 0;
        out[count++] = (from | (to << 6)) >>> 0;
      }
    }
  };

  emitRole(pos.board.knight, isWhite ? P_W_N : P_B_N);
  emitRole(pos.board.bishop, isWhite ? P_W_B : P_B_B);
  emitRole(pos.board.rook, isWhite ? P_W_R : P_B_R);
  emitRole(pos.board.queen, isWhite ? P_W_Q : P_B_Q);

  return count;
}

export function forEachLegalMove(
  pos: Position,
  fn: (from: number, to: number, promo: number) => void,
): void {
  const ctx = analyzeCheckContext(pos);
  const us = pos.turn;
  const isWhite = us === Color.White;
  const own = isWhite ? pos.board.white : pos.board.black;

  // 1. King
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kingPiece = isWhite ? P_W_K : P_B_K;
    const kd = destsFast(pos, ksq, kingPiece, ctx);
    let dLo = kd.lo >>> 0, dHi = kd.hi >>> 0;
    while (dLo !== 0) {
      const lsb = (dLo & -dLo) >>> 0;
      const to = Math.clz32(lsb) ^ 31;
      dLo = (dLo ^ lsb) >>> 0;
      fn(ksq, to, PROMO_NONE);
    }
    while (dHi !== 0) {
      const lsb = (dHi & -dHi) >>> 0;
      const to = 32 + (Math.clz32(lsb) ^ 31);
      dHi = (dHi ^ lsb) >>> 0;
      fn(ksq, to, PROMO_NONE);
    }
  }

  if (ctx.doubleCheck) return;

  // 2. Pawns
  const pawnPiece = isWhite ? P_W_P : P_B_P;
  let pLo = (own.lo & pos.board.pawn.lo) >>> 0;
  let pHi = (own.hi & pos.board.pawn.hi) >>> 0;
  const promoRank = isWhite ? 7 : 0;

  const visitPawnDests = (from: number) => {
    const legal = destsFast(pos, from, pawnPiece, ctx);
    let dLo = legal.lo >>> 0, dHi = legal.hi >>> 0;
    while (dLo !== 0) {
      const lsb = (dLo & -dLo) >>> 0;
      const to = Math.clz32(lsb) ^ 31;
      dLo = (dLo ^ lsb) >>> 0;
      if ((to >> 3) === promoRank) {
        fn(from, to, PROMO_QUEEN);
        fn(from, to, PROMO_ROOK);
        fn(from, to, PROMO_BISHOP);
        fn(from, to, PROMO_KNIGHT);
      } else {
        fn(from, to, PROMO_NONE);
      }
    }
    while (dHi !== 0) {
      const lsb = (dHi & -dHi) >>> 0;
      const to = 32 + (Math.clz32(lsb) ^ 31);
      dHi = (dHi ^ lsb) >>> 0;
      if ((to >> 3) === promoRank) {
        fn(from, to, PROMO_QUEEN);
        fn(from, to, PROMO_ROOK);
        fn(from, to, PROMO_BISHOP);
        fn(from, to, PROMO_KNIGHT);
      } else {
        fn(from, to, PROMO_NONE);
      }
    }
  };

  while (pLo !== 0) {
    const lsb = (pLo & -pLo) >>> 0;
    const from = Math.clz32(lsb) ^ 31;
    pLo = (pLo ^ lsb) >>> 0;
    visitPawnDests(from);
  }
  while (pHi !== 0) {
    const lsb = (pHi & -pHi) >>> 0;
    const from = 32 + (Math.clz32(lsb) ^ 31);
    pHi = (pHi ^ lsb) >>> 0;
    visitPawnDests(from);
  }

  // 3. Knights, Bishops, Rooks, Queens
  const visitRole = (roleBB: SquareSet, piece: { color: Color; role: Role }) => {
    let rLo = (own.lo & roleBB.lo) >>> 0;
    let rHi = (own.hi & roleBB.hi) >>> 0;
    while (rLo !== 0) {
      const lsb = (rLo & -rLo) >>> 0;
      const from = Math.clz32(lsb) ^ 31;
      rLo = (rLo ^ lsb) >>> 0;
      const d = destsFast(pos, from, piece, ctx);
      let dLo = d.lo >>> 0, dHi = d.hi >>> 0;
      while (dLo !== 0) {
        const lsbD = (dLo & -dLo) >>> 0;
        const to = Math.clz32(lsbD) ^ 31;
        dLo = (dLo ^ lsbD) >>> 0;
        fn(from, to, PROMO_NONE);
      }
      while (dHi !== 0) {
        const lsbD = (dHi & -dHi) >>> 0;
        const to = 32 + (Math.clz32(lsbD) ^ 31);
        dHi = (dHi ^ lsbD) >>> 0;
        fn(from, to, PROMO_NONE);
      }
    }
    while (rHi !== 0) {
      const lsb = (rHi & -rHi) >>> 0;
      const from = 32 + (Math.clz32(lsb) ^ 31);
      rHi = (rHi ^ lsb) >>> 0;
      const d = destsFast(pos, from, piece, ctx);
      let dLo = d.lo >>> 0, dHi = d.hi >>> 0;
      while (dLo !== 0) {
        const lsbD = (dLo & -dLo) >>> 0;
        const to = Math.clz32(lsbD) ^ 31;
        dLo = (dLo ^ lsbD) >>> 0;
        fn(from, to, PROMO_NONE);
      }
      while (dHi !== 0) {
        const lsbD = (dHi & -dHi) >>> 0;
        const to = 32 + (Math.clz32(lsbD) ^ 31);
        dHi = (dHi ^ lsbD) >>> 0;
        fn(from, to, PROMO_NONE);
      }
    }
  };

  visitRole(pos.board.knight, isWhite ? P_W_N : P_B_N);
  visitRole(pos.board.bishop, isWhite ? P_W_B : P_B_B);
  visitRole(pos.board.rook, isWhite ? P_W_R : P_B_R);
  visitRole(pos.board.queen, isWhite ? P_W_Q : P_B_Q);
}

// Promotion pieces in generation order (hoisted module constant — the old
// per-call array literal allocated on every promotion move in the hot loop).
const PROMO_ROLES: Role[] = [Role.Queen, Role.Rook, Role.Bishop, Role.Knight];

function genLegalMoves(pos: Position): Move[] {
  const moves: Move[] = [];
  const ctx = analyzeCheckContext(pos);
  const us = pos.turn;
  const isWhite = us === Color.White;
  const own = isWhite ? pos.board.white : pos.board.black;
  const plans = ctx.castlingPlans;

  // 1. King
  const ksq = ctx.ksq;
  if (ksq >= 0) {
    const kingPiece = isWhite ? P_W_K : P_B_K;
    sq.forEachSquare(destsFast(pos, ksq, kingPiece, ctx), (to) => {
      const isCastling = plans.length > 0 && planForDest(plans, to) !== null;
      moves.push({ from: ksq, to, promotion: null, isEnPassant: false, isCastling, isPromotion: false });
    });
  }

  if (ctx.doubleCheck) return moves;

  // 2. Pawns
  const pawnPiece = isWhite ? P_W_P : P_B_P;
  sq.forEachSquare(sq.and(own, pos.board.pawn), (from) => {
    const legal = destsFast(pos, from, pawnPiece, ctx);
    sq.forEachSquare(legal, (to) => {
      const destRank = to >> 3;
      if ((isWhite && destRank === 7) || (!isWhite && destRank === 0)) {
        for (const promo of PROMO_ROLES) {
          moves.push({ from, to, promotion: promo, isPromotion: true, isEnPassant: false, isCastling: false });
        }
      } else {
        let isEnPassant = false;
        if (pos.epSquare !== null && to === pos.epSquare) {
          const fileDiff = Math.abs((to & 7) - (from & 7));
          const dir = isWhite ? 1 : -1;
          if (fileDiff === 1 && destRank - (from >> 3) === dir) isEnPassant = true;
        }
        moves.push({ from, to, promotion: null, isEnPassant, isCastling: false, isPromotion: false });
      }
    });
  });

  // 3. Knights, Bishops, Rooks, Queens
  const addPieceMoves = (roleBB: SquareSet, piece: { color: Color; role: Role }) => {
    sq.forEachSquare(sq.and(own, roleBB), (from) => {
      sq.forEachSquare(destsFast(pos, from, piece, ctx), (to) => {
        moves.push({ from, to, promotion: null, isEnPassant: false, isCastling: false, isPromotion: false });
      });
    });
  };

  addPieceMoves(pos.board.knight, isWhite ? P_W_N : P_B_N);
  addPieceMoves(pos.board.bishop, isWhite ? P_W_B : P_B_B);
  addPieceMoves(pos.board.rook, isWhite ? P_W_R : P_B_R);
  addPieceMoves(pos.board.queen, isWhite ? P_W_Q : P_B_Q);

  return moves;
}


// Promotion pieces in generation order (hoisted module constant — the old
// per-call array literal allocated on every promotion move in the hot loop).
export const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// Deterministic unique 2-char node id (same alphabet/contract the
// workstation's `createUniqueMoveNodeId` relies on — mirrors chesstree.ts).
const TREE_ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function nextTreeNodeId(siblings: TreeNode[]): string {
  const used = new Set(siblings.map((x) => x.id));
  for (const first of TREE_ID_ALPHABET) {
    for (const second of TREE_ID_ALPHABET) {
      const id = first + second;
      if (!used.has(id)) return id;
    }
  }
  return "zz";
}

/** Baseline-style color name. */
export type ColorName = "w" | "b";
/** Baseline-style piece type char. */
export type PieceChar = "p" | "n" | "b" | "r" | "q" | "k";

/** Verbose move object (chessjs-consumer `Move` shape). */
export type VerboseMove = {
  color: ColorName;
  from: string;
  to: string;
  /** Absent on a null move (pass) — a pass moves no piece. */
  piece?: PieceChar;
  captured?: PieceChar;
  promotion?: PieceChar;
  flags: string;
  san: string;
  lan: string;
  before: string;
  after: string;
};

const ROLE_CHARS: Record<number, PieceChar> = {
  0: "p", 1: "n", 2: "b", 3: "r", 4: "q", 5: "k",
};

const PROMO_ORDER = [4, 3, 2, 1]; // Role.Queen, Role.Rook, Role.Bishop, Role.Knight

function colorName(turn: Color): ColorName {
  return turn === Color.White ? "w" : "b";
}

export type HistoryEntry = {
  readonly before: Position;
  readonly after: Position;
  readonly move: Move;
  readonly san: string;
  readonly boardUndo?: BoardUndo | NullUndo;
  readonly prev_checkers?: SquareSet;
  readonly prev_zobrist?: ZobristKey;
};

export type { BoardUndo as Undo, NullUndo };
export { Board };

/** Expands pawn back-rank destinations into the four promotions. */
function buildMoves(pos: Position, role: number, from: number, to: number): Move[] {
  const toRank = to >> 3;
  if (role === 0 && (toRank === 7 || toRank === 0)) {
    return PROMO_ORDER.map((promotion) => ({
      from,
      to,
      promotion: promotion as Role,
      isPromotion: true,
      isEnPassant: false,
      isCastling: false,
    }));
  }
  const isEp =
    role === 0 &&
    pos.epSquare !== null &&
    to === pos.epSquare &&
    (to & 7) !== (from & 7);
  const isCastling = role === 5 ? detectCastling(pos, from, to) !== null : false;
  return [{ from, to, promotion: null, isPromotion: false, isEnPassant: isEp, isCastling }];
}

function parseFullmove(fen: string): number {
  const fields = fen.split(/\s+/);
  const n = Number(fields[5]);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** True when a LEGAL en passant capture onto `pos.epSquare` exists. */
function hasLegalEpCapture(pos: Position): boolean {
  const ep = pos.epSquare;
  if (ep === null || ep === undefined) return false;
  for (const [from, set] of allDests(pos)) {
    if ((from & 7) === (ep & 7)) continue; // ep capture is diagonal
    const p = pieceAt(pos.board, from);
    if (!p || p.role !== 0) continue;
    if (sq.has(set, ep)) return true;
  }
  return false;
}

/**
 * Unified root `Chess` (design D1): the chess.js-ergonomic mutable façade
 * over the immutable engine core, extended with the high-performance
 * bitboard surface, zero-alloc Zobrist hashing and 16-bit packed moves2, and
 * native tree navigation. Lives at the ROOT entrypoint so the tree-shakeable
 * `gigachess/core` graph stays free of FEN/PGN/tree facade code.
 */
export class Chess {
  #board: Board|Board96;
  #nativeHistory: Board96[] = [];
  #startFen: string;
  #history: HistoryEntry[] = [];

  constructor(fen: string | Position = INITIAL_FEN) {
    this.#board = this.#createBoard(fen);
    this.#startFen = this.fen();
  }

  #createBoard(input:string|Position):Board|Board96{
    if(typeof input==="string"){
      try{return Board96.fromFen(input);}catch{}
      return new Board(input);
    }
    return nativeFromLegacyPosition(input)??new Board(input);
  }
  #position():Position{return this.#board instanceof Board96?nativePositionProjection(this.#board):this.#board.pos;}
  #nativeFen(b:Board96):string{
    const fen=b.toFen();if(b.epSquare===null||b.hasLegalEp())return fen;
    const fields=fen.split(" ");fields[3]="-";return fields.join(" ");
  }
  #nativePlay(b:Board96,word:number):VerboseMove{
    const snapshot=b.clone(),before=nativePositionProjection(b),move=moveFromNativeWord(b,word),san=b.toSan(word),beforeFen=this.#nativeFen(b);
    b.playTrusted(word);
    const after=nativePositionProjection(b);
    this.#nativeHistory.push(snapshot);
    this.#history.push({before,after,move,san,prev_checkers:before.checkers,prev_zobrist:before.zobristLo!==undefined&&before.zobristHi!==undefined?{lo:before.zobristLo,hi:before.zobristHi}:undefined});
    return this.#describe(before,move,after,san,beforeFen,this.#nativeFen(b));
  }
  #nativeMoveInput(b:Board96,input:string|{from:string;to:string;promotion?:string}):number|null{
    let word:number|null=null;
    if(typeof input==="string"){
      word=b.parseSan(input);
      if(word===null){
        const uci=parseUci(input);
        if(uci.ok)word=nativeWordFromMove(b,uci.value);
      }
      if(word===null||!b.isLegal(word)){
        // Historical tolerant chess.js notation remains a lexical adapter
        // fallback; the authoritative legality decision is always native.
        const san=parseSan(input,nativePositionProjection(b));
        if(san.ok)word=nativeWordFromMove(b,san.value);
      }
    }else{
      const from=parseSquare(input.from),to=parseSquare(input.to);
      if(from===undefined||to===undefined)return null;
      let promo=0;
      if(b.roleAt(from)===0&&(to>>>3)===(b.turn?7:0))promo=input.promotion?(" nbrq".indexOf(input.promotion.toLowerCase())):4;
      if(promo<0)return null;
      word=normalizeNativeWord(b,from|(to<<6)|(promo<<12));
    }
    return word!==null&&b.isLegal(word)?word:null;
  }

  /** Replaces the current position (throws on an invalid FEN). */
  load(fen: string): void {
    this.#board=this.#createBoard(fen);
    this.#startFen=this.fen();
    this.#history=[];this.#nativeHistory=[];
  }

  /** Resets to the initial position and clears history. */
  reset(): void {
    this.load(INITIAL_FEN);
  }

  /** Current FEN (byte-identical to the engine's makeFen modulo ep filtering). */
  fen(): string {
    return this.#board instanceof Board96?this.#nativeFen(this.#board):this.#fenOf(this.#board.pos);
  }

  /** Side to move: "w" | "b". */
  turn(): ColorName {
    return this.#board instanceof Board96?(this.#board.turn?"w":"b"):colorName(this.#board.turn);
  }

  /** Current fullmove number (starts at 1). */
  moveNumber(): number {
    return this.#board instanceof Board96?this.#board.fullmove:this.#board.fullmoves;
  }

  /**
   * Plays a move given as SAN (tolerant: `+`/`#` suffixes, `x` on quiet moves,
   * `0-0`/`O-O`), as UCI (`e2e4`, `e7e8q`), or as a {from,to,promotion?}
   * object. Returns the verbose move, or null when the move is illegal.
   */
  move(input: string | { from: string; to: string; promotion?: string }): VerboseMove | null {
    if(this.#board instanceof Board96){const word=this.#nativeMoveInput(this.#board,input);return word===null?null:this.#nativePlay(this.#board,word);}
    const pos = this.#board.pos;
    let mv: Move | null = null;
    let moveWord: number | null = null;
    if (typeof input === "string") {
      const sanRes = parseSan(input, pos);
      if (sanRes.ok) {
        mv = sanRes.value;
        moveWord = packOf(mv);
      } else {
        const uciRes = parseUci(input);
        if (uciRes.ok && isLegal(pos, uciRes.value)) {
          mv = uciRes.value;
          moveWord = packOf(mv);
        }
      }
    } else {
      const from = parseSquare(input.from);
      const to = parseSquare(input.to);
      if (from !== undefined && to !== undefined) {
        const piece = pieceAt(this.#board.board, from);
        const promotion = input.promotion
          ? ({ q: 4, r: 3, b: 2, n: 1 } as Record<string, Role>)[input.promotion.toLowerCase()]
          : undefined;
        for (const cand of buildMoves(pos, piece ? piece.role : -1, from, to)) {
          if (cand.promotion !== null && cand.promotion !== undefined && promotion !== undefined && cand.promotion !== promotion) continue;
          if (isLegal(pos, cand)) {
            mv = cand;
            moveWord = packOf(mv);
            break;
          }
        }
      }
    }
    if (!mv || moveWord === null) return null;
    const before = this.#board.toPosition();
    const san = makeSan(mv, before);
    const boardUndo = this.#board.makeMove(moveWord);
    const after = this.#board.toPosition();
    this.#history.push({
      before,
      after,
      move: mv,
      san,
      boardUndo,
      prev_checkers: before.checkers,
      prev_zobrist: before.zobristLo !== undefined && before.zobristHi !== undefined ? { lo: before.zobristLo, hi: before.zobristHi } : undefined,
    });
    return this.#describe(before, mv, after, san);
  }

  /**
   * Legal moves. Default: SAN strings. `{ verbose: true }`: VerboseMove[]
   * (shape-compatible with the chessjs consumer baseline). `{ square }`
   * filters by origin square ("e2").
   */
  moves(options: { square?: string; verbose: true }): VerboseMove[];
  moves(options?: { square?: string; verbose?: false }): string[];
  moves(options?: { square?: string; verbose?: boolean }): string[] | VerboseMove[] {
    if(this.#board instanceof Board96){
      const b=this.#board,from=options?.square===undefined?undefined:parseSquare(options.square);
      if(options?.square!==undefined&&from===undefined)return [];
      const before=options?.verbose?nativePositionProjection(b):undefined,beforeFen=before?this.#nativeFen(b):undefined;
      const out:(string|VerboseMove)[]=[];
      for(const word of b.legalMoves()){
        if(from!==undefined&&(word&63)!==from)continue;
        const san=b.toSan(word);
        if(before){const child=b.clone();child.playTrusted(word);out.push(this.#describe(before,moveFromNativeWord(b,word),nativePositionProjection(child),san,beforeFen,this.#nativeFen(child)));}
        else out.push(san);
      }
      return out as string[]|VerboseMove[];
    }
    const legacy=this.#board;
    const pos = this.#board.pos;
    const out: (string | VerboseMove)[] = [];
    const emit = (from: number, set: { lo: number; hi: number }) => {
      const piece = pieceAt(legacy.board, from);
      if (!piece) return;
      sq.forEachSquare(set, (to) => {
        for (const mv of buildMoves(pos, piece.role, from, to)) {
          const san = makeSan(mv, pos);
          if (options?.verbose) out.push(this.#describe(pos, mv, makeMove(pos, mv), san));
          else out.push(san);
        }
      });
    };
    if (options?.square !== undefined) {
      const sqIdx = parseSquare(options.square);
      if (sqIdx === undefined) return [];
      emit(sqIdx, dests(pos, sqIdx));
    } else {
      for (const [from, set] of allDests(pos)) emit(from, set);
    }
    return out as string[] | VerboseMove[];
  }

  /** SAN history by default; `{ verbose: true }` for full move objects. */
  history(options: { verbose: true }): VerboseMove[];
  history(options?: { verbose?: false }): string[];
  history(options?: { verbose?: boolean }): string[] | VerboseMove[] {
    if (options?.verbose) {
      return this.#history.map((h) => this.#describe(h.before, h.move, h.after, h.san));
    }
    return this.#history.map((h) => h.san);
  }

  /** Reverts the last move; returns it in verbose shape, or null if none. */
  undo(): VerboseMove | null {
    const last = this.#history.pop();
    if (!last) return null;
    if(this.#board instanceof Board96){
      const before=this.#nativeHistory.pop();if(!before)throw Error("Missing native undo");
      this.#board=before;
    }else if (last.boardUndo) {
      this.#board.unmakeMove(last.boardUndo);
    } else {
      this.#board = new Board(last.before);
    }
    return this.#describe(last.before, last.move, last.after, last.san);
  }

  isCheck(): boolean { return this.#board.inCheck(); }
  inCheck(): boolean { return this.#board.inCheck(); }
  isCheckmate(): boolean { return this.#board instanceof Board96?this.#board.isCheckmate():isCheckmate(this.#board.pos); }
  isStalemate(): boolean { return this.#board instanceof Board96?this.#board.isStalemate():isStalemate(this.#board.pos); }

  /** Draw by insufficient material, the fifty-move rule, or threefold repetition. */
  isDraw(): boolean {
    if (this.isInsufficientMaterial()) return true;
    if (this.isDrawByFiftyMoves()) return true;
    if (this.isThreefoldRepetition()) return true;
    return false;
  }

  /** Draw by the fifty-move rule. */
  isDrawByFiftyMoves(): boolean { return this.#board instanceof Board96?this.#board.isFiftyMoveDraw():isFiftyMoveDraw(this.#board.pos); }

  /** Draw by insufficient material. */
  isInsufficientMaterial(): boolean { return this.#board instanceof Board96?this.#board.isInsufficientMaterial():isInsufficientMaterial(this.#board.pos); }

  /** Draw by threefold repetition over the game's position history. */
  isThreefoldRepetition(): boolean {
    if(this.#board instanceof Board96){let count=1;for(const b of this.#nativeHistory)if(this.#board.equalsForRepetition(b)&&++count>=3)return true;return false;}
    return isThreefoldRepetition(this.#positions());
  }

  /** Game over: checkmate, stalemate, or draw. */
  isGameOver(): boolean { return this.isCheckmate() || this.isStalemate() || this.isDraw(); }

  /** Piece on a square ("e2"), or undefined. */
  get(square: string): { type: PieceChar; color: ColorName } | undefined {
    const sqIdx = parseSquare(square);
    if (sqIdx === undefined) return undefined;
    if(this.#board instanceof Board96){const r=this.#board.roleAt(sqIdx),c=this.#board.colorAt(sqIdx);return r<0||c===undefined?undefined:{type:ROLE_CHARS[r],color:c?"w":"b"};}
    const p = pieceAt(this.#position().board, sqIdx);
    if (!p) return undefined;
    return { type: ROLE_CHARS[p.role], color: colorName(p.color) };
  }

  /** 8x8 board, rank 8 first; null on empty squares. */
  board(): ({ square: string; type: PieceChar; color: ColorName } | null)[][] {
    const rows: ({ square: string; type: PieceChar; color: ColorName } | null)[][] = [];
    if(this.#board instanceof Board96){
      const pieces=new Uint8Array(64);this.#board.readPieces(pieces);
      for(let r=7;r>=0;r--){const row:({square:string;type:PieceChar;color:ColorName}|null)[]=[];for(let f=0;f<8;f++){const i=r*8+f,p=pieces[i];row.push(p?{square:squareName(i),type:ROLE_CHARS[(p-1)%6],color:p<=6?"w":"b"}:null);}rows.push(row);}
      return rows;
    }
    const board=this.#position().board;
    for (let rank = 7; rank >= 0; rank--) {
      const row: ({ square: string; type: PieceChar; color: ColorName } | null)[] = [];
      for (let file = 0; file < 8; file++) {
        const sqIdx = rank * 8 + file;
        const p = pieceAt(board, sqIdx);
        row.push(p ? { square: squareName(sqIdx), type: ROLE_CHARS[p.role], color: colorName(p.color) } : null);
      }
      rows.push(row);
    }
    return rows;
  }

  /** "light" | "dark" square color (a1 is dark, h1 is light). */
  squareColor(square: string): "light" | "dark" | undefined {
    const sqIdx = parseSquare(square);
    if (sqIdx === undefined) return undefined;
    return (((sqIdx & 7) + (sqIdx >> 3)) & 1) === 0 ? "dark" : "light";
  }

  /** PGN: Seven Tag Roster defaults, FEN/SetUp for non-default starts, numbered movetext. */
  pgn(): string {
    const headers = new Map<string, string>([
      ["Event", "?"],
      ["Site", "?"],
      ["Date", "????.??.??"],
      ["Round", "?"],
      ["White", "?"],
      ["Black", "?"],
      ["Result", "*"],
    ]);
    if (this.#startFen !== INITIAL_FEN) {
      headers.set("SetUp", "1");
      headers.set("FEN", this.#startFen);
    }
    let out = "";
    for (const [k, v] of headers) out += `[${k} "${v}"]\n`;
    out += "\n";
    out += this.#movetext();
    return out;
  }

  // ---- unified high-performance surface (design D1) ----

  /** Legal destinations for one square ("e2" or index). */
  dests(square: string | number): SquareSet {
    const sqIdx = typeof square === "number" ? square : parseSquare(square);
    if (sqIdx === undefined) return { lo: 0, hi: 0 };
    if(this.#board instanceof Board96){let lo=0,hi=0;for(const word of this.#board.legalMoves())if((word&63)===sqIdx){const to=(word>>>6)&63;if(to<32)lo|=1<<to;else hi|=1<<(to-32);}return {lo:lo>>>0,hi:hi>>>0};}
    return dests(this.#board.pos, sqIdx);
  }

  /** Legal destinations for every piece of the side to move. */
  allDests(): Map<number, SquareSet> {
    if(this.#board instanceof Board96){const out=new Map<number,{lo:number;hi:number}>();for(const word of this.#board.legalMoves()){const f=word&63,t=(word>>>6)&63,d=out.get(f)??{lo:0,hi:0};if(t<32)d.lo=(d.lo|(1<<t))>>>0;else d.hi=(d.hi|(1<<(t-32)))>>>0;out.set(f,d);}return out;}
    return allDests(this.#board.pos);
  }

  /** True when `move` is legal in the current position. */
  isLegal(move: Move): boolean { return this.#board instanceof Board96?this.#board.isLegal(nativeWordFromMove(this.#board,move)):isLegal(this.#board.pos, move); }

  /** Genuine recursive perft node count (no shortcuts). */
  perft(depth: number): number { return this.#board.perft(depth); }

  /** Applies an engine move in place (immutable core stays pure underneath). */
  play(move: Move): this {
    if(this.#board instanceof Board96){const word=nativeWordFromMove(this.#board,move);if(!this.#board.isLegal(word))throw Error("Illegal move");this.#nativePlay(this.#board,word);return this;}
    const before = this.#board.toPosition();
    const san = makeSan(move, before);
    const moveWord = packOf(move);
    const boardUndo = this.#board.makeMove(moveWord);
    const after = this.#board.toPosition();
    this.#history.push({
      before,
      after,
      move,
      san,
      boardUndo,
      prev_checkers: before.checkers,
      prev_zobrist: before.zobristLo !== undefined && before.zobristHi !== undefined ? { lo: before.zobristLo, hi: before.zobristHi } : undefined,
    });
    return this;
  }

  /** Current 64-bit Zobrist key (zero-BigInt {lo, hi} halves). */
  zobrist(): ZobristKey {
    return this.#board instanceof Board96&&!zobristTablesLoaded()?{lo:0,hi:0}:this.#board.zobrist();
  }

  /** Current Zobrist key as 16 zero-padded hex digits (hi first). */
  zobristHex(): string { return this.#board instanceof Board96&&!zobristTablesLoaded()?"0000000000000000":this.#board.zobristHex(); }

  /** Packs the game's move history into a 16-bit moves2 stream. */
  toMoves2(): Uint16Array {
    const words = new Uint16Array(this.#history.length);
    for (let i = 0; i < this.#history.length; i++) words[i] = packOf(this.#history[i].move);
    return words;
  }

  /** Replays a moves2 stream (Uint16Array or little-endian Uint8Array) in place. */
  loadMoves2(buffer: Uint16Array | Uint8Array, startFen: string = INITIAL_FEN): void {
    this.load(startFen);
    this.#startFen = startFen;
    // The compatibility facade historically ignores a trailing byte. Decode
    // explicitly to support unaligned byte slices and big-endian hosts.
    let words:Uint16Array;
    if(buffer instanceof Uint16Array)words=buffer;
    else{words=new Uint16Array(buffer.byteLength>>>1);const view=new DataView(buffer.buffer,buffer.byteOffset,buffer.byteLength);for(let i=0;i<words.length;i++)words[i]=view.getUint16(i*2,true);}
    for (const mv of packedToMoves(words)) {
      if (!this.isLegal(mv)) throw new Error(`moves2 replay: illegal move ${mv.from}->${mv.to}`);
      this.play(mv);
    }
  }

  /** Builds a Chess game from a moves2 stream (startpos, or a custom start FEN). */
  static fromMoves2(buffer: Uint16Array | Uint8Array, startFen: string = INITIAL_FEN): Chess {
    const game = new Chess(startFen);
    game.loadMoves2(buffer, startFen);
    return game;
  }

  /** Wraps an arbitrary engine Setup. */
  static fromSetup(setup: Setup): Chess {
    return new Chess(setup as Position);
  }

  /** Fresh game from the standard initial position. */
  static default(): Chess {
    return new Chess(INITIAL_FEN);
  }

  /** FEN the game started from (for tree roots / PGN headers). */
  get startFen(): string { return this.#startFen; }

  /** Live engine position (read-only view over the internal state). */
  get pos(): Position { return this.#position(); }
  get _pos(): Position { return this.#position(); }
  get boardInstance(): Board|Board96 { return this.#board; }

  /** Internal history log (read-only view; used by toTree). */
  get historyEntries(): readonly HistoryEntry[] { return this.#history; }

  /**
   * Exports the live game as a chesstree wrapper: recursive variation
   * navigation (`nodeAtPath`, `getNodeList`, `addNode`, `setCommentAt`, …)
   * and full recursive PGN rendering via `tree.pgn()`.
   */
  toTree(): TreeWrapper {
    const root: TreeNode = { id: "", ply: 0, fen: this.#startFen, uci: "", children: [] };
    let ply = 0;
    let node = root;
    for (const h of this.#history) {
      const child: TreeNode = {
        id: nextTreeNodeId(node.children),
        ply: ++ply,
        san: h.san,
        fen: makeFen(h.after),
        uci: makeUci(h.move),
        children: [],
      };
      node.children.push(child);
      node = child;
    }
    return buildTreeWrapper(root);
  }

  /**
   * Imports a PGN (headers + recursive variations), loads the mainline into
   * this game, and returns the analysis tree wrapper.
   */
  loadTree(pgn: string): TreeWrapper {
    const data = pgnImportData(pgn);
    const root = data.treeParts[0];
    this.reset();
    if (root && root.fen && root.fen !== INITIAL_FEN) {
      const r = parseFen(root.fen);
      if (r.ok) this.load(root.fen);
    }
    let node: TreeNode | undefined = root?.children[0];
    while (node) {
      if (node.san) this.move(node.san);
      node = node.children[0];
    }
    return buildTreeWrapper(root ?? { id: "", ply: 0, fen: INITIAL_FEN, uci: "", children: [] });
  }

  #movetext(): string {
    const sans = this.#history.map((h) => h.san);
    let fullmove = parseFullmove(this.#startFen);
    const blackToStart = this.#startFen.split(/\s+/)[1] === "b";
    let s = "";
    let ply = 0;
    if (blackToStart && sans.length > 0) {
      s += `${fullmove}... ${sans[0]} `;
      ply = 1;
      fullmove++;
    }
    while (ply < sans.length) {
      s += `${fullmove}. ${sans[ply]} `;
      ply++;
      if (ply < sans.length) {
        s += `${sans[ply]} `;
        ply++;
      }
      fullmove++;
    }
    s = s.trimEnd();
    return s + (s ? " " : "") + "*";
  }

  #positions(): Position[] {
    const out: Position[] = [];
    if (this.#history.length > 0) out.push(this.#history[0].before);
    for (const h of this.#history) out.push(h.after);
    return out;
  }

  #describe(pos: Position, mv: Move, after: Position, san: string,beforeFen?:string,afterFen?:string): VerboseMove {
    // A pass moves no piece: it has no origin, destination or piece, so the
    // chess.js-shaped record is built from the pass contract instead.
    if (isNullMove(mv)) {
      return {
        color: colorName(pos.turn),
        from: "",
        to: "",
        flags: "",
        san,
        lan: makeUci(mv),
        before: beforeFen??this.#fenOf(pos),
        after: afterFen??this.#fenOf(after),
      };
    }
    const piece = pieceAt(pos.board, mv.from);
    if (!piece) throw new Error("corrupt move: missing origin piece");
    const target = pieceAt(pos.board, mv.to);
    const isEp =
      !!mv.isEnPassant ||
      (piece.role === 0 && pos.epSquare !== null && mv.to === pos.epSquare && (mv.to & 7) !== (mv.from & 7));
    const isCapture = !!target && target.color !== pos.turn && !isEp;
    const isDoublePush = piece.role === 0 && Math.abs((mv.to >> 3) - (mv.from >> 3)) === 2;
    let castlingKingside: boolean | null = null;
    if (mv.isCastling) {
      const plan = detectCastling(pos, mv.from, mv.to);
      castlingKingside = plan ? plan.side === "king" : (mv.to & 7) === 6;
    }
    // Baseline flag semantics: castling is exclusively "k"/"q"; otherwise one
    // base flag — "e" (en passant), "c" (capture), "b" (double pawn push) or
    // "n" (quiet) — plus "p" appended for promotions ("np"/"cp").
    const flags: string[] = [];
    if (castlingKingside !== null) {
      flags.push(castlingKingside ? "k" : "q");
    } else {
      if (isEp) flags.push("e");
      else if (isCapture) flags.push("c");
      else if (isDoublePush) flags.push("b");
      else flags.push("n");
      if (mv.promotion) flags.push("p");
    }
    // consumer-baseline parity: castling reports the king's landing square
    // ("e1g1") for both `to` and `lan`, not the engine's rook-capture form
    const landingSq = castlingKingside !== null ? (mv.from >> 3) * 8 + (castlingKingside ? 6 : 2) : null;
    const lan = landingSq !== null ? squareName(mv.from) + squareName(landingSq) : makeUci(mv);
    const out: VerboseMove = {
      color: colorName(pos.turn),
      from: squareName(mv.from),
      to: landingSq !== null ? squareName(landingSq) : squareName(mv.to),
      piece: ROLE_CHARS[piece.role],
      flags: flags.join(""),
      san,
      lan,
      before: beforeFen??this.#fenOf(pos),
      after: afterFen??this.#fenOf(after),
    };
    if (isCapture || isEp) out.captured = isEp || !target ? "p" : ROLE_CHARS[target.role];
    if (mv.promotion) out.promotion = ROLE_CHARS[mv.promotion];
    return out;
  }

  /**
   * FEN with consumer-baseline ep semantics: the ep square is emitted only
   * when a LEGAL en passant capture exists (pseudo-legal-but-pinned captures
   * are suppressed). The core makeFen keeps the raw ep square
   * (engine-compatible); the chessjs-facing surface filters it.
   */
  #fenOf(pos: Position): string {
    const fen = makeFen(pos,pos.isChess960?{chess960:true}:undefined);
    const ep = pos.epSquare;
    if (ep === null || ep === undefined) return fen;
    const fields = fen.split(" ");
    if (fields[3] !== squareName(ep)) return fen; // engine already suppressed it
    if (!hasLegalEpCapture(pos)) {
      fields[3] = "-";
    }
    return fields.join(" ");
  }
}
