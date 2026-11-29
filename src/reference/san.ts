// src/san.ts — parseSan/makeSan, parseUci/makeUci per purechess-rules
// Clean-room from spec tables + FIDE notes, no G P L

import * as sq from "../squareSet.js";
import type { SquareSet } from "../squareSet.js";
import * as board from "./board.js";
import * as chess from "./chess.js";
import * as attacks from "../attacks.js";
import { Color, Role } from "../types.js";
import type { Position, Move, Result, SanError, UciError } from "../types.js";
import { Err, Ok } from "../types.js";
import { squareFile, squareRank, parseSquare, squareName } from "../util.js";
import { isNullMove, nullMove, NULL_MOVE_SAN, NULL_MOVE_UCI } from "../packedMove.js";

const ROLE_SAN = ["", "N", "B", "R", "Q", "K"];
const roleToSanChar = (role: Role): string => ROLE_SAN[role] ?? "";

/**
 * The null move is a first-class pass, not a placeholder alias: the only SAN
 * tokens that denote one are `--` (the canonical rendering) and `Z0` (the
 * moves2/FEN pass token). `null`, `pass` and every other spelling are rejected
 * by `parseSan`.
 */
export const NULL_MOVE_SANS: readonly string[] = [NULL_MOVE_SAN, "Z0"];
const NULL_MOVE_SAN_SET: ReadonlySet<string> = new Set(NULL_MOVE_SANS);

/** True when `san` is one of the two accepted null-move tokens. */
export function isNullMoveSan(san: string): boolean {
  return NULL_MOVE_SAN_SET.has(san);
}

const SAN_ROLES: Record<string, Role> = { K: Role.King, Q: Role.Queen, R: Role.Rook, B: Role.Bishop, N: Role.Knight };
const sanCharToRole = (ch: string): Role | undefined => SAN_ROLES[ch];
const promoCharToRole = (ch: string): Role | undefined => SAN_ROLES[ch.toUpperCase()];

function normalizeCastlingSan(s: string): string {
  // tolerant 0-0 -> O-O
  return s.replace(/0-0-0/g, "O-O-O").replace(/0-0/g, "O-O");
}

// Exact negative check-suffix proof for ordinary moves. The moving
// piece is tested separately from unchanged attackers against post-move
// occupancy. No Board clone, hash delta or clock/castling allocation.
// EP, castling, promotion and noncanonical endpoints retain reference.
function ordinaryMoveCannotCheck(pos: Position, move: Move, piece: {color: Color; role: Role}): boolean {
  if (piece.color !== pos.turn || move.isEnPassant || move.isPromotion ||
      move.promotion != null || move.from === move.to ||
      !Number.isInteger(move.from) || !Number.isInteger(move.to) ||
      move.from < 0 || move.from > 63 || move.to < 0 || move.to > 63 ||
      (piece.role === Role.Pawn && pos.epSquare === move.to && squareFile(move.from)!==squareFile(move.to))) return false;
  const b=pos.board, own=pos.turn===Color.White?b.white:b.black,
    enemy=pos.turn===Color.White?b.black:b.white;
  const f=move.from,t=move.to,fl=f<32?1<<f:0,fh=f>=32?1<<(f-32):0,
    tl=t<32?1<<t:0,th=t>=32?1<<(t-32):0;
  if ((own.lo&tl)|(own.hi&th)|(enemy.lo&fl)|(enemy.hi&fh))return false;
  if ((enemy.lo&b.king.lo&tl)|(enemy.hi&b.king.hi&th)) return false;
  const kl=enemy.lo&b.king.lo,kh=enemy.hi&b.king.hi;
  if ((kl&&kh)||((kl|kh)&((kl|kh)-1))||!(kl|kh))return false;
  const ks=kl?31-Math.clz32(kl&-kl):63-Math.clz32(kh&-kh);
  // If occupancy and the color masks disagree, the legacy permissive
  // functional transition is authoritative.
  if (((own.lo|enemy.lo)>>>0)!==(b.occupied.lo>>>0)||
      ((own.hi|enemy.hi)>>>0)!==(b.occupied.hi>>>0))return false;
  const ol=own.lo&~fl&~tl,oh=own.hi&~fh&~th,
    occ={lo:(b.occupied.lo&~fl)|tl,hi:(b.occupied.hi&~fh)|th};
  const pa=attacks.pawnAttacks((1-pos.turn) as Color,ks),na=attacks.knightAttacks(ks),ka=attacks.kingAttacks(ks);
  let pl=ol&b.pawn.lo,ph=oh&b.pawn.hi,nl=ol&b.knight.lo,nh=oh&b.knight.hi,
    bl=ol&(b.bishop.lo|b.queen.lo),bh=oh&(b.bishop.hi|b.queen.hi),
    rl=ol&(b.rook.lo|b.queen.lo),rh=oh&(b.rook.hi|b.queen.hi),
    al=ol&b.king.lo,ah=oh&b.king.hi;
  switch(piece.role){
    case Role.Pawn:pl|=tl;ph|=th;break;
    case Role.Knight:nl|=tl;nh|=th;break;
    case Role.Bishop:bl|=tl;bh|=th;break;
    case Role.Rook:rl|=tl;rh|=th;break;
    case Role.Queen:bl|=tl;bh|=th;rl|=tl;rh|=th;break;
    case Role.King:al|=tl;ah|=th;break;
  }
  if ((pl&pa.lo)|(ph&pa.hi)|(nl&na.lo)|(nh&na.hi)|(al&ka.lo)|(ah&ka.hi))return false;
  const br=attacks.emptyBishopRays[ks],rr=attacks.emptyRookRays[ks];
  if ((bl&br.lo)|(bh&br.hi)){const x=attacks.bishopAttacks(ks,occ);if((bl&x.lo)|(bh&x.hi))return false;}
  if ((rl&rr.lo)|(rh&rr.hi)){const x=attacks.rookAttacks(ks,occ);if((rl&x.lo)|(rh&x.hi))return false;}
  return true;
}

// ---------- makeSan ----------
export function makeSan(move: Move, pos: Position): string {
  // A pass renders as exactly `--` and returns here: it is never suffixed with
  // `+` or `#` (a pass can neither give nor answer check), and it has no
  // origin square for the castling/disambiguation paths below.
  if (isNullMove(move)) return NULL_MOVE_SAN;
  // Castling — detected via the shared detectCastling path (design D2) so a
  // canonical castling move given in the representation's encoding renders
  // O-O/O-O-O, never "Kg1"/"Kxh1" (measured defect: makeSan({4,6}, kiwipete)
  // returned "Kg1"). The isCastling flag is kept as a fallback for moves
  // produced by genLegalMoves under either representation. The role/rights
  // pre-check keeps the hot SAN path free of detectCastling calls.
  let castling: import("./chess.js").CastlingPlan | null = null;
  const movingPiece = board.pieceAt(pos.board, move.from);
  if (movingPiece && movingPiece.role === Role.King && (pos.castling.white.size > 0 || pos.castling.black.size > 0)) {
    castling = chess.detectCastling(pos, move.from, move.to);
  }
  if (castling || move.isCastling) {
    const isKingSide = castling ? castling.side === "king" : move.to === 6 || move.to === 62;
    let base = isKingSide ? "O-O" : "O-O-O";
    // add check suffix
    const next = chess.makeMove(pos, move);
    if (chess.isCheck(next)) {
      if (chess.isCheckmate(next)) base += "#";
      else base += "+";
    }
    return base;
  }

  const piece = movingPiece;
  if (!piece) return "";

  const toName = squareName(move.to);
  const isCapture = (() => {
    const target = board.pieceAt(pos.board, move.to);
    if (target && target.color !== pos.turn) return true;
    if (move.isEnPassant) return true;
    // en-passant capture onto the empty ep square (baseline output parity):
    // a pawn moving DIAGONALLY onto the ep square is a capture even when the
    // caller did not set the isEnPassant flag (external move objects). A
    // straight push to the ep square remains a quiet move.
    if (
      piece.role === Role.Pawn &&
      pos.epSquare !== null &&
      move.to === pos.epSquare &&
      squareFile(move.from) !== squareFile(move.to)
    ) {
      return true;
    }
    return false;
  })();

  const destRank = squareRank(move.to);
  const isPromotion = !!move.isPromotion || (piece.role === Role.Pawn && (destRank === 7 || destRank === 0));

  // Piece letter
  let san = "";
  if (piece.role !== Role.Pawn) {
    san += roleToSanChar(piece.role);
  } else if (isCapture) {
    // pawn capture needs file of from
    san += String.fromCharCode(97 + squareFile(move.from));
  }

  // Disambiguation for non-pawn (and pawn capture already handled)
  if (piece.role !== Role.Pawn) {
    // Legal alternatives determine the shortest SAN disambiguation.
    // Track only the facts needed for formatting; no candidate array.
    const own = pos.turn === Color.White ? pos.board.white : pos.board.black;
    let attackers: SquareSet;
    switch (piece.role) {
      case Role.Knight: attackers = sq.and(attacks.knightAttacks(move.to), sq.and(own, pos.board.knight)); break;
      case Role.Bishop: attackers = sq.and(attacks.bishopAttacks(move.to, pos.board.occupied), sq.and(own, pos.board.bishop)); break;
      case Role.Rook: attackers = sq.and(attacks.rookAttacks(move.to, pos.board.occupied), sq.and(own, pos.board.rook)); break;
      case Role.Queen: attackers = sq.and(attacks.queenAttacks(move.to, pos.board.occupied), sq.and(own, pos.board.queen)); break;
      case Role.King: attackers = sq.and(attacks.kingAttacks(move.to), sq.and(own, pos.board.king)); break;
      default: attackers = sq.EMPTY; break;
    }
    const otherAttackers = sq.minus(attackers, sq.singleton(move.from));
    if (!sq.isEmpty(otherAttackers)) {
      const ctx = chess.analyzeCheckContext(pos);
      const movingFile = squareFile(move.from), movingRank = squareRank(move.from);
      let ambiguous = false, sameFile = false, sameRank = false;
      for (const sqIdx of sq.iter(otherAttackers)) {
        const cand = board.pieceAt(pos.board, sqIdx);
        if (!cand || !sq.has(chess.destsFast(pos, sqIdx, cand, ctx), move.to)) continue;
        ambiguous = true;
        sameFile ||= squareFile(sqIdx) === movingFile;
        sameRank ||= squareRank(sqIdx) === movingRank;
        if (sameFile && sameRank) break;
      }
      if (ambiguous) {
        if (!sameFile || sameRank) san += String.fromCharCode(97 + movingFile);
        if (sameFile) san += String.fromCharCode(49 + movingRank);
      }
    }
  }

  // Capture
  if (isCapture) {
    // For pawn, we already added file, need 'x'
    // For pieces, disambiguation already in san, now add 'x'
    san += "x";
  }

  // Destination
  // For pawn capture we already have file preceding 'x', need dest; for non-pawn we need dest after optional disamb and 'x'
  // Our san currently for pawn capture is like "e" + "x" => "ex", then dest
  // For non-pawn, san is piece char + disamb + 'x' if capture, then dest
  // So append dest
  // But for non-pawn capture case, we already have piece+disamb, now need to ensure we haven't duplicated file for pawn
  // For pawn non-capture, san is "" currently, just dest
  // For pawn capture, san is "ex" already, need dest
  // For pieces, san currently is piece+disamb (+x if capture) => need dest
  // However for pieces, if we added disamb file/rank, san already has it, so just add dest
  // Implementation above for pieces: san = piece char + disamb (file or rank or both) . For pawn capture, san = file + 'x' ? Wait we added file for pawn at start, then for disamb we skip for pawn, then capture adds 'x'. So for pawn capture "exd5": piece pawn => san initially "e" (file), then disamb skipped, then isCapture adds "x" => "ex", then dest "d5" => "exd5" correct.
  // For pawn non-capture "e4": san "" initially, no disamb, no capture, just dest "e4"
  // For piece "Nbd2": piece N, candidates determine file unique => san = "N" + "b" => "Nb", no capture, then dest "d2" => "Nbd2"
  // For "Qh4e1": piece Q, disamb "h4", san="Qh4", dest "e1" => "Qh4e1"
  san += toName;

  // Promotion
  if (isPromotion) {
    const promo = move.promotion ?? Role.Queen;
    san += "=" + roleToSanChar(promo);
  }

  // Check / mate suffix
  if (!isPromotion && ordinaryMoveCannotCheck(pos, move, piece)) return san;
  const next = chess.makeMove(pos, move);
  if (chess.isCheck(next)) {
    if (chess.isCheckmate(next)) san += "#";
    else san += "+";
  }

  return san;
}

// ---------- parseSan ----------
export function parseSan(san: string, pos: Position): Result<Move, SanError> {
  return parseSanDetailed(san, pos).result;
}

/**
 * `parseSan` with the matching moves retained.
 *
 * A multi-match parse ends in `san/ambiguous` and `parseSan` throws the matches
 * away, so a caller can report *that* the input was ambiguous but never *what*
 * it could have meant. `candidates` carries that list so a UI can name the
 * disambiguated spellings instead of guessing (BlindBase ADR-042, report #11).
 *
 * `result` is exactly what `parseSan` returns for the same input; this exists so
 * the two cannot drift, not as a second parse path.
 */
export function parseSanDetailed(
  san: string,
  pos: Position,
): { result: Result<Move, SanError>; candidates: Move[] | null } {
  const traced = parseSanTraced(san, pos);
  const candidates = traced.candidates;
  if (candidates === null) {
    // Rejected before any move could match — nothing to disambiguate.
    return { result: traced.result, candidates: null };
  }
  if (candidates.length === 0) {
    return { result: Err({ code: "san/noLegalMove" }), candidates };
  }
  if (candidates.length > 1) {
    return { result: Err({ code: "san/ambiguous" }), candidates };
  }
  return { result: Ok(candidates[0]), candidates };
}

/**
 * Every legal move `san` could denote, or the error when it names none.
 *
 * The counterpart to `parseSan` for callers that must react to ambiguity rather
 * than accept it: `length === 1` means resolved, `length > 1` means the caller
 * should ask which of these it meant.
 */
export function parseSanCandidates(san: string, pos: Position): Result<Move[], SanError> {
  const { result, candidates } = parseSanDetailed(san, pos);
  if (candidates === null || candidates.length === 0) {
    return result.ok ? Ok([result.value]) : Err(result.error);
  }
  return Ok(candidates);
}

/**
 * The parse body, keeping the collected candidates.
 *
 * Every early refusal before candidate collection returns `candidates: null`,
 * which is what distinguishes "this string is not a SAN at all" from "this SAN
 * is ambiguous" — a distinction `parseSan`'s single error channel previously
 * lost.
 */
function parseSanTraced(
  san: string,
  pos: Position,
): { result: Result<Move, SanError>; candidates: Move[] | null } {
  // A refusal raised before any move could match: nothing to disambiguate, which
  // is what separates "not a SAN at all" from "an ambiguous SAN".
  const fail = (code: string) => ({ result: Err<Move, SanError>({ code }), candidates: null });
  const orig = san;
  let s = normalizeCastlingSan(san.trim());
  // Null move (pass) — exactly `--` or `Z0`, matched BEFORE any check-suffix
  // handling so a suffixed spelling (`--+`) is not silently accepted. A pass is
  // legal iff the side to move is not in check; the test is computed fresh from
  // the attack tables, never from the cached `checkers` bitboard.
  if (isNullMoveSan(s)) {
    if (!chess.isNullMoveLegal(pos)) return fail("san/illegal");
    return { result: Ok(nullMove()), candidates: [nullMove()] };
  }
  // Handle check suffix for later, but keep for validation
  let checkSuffix = "";
  if (s.endsWith("+") || s.endsWith("#")) {
    checkSuffix = s.slice(-1);
    s = s.slice(0, -1);
  }

  // Castling
  if (s === "O-O" || s === "O-O-O") {
    const isKingSide = s === "O-O";
    const kingSq = board.kingSquare(pos.board, pos.turn);
    if (kingSq === undefined) return fail("san/noKing");
    // Find if castling is legal via dests. The generated dest is the
    // representation's castling square: normalized landing (6/2/62/58) or the
    // right's rook square (baseline/960 form). Both are accepted.
    const d = chess.dests(pos, kingSq);
    const normDest = pos.turn === Color.White ? (isKingSide ? 6 : 2) : (isKingSide ? 62 : 58);
    let dest: number | undefined;
    if (sq.has(d, normDest)) {
      dest = normDest;
    } else {
      const rights = pos.turn === Color.White ? pos.castling.white : pos.castling.black;
      for (const rs of rights) {
        const rookIsKingSide = squareFile(rs) > squareFile(kingSq);
        if (rookIsKingSide === isKingSide && sq.has(d, rs)) { dest = rs; break; }
      }
    }
    if (dest === undefined) return fail("san/illegal");
    const move: Move = { from: kingSq, to: dest, isCastling: true, isEnPassant: false, isPromotion: false, promotion: null };
    // Optionally validate check suffix matches actual
    // We ignore mismatch for parsing tolerance, but we could validate
    // If checkSuffix present, we could verify after play, but not required to error
    return { result: Ok(move), candidates: [move] };
  }

  // Promotion handling
  let promotion: Role | undefined = undefined;
  const eqIdx = s.indexOf("=");
  if (eqIdx !== -1) {
    const promoChar = s[eqIdx + 1];
    if (!promoChar) return fail("san/invalidPromotion");
    const role = promoCharToRole(promoChar);
    if (role === undefined) return fail("san/invalidPromotion");
    promotion = role;
    s = s.slice(0, eqIdx);
  }

  // Destination
  if (s.length < 2) return fail("san/invalidSan");
  const toStr = s.slice(-2);
  const to = parseSquare(toStr);
  if (to === undefined) return fail("san/invalidSquare");
  let rest = s.slice(0, -2);

  // Capture
  let isCapture = false;
  if (rest.endsWith("x")) {
    isCapture = true;
    rest = rest.slice(0, -1);
  }

  // Piece
  let pieceRole: Role | null = null; // null means pawn
  if (rest.length > 0 && "KQRBN".includes(rest[0])) {
    const ch = rest[0];
    pieceRole = sanCharToRole(ch)!;
    rest = rest.slice(1);
  } else {
    pieceRole = Role.Pawn;
  }

  // Disambiguation remaining
  let disambFile: string | null = null;
  let disambRank: string | null = null;
  if (rest.length === 1) {
    const ch = rest[0];
    if (ch >= "a" && ch <= "h") disambFile = ch;
    else if (ch >= "1" && ch <= "8") disambRank = ch;
    else return fail("san/invalidSan");
  } else if (rest.length === 2) {
    if (rest[0] >= "a" && rest[0] <= "h" && rest[1] >= "1" && rest[1] <= "8") {
      disambFile = rest[0];
      disambRank = rest[1];
    } else return fail("san/invalidSan");
  } else if (rest.length > 2) {
    return fail("san/invalidSan");
  }

  // For pawn, pieceRole is pawn, but rest may be file for capture (like "e" in exd5)
  // Our disamb handling already captured that: for "exd5", rest after removing piece (none) and capture, rest = "e" => disambFile = 'e' . Good.
  // For pawn push "e4", rest = "" => no disamb.

  // Targeted reverse attacker lookup
  const us = pos.turn;
  const own = us === Color.White ? pos.board.white : pos.board.black;
  const candidateFroms: number[] = [];

  if (pieceRole === Role.Pawn) {
    // 1. Pawn pushes
    const pushFrom = us === Color.White ? to - 8 : to + 8;
    if (pushFrom >= 0 && pushFrom < 64 && !board.pieceAt(pos.board, to)) {
      const p = board.pieceAt(pos.board, pushFrom);
      if (p && p.color === us && p.role === Role.Pawn) candidateFroms.push(pushFrom);
    }
    if (us === Color.White && squareRank(to) === 3) {
      const dblFrom = to - 16;
      if (!board.pieceAt(pos.board, to) && !board.pieceAt(pos.board, to - 8)) {
        const p = board.pieceAt(pos.board, dblFrom);
        if (p && p.color === us && p.role === Role.Pawn) candidateFroms.push(dblFrom);
      }
    } else if (us === Color.Black && squareRank(to) === 4) {
      const dblFrom = to + 16;
      if (!board.pieceAt(pos.board, to) && !board.pieceAt(pos.board, to + 8)) {
        const p = board.pieceAt(pos.board, dblFrom);
        if (p && p.color === us && p.role === Role.Pawn) candidateFroms.push(dblFrom);
      }
    }
    // 2. Pawn diagonal attacks (normal captures or en-passant)
    const pAtt = attacks.pawnAttacks(us === Color.White ? Color.Black : Color.White, to);
    const pawnCaps = sq.and(pAtt, sq.and(own, pos.board.pawn));
    for (const sqIdx of sq.iter(pawnCaps)) {
      candidateFroms.push(sqIdx);
    }
  } else {
    let attackers: SquareSet;
    switch (pieceRole) {
      case Role.Knight: attackers = sq.and(attacks.knightAttacks(to), sq.and(own, pos.board.knight)); break;
      case Role.Bishop: attackers = sq.and(attacks.bishopAttacks(to, pos.board.occupied), sq.and(own, pos.board.bishop)); break;
      case Role.Rook: attackers = sq.and(attacks.rookAttacks(to, pos.board.occupied), sq.and(own, pos.board.rook)); break;
      case Role.Queen: attackers = sq.and(attacks.queenAttacks(to, pos.board.occupied), sq.and(own, pos.board.queen)); break;
      case Role.King: attackers = sq.and(attacks.kingAttacks(to), sq.and(own, pos.board.king)); break;
      default: attackers = sq.EMPTY; break;
    }
    for (const sqIdx of sq.iter(attackers)) {
      candidateFroms.push(sqIdx);
    }
  }

  // Disambiguation filtering
  let filteredFroms = candidateFroms;
  if (disambFile !== null) {
    const reqFile = disambFile.charCodeAt(0) - 97;
    filteredFroms = filteredFroms.filter(f => squareFile(f) === reqFile);
  }
  if (disambRank !== null) {
    const reqRank = disambRank.charCodeAt(0) - 49;
    filteredFroms = filteredFroms.filter(f => squareRank(f) === reqRank);
  }
  if (filteredFroms.length === 0) return fail("san/noLegalMove");

  // Legality filtering with single shared check context
  const ctx = chess.analyzeCheckContext(pos);
  const candidates: Move[] = [];
  const destRank = squareRank(to);

  for (const from of filteredFroms) {
    const fromPiece = board.pieceAt(pos.board, from);
    if (!fromPiece) continue;
    const isPromo = fromPiece.role === Role.Pawn && (destRank === 0 || destRank === 7);
    if (isPromo && promotion === undefined) continue;
    if (!isPromo && promotion !== undefined) continue;

    const d = chess.destsFast(pos, from, fromPiece, ctx);
    if (!sq.has(d, to)) continue;

    let isEnPassant = false;
    if (fromPiece.role === Role.Pawn && pos.epSquare !== null && to === pos.epSquare) {
      const fileDiff = Math.abs(squareFile(to) - squareFile(from));
      const dir = fromPiece.color === Color.White ? 1 : -1;
      if (fileDiff === 1 && destRank - squareRank(from) === dir) isEnPassant = true;
    }

    candidates.push({
      from,
      to,
      promotion: isPromo ? (promotion ?? Role.Queen) : null,
      isPromotion: isPromo,
      isEnPassant,
      isCastling: false,
    });
  }

  if (candidates.length === 0) return { result: Err({ code: "san/noLegalMove" }), candidates };
  if (candidates.length > 1) return { result: Err({ code: "san/ambiguous" }), candidates };
  return { result: Ok(candidates[0]), candidates };
}

// ---------- UCI ----------
export function parseUci(uci: string): Result<Move, UciError> {
  const s = uci.trim();
  // The null move is the `0000` token (its own 4-char spelling, not a square
  // pair). Parsing is position-free; the legality of a pass is judged by the
  // validating entry points (isLegal / parseSan / makeMove).
  if (s === NULL_MOVE_UCI) return Ok(nullMove());
  if (s.length < 4 || s.length > 5) return Err({ code: "uci/invalidUci" });
  const ff=s.charCodeAt(0)-97,fr=s.charCodeAt(1)-49,tf=s.charCodeAt(2)-97,tr=s.charCodeAt(3)-49;
  if ((ff|fr|tf|tr)<0 || ff>7 || fr>7 || tf>7 || tr>7) return Err({code:"uci/invalidSquare"});
  const from=(fr<<3)|ff,to=(tr<<3)|tf;
  let promotion: Role | null = null;
  let isPromotion = false;
  if (s.length === 5) {
    const promoChar = s[4];
    const role = promoCharToRole(promoChar);
    if (!role) return Err({ code: "uci/invalidPromotion" });
    promotion = role;
    isPromotion = true;
  }
  // Determine if this is castling via king move? For UCI, castling is e1g1 or e1h1 etc. We need to detect if this is king move and castling rights? But we don't have Position here to validate. parseUci as per spec is pure without position: it just parses squares and promotion. However spec says parseUci handles e1g1 and e1h1 both as castling in 960. But without position, we can't know. So we just return Move with from,to,promotion and set isCastling false initially; caller can interpret via position's dests/isLegal.
  // But we can set isCastling heuristically: if from is king start and to is G1/C1 or rook square? We don't have board. We'll just return move and let chess.isLegal handle normalization.
  // For now, set isCastling false, and let makeMove handle 960 normalization
  const move: Move = { from, to, promotion, isPromotion, isEnPassant: false, isCastling: false };
  // Also need to detect promotion case where to square is back rank and promotion missing? That's SAN concern, not UCI: UCI must have promotion char if pawn to back rank, but we can allow without and still return move with null promotion? Spec says e7e8q and e7e8Q both promotion queen. We'll handle.
  return Ok(move);
}

export function makeUci(move: Move): string {
  // A pass renders as `0000` (the 16-bit sentinel's 4-char spelling) and
  // returns here — it has no origin/destination square.
  if (isNullMove(move)) return NULL_MOVE_UCI;
  const from = squareName(move.from);
  const to = squareName(move.to);
  let promo = "";
  if (move.promotion !== null && move.promotion !== undefined) {
    switch (move.promotion) {
      case Role.Queen: promo = "q"; break;
      case Role.Rook: promo = "r"; break;
      case Role.Bishop: promo = "b"; break;
      case Role.Knight: promo = "n"; break;
      default: promo = "";
    }
  } else if (move.isPromotion && move.promotion) {
    // same
  }
  return from + to + promo;
}
