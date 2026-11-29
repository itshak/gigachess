import { compactPerft } from "./perftCompact.js";
import { tryCompactReplay, COMPACT_TRUSTED_MIN_PLIES, COMPACT_CHECKED_MIN_PLIES } from "./compactReplay.js";
// src/board.ts — stateful high-performance Board class and bitboard operations
// Mirrors gigachess::Board in Rust (ADR-001, ADR-003).

import type { SquareSet, MutableSquareSet } from "./squareSet.js";
import * as sq from "./squareSet.js";
import { Color, Role } from "./types.js";
import type { Position, Setup, Move, CastlingRights } from "./types.js";
import { opposite } from "./util.js";
import { kingAttackers, attackersTo } from "./attacks.js";
import {
  zobristTablesLoaded,
  calculateZobrist,
  zobristAfterMove,
  zobristHex,
  pieceKeyIdx,
  castlingKeyIdx,
  epIsHashable,
  keyLo,
  keyHi,
  castleKeyLo,
  castleKeyHi,
  IDX_EP,
  IDX_SIDE,
} from "./zobrist.js";
import type { ZobristKey } from "./zobrist.js";
import {
  CASTLE_WK,
  CASTLE_WQ,
  CASTLE_BK,
  CASTLE_BQ,
  CASTLE_CLEAR_STD,
  CASTLING_RIGHTS_TABLE,
  fixedRookRights,
  getCastlingMask,
  detectCastling,
} from "./castling.js";
import type { CastlingPlan } from "./castling.js";
import {
  packOf,
  unpackToMove,
  promoCodeToRole,
  isNull,
} from "./packedMove.js";
import { parseFen, makeFen } from "./fen.js";
import { parseSan, parseSanCandidates, makeSan, parseUci, makeUci } from "./san.js";
import { legalMovesInto, forEachLegalMove, countLegalMoves, analyzeCheckContext, isLegal, isLegalKnownRole, isNullMoveLegal, INITIAL_FEN } from "./chess.js";
import type { CheckContext } from "./chess.js";

const MOVES2_NATIVE_LE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

const PERFT_ADJACENT_FILES = Int32Array.from({length: 64}, (_, square) =>
  ((square & 7) !== 0 ? 1 << ((square - 1) & 31) : 0) |
  ((square & 7) !== 7 ? 1 << ((square + 1) & 31) : 0));

export type BoardLike = {
  readonly white: SquareSet;
  readonly black: SquareSet;
  readonly pawn: SquareSet;
  readonly knight: SquareSet;
  readonly bishop: SquareSet;
  readonly rook: SquareSet;
  readonly queen: SquareSet;
  readonly king: SquareSet;
  readonly occupied: SquareSet;
  readonly promoted: SquareSet;
  readonly kingSq?: readonly [number, number];
};

export type Undo = {
  readonly move: number;
  readonly movingRole: Role;
  readonly capturedRole: Role | -1;
  readonly capturedSq: number;
  readonly castlingPlan: CastlingPlan | null;
  readonly isEnPassant: boolean;
  readonly promoRole: Role | null;
  readonly epSquare: number | null;
  readonly castling: CastlingRights;
  readonly castlingMask?: number;
  readonly halfmoves: number;
  readonly fullmoves: number;
  readonly kingSq: readonly [number, number];
  readonly checkers: SquareSet;
  readonly zobristLo: number;
  readonly zobristHi: number;
};

/**
 * Snapshot for a null move (pass). A pass moves no piece, so it records only
 * the state its transition touches — ep, the clocks, turn and the caches —
 * and carries `isNull: true` as the discriminant `unmakeMove` dispatches on.
 * Mirrors gigachess-rs `make_null_move` (board.rs).
 */
export type NullUndo = {
  readonly isNull: true;
  readonly epSquare: number | null;
  readonly castling: CastlingRights;
  readonly castlingMask?: number;
  readonly halfmoves: number;
  readonly fullmoves: number;
  readonly kingSq: readonly [number, number];
  readonly checkers: SquareSet;
  readonly zobristLo: number;
  readonly zobristHi: number;
};

type PerftUndo = {
  word: number;
  movingRole: Role;
  capturedRole: Role | -1;
  capturedSq: number;
  promoRole: Role | null;
  castlingPlan: CastlingPlan | null;
  castling: CastlingRights;
  castlingMask?: number;
  epSquare: number | null;
  checkers: SquareSet;
};

// Internal synchronous move generation has no user callbacks. Scratch does
// not escape: each public result is an independently owned typed array.
const ownedMoveScratch = new Uint16Array(256);
let ownedMoveScratchBusy = false;
// Cache only the canonical initial position, not arbitrary user FENs.
// Each instance receives independent mutable bitboards and king coordinates.
let initialTemplate: Board | undefined;
let buildingInitialTemplate = false;
export class Board implements BoardLike {
  white: MutableSquareSet;
  black: MutableSquareSet;
  pawn: MutableSquareSet;
  knight: MutableSquareSet;
  bishop: MutableSquareSet;
  rook: MutableSquareSet;
  queen: MutableSquareSet;
  king: MutableSquareSet;
  occupied: MutableSquareSet;
  promoted: MutableSquareSet;
  kingSq: [number, number];

  turn: Color;
  castling: CastlingRights;
  castlingMask?: number;
  epSquare: number | null;
  halfmoves: number;
  fullmoves: number;
  checkers: SquareSet;
  isChess960: boolean;

  _zobristLo: number;
  _zobristHi: number;

  constructor(input?: string | Position | Board | BoardLike) {
    // Prepare the single canonical template on first ordinary Board use,
    // even for an arbitrary input FEN. In addition to cheap start-position
    // creation, keeping this reusable instance stabilizes V8's weak
    // optimized-code dependencies across full collections.
    // Avoid eager module evaluation (the board/FEN modules are cyclic).
    if (new.target === Board && initialTemplate === undefined && !buildingInitialTemplate) {
      buildingInitialTemplate = true;
      try { initialTemplate = new Board(INITIAL_FEN); }
      finally { buildingInitialTemplate = false; }
    }
    // String construction owns the newly parsed board. Unlike loadFen on an
    // existing Board, there are no prior public bitboard references to retain.
    // Subclass initialization keeps the original virtual loadFen behavior.
    if (new.target === Board && (input === undefined || typeof input === "string")) {
      const fen = input ?? INITIAL_FEN;
      const template = fen === INITIAL_FEN ? initialTemplate : undefined;
      let pos: Position, b: BoardLike;
      if (template) {
        pos = template;
        b = cloneAsWritable(template);
      } else {
        const parsed = parseFen(fen);
        if (!parsed.ok) throw new Error(`Invalid FEN: ${fen}`);
        pos = parsed.value;
        b = pos.board;
      }
      this.white = b.white as MutableSquareSet;
      this.black = b.black as MutableSquareSet;
      this.pawn = b.pawn as MutableSquareSet;
      this.knight = b.knight as MutableSquareSet;
      this.bishop = b.bishop as MutableSquareSet;
      this.rook = b.rook as MutableSquareSet;
      this.queen = b.queen as MutableSquareSet;
      this.king = b.king as MutableSquareSet;
      this.occupied = b.occupied as MutableSquareSet;
      this.promoted = b.promoted as MutableSquareSet;
      this.kingSq = b.kingSq as [number,number];
      this.turn = pos.turn;
      this.castling = pos.castling;
      this.castlingMask = pos.castlingMask;
      this.epSquare = pos.epSquare;
      this.halfmoves = pos.halfmoves ?? pos.halfmove ?? 0;
      this.fullmoves = pos.fullmoves ?? pos.fullmove ?? 1;
      this.checkers = template ? { lo: template.checkers.lo, hi: template.checkers.hi } : pos.checkers!;
      this.isChess960 = !!pos.isChess960;
      this._zobristLo = pos.zobristLo ?? 0;
      this._zobristHi = pos.zobristHi ?? 0;
      if (this._zobristLo === 0 && this._zobristHi === 0 && zobristTablesLoaded()) this.refreshZobrist();
      return;
    }
    this.white = { lo: 0, hi: 0 };
    this.black = { lo: 0, hi: 0 };
    this.pawn = { lo: 0, hi: 0 };
    this.knight = { lo: 0, hi: 0 };
    this.bishop = { lo: 0, hi: 0 };
    this.rook = { lo: 0, hi: 0 };
    this.queen = { lo: 0, hi: 0 };
    this.king = { lo: 0, hi: 0 };
    this.occupied = { lo: 0, hi: 0 };
    this.promoted = { lo: 0, hi: 0 };
    this.kingSq = [-1, -1];
    this.turn = Color.White;
    this.castling = {
      white: new Set(),
      black: new Set(),
      whiteKing: false,
      whiteQueen: false,
      blackKing: false,
      blackQueen: false,
    };
    this.castlingMask = 0;
    this.epSquare = null;
    this.halfmoves = 0;
    this.fullmoves = 1;
    this.checkers = { lo: 0, hi: 0 };
    this._zobristLo = 0;
    this._zobristHi = 0;
    this.isChess960 = false;

    if (input === undefined) {
      this.loadFen(INITIAL_FEN);
    } else if (typeof input === "string") {
      this.loadFen(input);
    } else {
      this.copyFrom(input);
    }
  }

  static startpos(): Board {
    return new Board();
  }

  static empty(): Board {
    const b = new Board();
    b.clear();
    return b;
  }

  static fromFen(fen: string, opts?: { chess960?: boolean; strict?: boolean }): Board {
    if (!opts) return new Board(fen);
    const parsed = parseFen(fen, opts);
    if (!parsed.ok) throw new Error(`Invalid FEN: ${fen}`);
    return new Board(parsed.value);
  }

  static fromMoves2(buffer: Uint16Array | Uint8Array, startFen: string = INITIAL_FEN, isChess960: boolean = false): Board {
    const b = Board.fromFen(startFen, isChess960 ? { chess960: true } : undefined);
    // moves2 is little-endian; a Uint8Array slice may have an odd byte offset.
    // Retain zero-copy for aligned words and decode only unaligned input.
    const moves = Board.moveWords(buffer);
    if (moves.length >= COMPACT_TRUSTED_MIN_PLIES && tryCompactReplay(b, moves, false)) return b;
    return Board._replayReference(b, moves, false);
  }

  /** Decode a moves2 byte stream, including unaligned Uint8Array views. */
  private static moveWords(buffer: Uint16Array | Uint8Array): Uint16Array {
    if (buffer instanceof Uint16Array) return buffer;
    if (buffer.byteLength & 1) throw new Error("moves2: truncated 16-bit word");
    const length = buffer.byteLength >>> 1;
    if (MOVES2_NATIVE_LE && (buffer.byteOffset & 1) === 0) {
      return new Uint16Array(buffer.buffer, buffer.byteOffset, length);
    }
    const words = new Uint16Array(length);
    for (let i = 0; i < length; i++) words[i] = buffer[i * 2] | (buffer[i * 2 + 1] << 8);
    return words;
  }

  /** Checked moves2 replay for untrusted files and network input. */
  static fromMoves2Checked(buffer: Uint16Array | Uint8Array, startFen: string = INITIAL_FEN, isChess960 = false): Board {
    const b = Board.fromFen(startFen, isChess960 ? { chess960: true } : undefined);
    const moves = Board.moveWords(buffer);
    if (moves.length >= COMPACT_CHECKED_MIN_PLIES && tryCompactReplay(b, moves, true)) return b;
    return Board._replayReference(b, moves, true);
  }

  /** Reference transition for unsupported or permissive positions. */
  private static _replayReference(b: Board, moves: Uint16Array, checked: boolean): Board {
    for (let i = 0; i < moves.length; i++) {
      if (checked && !b._isLegalReplayWord(moves[i])) {
        throw new Error(`moves2: illegal move at ply ${i + 1}`);
      }
      b._makeMoveCore(moves[i], true, false);
    }
    return b;
  }

  /** Reject noncanonical promotion bits before interpreting the move. */
  private _isLegalReplayWord(word: number): boolean {
    if (isNull(word)) return isNullMoveLegal(this);
    const from = word & 63, to = (word >>> 6) & 63;
    const promo = word >>> 12;
    if (promo > 4 || this.colorAt(from) !== this.turn) return false;
    const role = this.roleAt(from);
    if (role === undefined) return false;
    const needsPromotion = role === Role.Pawn && (to >>> 3) === (this.turn === Color.White ? 7 : 0);
    if (needsPromotion !== (promo !== 0)) return false;
    return isLegalKnownRole(this, from, to, role);
  }

  get board(): Board {
    return this;
  }

  get pos(): Position {
    return this;
  }

  toPosition(): Position {
    return {
      board: {
        white: { lo: this.white.lo >>> 0, hi: this.white.hi >>> 0 },
        black: { lo: this.black.lo >>> 0, hi: this.black.hi >>> 0 },
        pawn: { lo: this.pawn.lo >>> 0, hi: this.pawn.hi >>> 0 },
        knight: { lo: this.knight.lo >>> 0, hi: this.knight.hi >>> 0 },
        bishop: { lo: this.bishop.lo >>> 0, hi: this.bishop.hi >>> 0 },
        rook: { lo: this.rook.lo >>> 0, hi: this.rook.hi >>> 0 },
        queen: { lo: this.queen.lo >>> 0, hi: this.queen.hi >>> 0 },
        king: { lo: this.king.lo >>> 0, hi: this.king.hi >>> 0 },
        occupied: { lo: this.occupied.lo >>> 0, hi: this.occupied.hi >>> 0 },
        promoted: { lo: this.promoted.lo >>> 0, hi: this.promoted.hi >>> 0 },
        kingSq: [this.kingSq[0], this.kingSq[1]],
      },
      turn: this.turn,
      castling: this.castling,
      castlingMask: this.castlingMask,
      isChess960: this.isChess960,
      epSquare: this.epSquare,
      halfmoves: this.halfmoves,
      fullmoves: this.fullmoves,
      halfmove: this.halfmoves,
      fullmove: this.fullmoves,
      kingSq: [this.kingSq[0], this.kingSq[1]],
      checkers: { lo: this.checkers.lo >>> 0, hi: this.checkers.hi >>> 0 },
      zobristLo: this.zobristLo,
      zobristHi: this.zobristHi,
    };
  }

  get halfmove(): number {
    return this.halfmoves;
  }

  get fullmove(): number {
    return this.fullmoves;
  }

  get zobristLo(): number {
    if (this._zobristLo === 0 && this._zobristHi === 0 && zobristTablesLoaded()) {
      this.refreshZobrist();
    }
    return this._zobristLo;
  }

  get zobristHi(): number {
    if (this._zobristLo === 0 && this._zobristHi === 0 && zobristTablesLoaded()) {
      this.refreshZobrist();
    }
    return this._zobristHi;
  }

  zobrist(): ZobristKey {
    return { lo: this.zobristLo, hi: this.zobristHi };
  }

  zobristBigInt(): bigint {
    return (BigInt(this.zobristHi >>> 0) << 32n) | BigInt(this.zobristLo >>> 0);
  }

  zobristHex(): string {
    return zobristHex({ lo: this.zobristLo, hi: this.zobristHi });
  }

  inCheck(): boolean {
    return ((this.checkers.lo | this.checkers.hi) !== 0);
  }

  private refreshZobrist(): void {
    if (zobristTablesLoaded()) {
      const zk = calculateZobrist(this);
      this._zobristLo = zk.lo;
      this._zobristHi = zk.hi;
    }
  }

  clear(): this {
    this.white.lo = 0; this.white.hi = 0;
    this.black.lo = 0; this.black.hi = 0;
    this.pawn.lo = 0; this.pawn.hi = 0;
    this.knight.lo = 0; this.knight.hi = 0;
    this.bishop.lo = 0; this.bishop.hi = 0;
    this.rook.lo = 0; this.rook.hi = 0;
    this.queen.lo = 0; this.queen.hi = 0;
    this.king.lo = 0; this.king.hi = 0;
    this.occupied.lo = 0; this.occupied.hi = 0;
    this.promoted.lo = 0; this.promoted.hi = 0;
    this.kingSq[0] = -1;
    this.kingSq[1] = -1;
    this.turn = Color.White;
    this.castling = {
      white: new Set(),
      black: new Set(),
      whiteKing: false,
      whiteQueen: false,
      blackKing: false,
      blackQueen: false,
    };
    this.castlingMask = 0;
    this.epSquare = null;
    this.halfmoves = 0;
    this.fullmoves = 1;
    this.checkers = { lo: 0, hi: 0 };
    this._zobristLo = 0;
    this._zobristHi = 0;
    this.isChess960 = false;
    return this;
  }

  loadFen(fen: string): void {
    const res = parseFen(fen);
    if (!res.ok) throw new Error(`Invalid FEN: ${fen}`);
    this.copyFrom(res.value);
  }

  copyFrom(src: Position | Board | BoardLike): this {
    const b = "board" in src && (src as Position).board ? (src as Position).board : (src as BoardLike);
    this.white.lo = b.white.lo; this.white.hi = b.white.hi;
    this.black.lo = b.black.lo; this.black.hi = b.black.hi;
    this.pawn.lo = b.pawn.lo; this.pawn.hi = b.pawn.hi;
    this.knight.lo = b.knight.lo; this.knight.hi = b.knight.hi;
    this.bishop.lo = b.bishop.lo; this.bishop.hi = b.bishop.hi;
    this.rook.lo = b.rook.lo; this.rook.hi = b.rook.hi;
    this.queen.lo = b.queen.lo; this.queen.hi = b.queen.hi;
    this.king.lo = b.king.lo; this.king.hi = b.king.hi;
    this.occupied.lo = b.occupied.lo; this.occupied.hi = b.occupied.hi;
    this.promoted.lo = b.promoted.lo; this.promoted.hi = b.promoted.hi;

    const pos = src as Partial<Position>;
    this.turn = pos.turn ?? Color.White;
    const rights = pos.castling;
    this.castling = rights
      ? (!pos.isChess960 && pos.castlingMask !== undefined
        ? CASTLING_RIGHTS_TABLE[pos.castlingMask]
        : Object.freeze({
          ...rights,
          white: fixedRookRights(rights.white),
          black: fixedRookRights(rights.black),
        }))
      : CASTLING_RIGHTS_TABLE[0];
    this.castlingMask = pos.castlingMask;
    this.epSquare = pos.epSquare ?? null;
    this.halfmoves = pos.halfmoves ?? pos.halfmove ?? 0;
    this.fullmoves = pos.fullmoves ?? pos.fullmove ?? 1;
    this.isChess960 = !!pos.isChess960;
    if (b.kingSq) {
      this.kingSq[0] = b.kingSq[0];
      this.kingSq[1] = b.kingSq[1];
    } else if (pos.kingSq) {
      this.kingSq[0] = pos.kingSq[0];
      this.kingSq[1] = pos.kingSq[1];
    } else {
      this.kingSq[0] = kingSquare(this, Color.White) ?? -1;
      this.kingSq[1] = kingSquare(this, Color.Black) ?? -1;
    }
    if (pos.checkers) {
      this.checkers = { lo: pos.checkers.lo, hi: pos.checkers.hi };
    } else {
      this.checkers = kingAttackers(this, this.turn);
    }
    this._zobristLo = pos.zobristLo ?? 0;
    this._zobristHi = pos.zobristHi ?? 0;
    if (this._zobristLo === 0 && this._zobristHi === 0 && zobristTablesLoaded()) {
      this.refreshZobrist();
    }
    return this;
  }

  clone(): Board {
    const nb = Board.empty();
    nb.copyFrom(this);
    return nb;
  }

  roleAt(sqIdx: number): Role | undefined {
    const bit = sqIdx < 32 ? (1 << sqIdx) >>> 0 : (1 << (sqIdx - 32)) >>> 0;
    const occ = sqIdx < 32 ? this.occupied.lo : this.occupied.hi;
    if (((occ & bit) >>> 0) === 0) return undefined;
    const pawnW = sqIdx < 32 ? this.pawn.lo : this.pawn.hi;
    if (((pawnW & bit) >>> 0) !== 0) return Role.Pawn;
    const knightW = sqIdx < 32 ? this.knight.lo : this.knight.hi;
    if (((knightW & bit) >>> 0) !== 0) return Role.Knight;
    const bishopW = sqIdx < 32 ? this.bishop.lo : this.bishop.hi;
    if (((bishopW & bit) >>> 0) !== 0) return Role.Bishop;
    const rookW = sqIdx < 32 ? this.rook.lo : this.rook.hi;
    if (((rookW & bit) >>> 0) !== 0) return Role.Rook;
    const queenW = sqIdx < 32 ? this.queen.lo : this.queen.hi;
    if (((queenW & bit) >>> 0) !== 0) return Role.Queen;
    return Role.King;
  }

  colorAt(sqIdx: number): Color | undefined {
    const bit = sqIdx < 32 ? (1 << sqIdx) >>> 0 : (1 << (sqIdx - 32)) >>> 0;
    const occ = sqIdx < 32 ? this.occupied.lo : this.occupied.hi;
    if (((occ & bit) >>> 0) === 0) return undefined;
    const whiteW = sqIdx < 32 ? this.white.lo : this.white.hi;
    return ((whiteW & bit) >>> 0) !== 0 ? Color.White : Color.Black;
  }

  pieceAt(sqIdx: number): { color: Color; role: Role } | undefined {
    const role = this.roleAt(sqIdx);
    if (role === undefined) return undefined;
    const color = this.colorAt(sqIdx)!;
    return { color, role };
  }

  hasPiece(sqIdx: number): boolean {
    const bit = sqIdx < 32 ? (1 << sqIdx) >>> 0 : (1 << (sqIdx - 32)) >>> 0;
    const occ = sqIdx < 32 ? this.occupied.lo : this.occupied.hi;
    return ((occ & bit) >>> 0) !== 0;
  }

  kingSquare(color: Color): number | undefined {
    const k = this.kingSq[color];
    if (k >= 0) return k;
    const ks = color === Color.White ? sq.and(this.white, this.king) : sq.and(this.black, this.king);
    return sq.first(ks);
  }

  private _clearSquare(sqIdx: number): void {
    if (sqIdx < 32) {
      const inv = ~(1 << sqIdx);
      this.white.lo &= inv; this.black.lo &= inv; this.pawn.lo &= inv; this.knight.lo &= inv;
      this.bishop.lo &= inv; this.rook.lo &= inv; this.queen.lo &= inv; this.king.lo &= inv;
      this.occupied.lo &= inv; this.promoted.lo &= inv;
    } else {
      const inv = ~(1 << (sqIdx - 32));
      this.white.hi &= inv; this.black.hi &= inv; this.pawn.hi &= inv; this.knight.hi &= inv;
      this.bishop.hi &= inv; this.rook.hi &= inv; this.queen.hi &= inv; this.king.hi &= inv;
      this.occupied.hi &= inv; this.promoted.hi &= inv;
    }
  }

  private _putPiece(sqIdx: number, color: Color, role: Role): void {
    if (sqIdx < 32) {
      const bit = (1 << sqIdx) >>> 0;
      if (color === Color.White) this.white.lo |= bit;
      else this.black.lo |= bit;
      switch (role) {
        case Role.Pawn: this.pawn.lo |= bit; break;
        case Role.Knight: this.knight.lo |= bit; break;
        case Role.Bishop: this.bishop.lo |= bit; break;
        case Role.Rook: this.rook.lo |= bit; break;
        case Role.Queen: this.queen.lo |= bit; break;
        case Role.King: this.king.lo |= bit; break;
      }
      this.occupied.lo |= bit;
    } else {
      const bit = (1 << (sqIdx - 32)) >>> 0;
      if (color === Color.White) this.white.hi |= bit;
      else this.black.hi |= bit;
      switch (role) {
        case Role.Pawn: this.pawn.hi |= bit; break;
        case Role.Knight: this.knight.hi |= bit; break;
        case Role.Bishop: this.bishop.hi |= bit; break;
        case Role.Rook: this.rook.hi |= bit; break;
        case Role.Queen: this.queen.hi |= bit; break;
        case Role.King: this.king.hi |= bit; break;
      }
      this.occupied.hi |= bit;
    }
    if (role === Role.King) {
      this.kingSq[color] = sqIdx;
    }
  }

  /**
   * Plays a null move (pass): the position stays, the side to move flips.
   *
   * Castling rights are untouched, the en-passant square clears, the halfmove
   * clock advances and the move always completes a full move (the number
   * advances whoever passed). The Polyglot key and the cached `checkers` are
   * both maintained.
   *
   * Throws when the side to move is in check: a pass answers no check. The test
   * is computed from the bitboards (never from the cached `checkers`, which a
   * cache-free make may have left stale). Mirrors gigachess-rs
   * `Board::make_null_move`.
   */
  makeNullMove(): NullUndo {
    return this._makeNullMoveCore(true);
  }

  private _makeNullMoveCore(captureUndo: true): NullUndo;
  private _makeNullMoveCore(captureUndo: false): void;
  private _makeNullMoveCore(captureUndo: boolean): NullUndo | void {
    if (zobristTablesLoaded() && this._zobristLo === 0 && this._zobristHi === 0) {
      this.refreshZobrist();
    }
    const us = this.turn;
    const them = opposite(us);
    // Fresh in-check scan — the cache may describe an earlier position.
    const ksq = this.kingSq[us === Color.White ? 0 : 1];
    if (ksq >= 0 && !sq.isEmpty(attackersTo(this, ksq, them, this.occupied))) {
      throw new Error("illegal null move: the side to move is in check");
    }
    const undo: NullUndo | undefined = captureUndo ? {
      isNull: true,
      epSquare: this.epSquare,
      castling: this.castling,
      castlingMask: this.castlingMask,
      halfmoves: this.halfmoves,
      fullmoves: this.fullmoves,
      kingSq: [this.kingSq[0], this.kingSq[1]],
      checkers: this.checkers,
      zobristLo: this._zobristLo,
      zobristHi: this._zobristHi,
    } : undefined;
    // Hash out the old en-passant contribution (relevance uses the mover's
    // pawns, which a pass does not move) before clearing it.
    if (zobristTablesLoaded() && keyLo && keyHi) {
      if (this._zobristLo === 0 && this._zobristHi === 0) this.refreshZobrist();
      if (this.epSquare !== null && epIsHashable(this, this.epSquare, us)) {
        const kEp = IDX_EP + (this.epSquare & 7);
        this._zobristLo = (this._zobristLo ^ keyLo[kEp]) >>> 0;
        this._zobristHi = (this._zobristHi ^ keyHi[kEp]) >>> 0;
      }
      // a pass is a full move — the side key always flips
      this._zobristLo = (this._zobristLo ^ keyLo[IDX_SIDE]) >>> 0;
      this._zobristHi = (this._zobristHi ^ keyHi[IDX_SIDE]) >>> 0;
    }
    this.epSquare = null;
    this.halfmoves = this.halfmoves + 1;
    this.fullmoves = this.fullmoves + 1;
    this.turn = them;
    this.checkers = kingAttackers(this, them);
    return undo;
  }

  /**
   * Reverts the most recent null move, restoring the exact prior position.
   *
   * Each null must be unmade before an older one, with no ordinary moves
   * interleaved past the matching make — exactly like `unmakeMove`.
   */
  unmakeNullMove(undo: NullUndo): void {
    this.turn = opposite(this.turn);
    this.fullmoves = undo.fullmoves;
    this.epSquare = undo.epSquare;
    this.castling = undo.castling;
    this.castlingMask = undo.castlingMask;
    this.halfmoves = undo.halfmoves;
    this.kingSq[0] = undo.kingSq[0];
    this.kingSq[1] = undo.kingSq[1];
    this.checkers = undo.checkers;
    this._zobristLo = undo.zobristLo;
    this._zobristHi = undo.zobristHi;
  }

  /** Public move execution always maintains the Polyglot hash. */
  makeMove(moveWord: number | Move): Undo | NullUndo {
    return this._makeMoveCore(moveWord, true);
  }

  /** Internal perft-only fast path; the cached hash is invalid until undo.
   * The method is PRIVATE so ordinary callers cannot corrupt their board.
   * Mirrors gigachess-rs make_move_perft without changing public semantics.
   */
  private _makeMoveCore(moveWord: number | Move, updateHash: boolean, captureUndo?: true): Undo | NullUndo;
  private _makeMoveCore(moveWord: number | Move, updateHash: boolean, captureUndo: false): void;
  private _makeMoveCore(moveWord: number | Move, updateHash: boolean, captureUndo = true): Undo | NullUndo | void {
    // Tables can become ready after this Board was constructed; refresh the
    // pre-move state BEFORE edits, never hash the new state as the old key.
    if (updateHash && zobristTablesLoaded() && this._zobristLo === 0 && this._zobristHi === 0) {
      this.refreshZobrist();
    }
    const word = typeof moveWord === "number" ? moveWord : packOf(moveWord);
    // The null sentinel is a first-class pass, not a from/to/promo word.
    if (isNull(word)) return captureUndo ? this.makeNullMove() : this._makeNullMoveCore(false);
    const from = word & 0x3f;
    const to = (word >> 6) & 0x3f;
    const promoCode = (word >> 12) & 0x0f;
    const promoRole = promoCodeToRole(promoCode) ?? null;

    const movingRole = this.roleAt(from);
    if (movingRole === undefined) {
      throw new Error(`no piece at from square ${from}`);
    }

    const us = this.turn;
    const them = opposite(us);

    const prevCheckers = this.checkers;
    const prevZobristLo = this._zobristLo;
    const prevZobristHi = this._zobristHi;
    const prevCastling = this.castling;
    const prevCastlingMask = this.castlingMask;
    const prevEpSquare = this.epSquare;
    const prevHalfmoves = this.halfmoves;
    const prevFullmoves = this.fullmoves;
    const prevKingSq: [number, number] | undefined = captureUndo ? [this.kingSq[0], this.kingSq[1]] : undefined;
    const prevEpHashable = updateHash && prevEpSquare !== null && zobristTablesLoaded() && epIsHashable(this, prevEpSquare, us);

    let plan: CastlingPlan | null = null;
    if (movingRole === Role.King) {
      plan = detectCastling(this, from, to);
    }
    const isCastling = plan !== null;

    let isEnPassant = false;
    if (
      movingRole === Role.Pawn &&
      this.epSquare !== null &&
      to === this.epSquare &&
      (from & 7) !== (to & 7)
    ) {
      isEnPassant = true;
    }

    let capturedRole: Role | -1 = -1;
    let capturedSq = -1;
    if (isEnPassant) {
      capturedRole = Role.Pawn;
      capturedSq = us === Color.White ? to - 8 : to + 8;
    } else if (!isCastling) {
      const capRole = this.roleAt(to);
      if (capRole !== undefined) {
        capturedRole = capRole;
        capturedSq = to;
      }
    }

    this._clearSquare(from);
    if (capturedSq >= 0) {
      this._clearSquare(capturedSq);
    }

    if (isCastling && plan !== null) {
      this._clearSquare(plan.rookFrom);
      this._putPiece(plan.rookTo, us, Role.Rook);
      this._putPiece(plan.kingTo, us, Role.King);
      this.kingSq[us] = plan.kingTo;
    } else {
      const finalRole = promoRole ?? movingRole;
      this._putPiece(to, us, finalRole);
      if (movingRole === Role.King) {
        this.kingSq[us] = to;
      }
    }

    let newCastling: CastlingRights;
    let newMask: number | undefined;
    if (!this.isChess960) {
      const mask = this.castlingMask ?? getCastlingMask(this);
      newMask = (mask & CASTLE_CLEAR_STD[from] & CASTLE_CLEAR_STD[to]) >>> 0;
      newCastling = CASTLING_RIGHTS_TABLE[newMask];
    } else {
      let newWhite: ReadonlySet<number> = this.castling.white;
      let newBlack: ReadonlySet<number> = this.castling.black;
      if (movingRole === Role.King) {
        if (us === Color.White) {
          if (newWhite.size > 0) newWhite = new Set<number>();
        } else {
          if (newBlack.size > 0) newBlack = new Set<number>();
        }
      }
      if (movingRole === Role.Rook) {
        if (us === Color.White && newWhite.has(from)) {
          const next = new Set(newWhite); next.delete(from); newWhite = next;
        } else if (us === Color.Black && newBlack.has(from)) {
          const next = new Set(newBlack); next.delete(from); newBlack = next;
        }
      }
      if (capturedRole === Role.Rook && capturedSq >= 0) {
        if (them === Color.White && newWhite.has(capturedSq)) {
          const next = new Set(newWhite); next.delete(capturedSq); newWhite = next;
        } else if (them === Color.Black && newBlack.has(capturedSq)) {
          const next = new Set(newBlack); next.delete(capturedSq); newBlack = next;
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
    this.castling = this.isChess960
      ? Object.freeze({
          ...newCastling,
          white: newCastling.white === prevCastling.white ? prevCastling.white : fixedRookRights(newCastling.white),
          black: newCastling.black === prevCastling.black ? prevCastling.black : fixedRookRights(newCastling.black),
        })
      : newCastling;
    this.castlingMask = newMask;

    let newEp: number | null = null;
    if (movingRole === Role.Pawn && Math.abs((to >> 3) - (from >> 3)) === 2) {
      const epRank = us === Color.White ? (from >> 3) + 1 : (from >> 3) - 1;
      newEp = (epRank << 3) | (from & 7);
    }
    this.epSquare = newEp;

    const isCapture = capturedSq >= 0;
    const isPawnMove = movingRole === Role.Pawn;
    this.halfmoves = isCapture || isPawnMove ? 0 : prevHalfmoves + 1;
    this.fullmoves = us === Color.Black ? prevFullmoves + 1 : prevFullmoves;
    this.turn = them;
    this.checkers = kingAttackers(this, them);

    if (updateHash && zobristTablesLoaded() && keyLo && keyHi && castleKeyLo && castleKeyHi) {
      let zLo = this._zobristLo;
      let zHi = this._zobristHi;

      // 1. Moving piece leaves from
      const kFrom = pieceKeyIdx(us, movingRole, from);
      zLo = (zLo ^ keyLo[kFrom]) >>> 0;
      zHi = (zHi ^ keyHi[kFrom]) >>> 0;

      // 2. Moving piece lands on to (or castling / promo)
      if (plan !== null) {
        const kRookFrom = pieceKeyIdx(us, Role.Rook, plan.rookFrom);
        const kRookTo = pieceKeyIdx(us, Role.Rook, plan.rookTo);
        const kKingTo = pieceKeyIdx(us, Role.King, plan.kingTo);
        zLo = (zLo ^ keyLo[kRookFrom] ^ keyLo[kRookTo] ^ keyLo[kKingTo]) >>> 0;
        zHi = (zHi ^ keyHi[kRookFrom] ^ keyHi[kRookTo] ^ keyHi[kKingTo]) >>> 0;
      } else if (promoRole !== null) {
        const kPromo = pieceKeyIdx(us, promoRole, to);
        zLo = (zLo ^ keyLo[kPromo]) >>> 0;
        zHi = (zHi ^ keyHi[kPromo]) >>> 0;
      } else {
        const kTo = pieceKeyIdx(us, movingRole, to);
        zLo = (zLo ^ keyLo[kTo]) >>> 0;
        zHi = (zHi ^ keyHi[kTo]) >>> 0;
      }

      // 3. Captured piece leaves board
      if (isEnPassant) {
        const capSq = us === Color.White ? to - 8 : to + 8;
        const kCap = pieceKeyIdx(them, Role.Pawn, capSq);
        zLo = (zLo ^ keyLo[kCap]) >>> 0;
        zHi = (zHi ^ keyHi[kCap]) >>> 0;
      } else if (capturedRole !== -1) {
        const kCap = pieceKeyIdx(them, capturedRole, to);
        zLo = (zLo ^ keyLo[kCap]) >>> 0;
        zHi = (zHi ^ keyHi[kCap]) >>> 0;
      }

      // 4. Castling rights diff
      if (!this.isChess960) {
        const diff = (prevCastlingMask ?? 0) ^ (newMask ?? 0);
        if (diff !== 0) {
          if (diff & 1) { zLo = (zLo ^ castleKeyLo[15]) >>> 0; zHi = (zHi ^ castleKeyHi[15]) >>> 0; }
          if (diff & 2) { zLo = (zLo ^ castleKeyLo[8]) >>> 0;  zHi = (zHi ^ castleKeyHi[8]) >>> 0; }
          if (diff & 4) { zLo = (zLo ^ castleKeyLo[7]) >>> 0;  zHi = (zHi ^ castleKeyHi[7]) >>> 0; }
          if (diff & 8) { zLo = (zLo ^ castleKeyLo[0]) >>> 0;  zHi = (zHi ^ castleKeyHi[0]) >>> 0; }
        }
      } else {
        for (const rs of prevCastling.white) {
          const idx = castlingKeyIdx(Color.White, rs);
          zLo = (zLo ^ castleKeyLo[idx]) >>> 0; zHi = (zHi ^ castleKeyHi[idx]) >>> 0;
        }
        for (const rs of prevCastling.black) {
          const idx = castlingKeyIdx(Color.Black, rs);
          zLo = (zLo ^ castleKeyLo[idx]) >>> 0; zHi = (zHi ^ castleKeyHi[idx]) >>> 0;
        }
        for (const rs of newCastling.white) {
          const idx = castlingKeyIdx(Color.White, rs);
          zLo = (zLo ^ castleKeyLo[idx]) >>> 0; zHi = (zHi ^ castleKeyHi[idx]) >>> 0;
        }
        for (const rs of newCastling.black) {
          const idx = castlingKeyIdx(Color.Black, rs);
          zLo = (zLo ^ castleKeyLo[idx]) >>> 0; zHi = (zHi ^ castleKeyHi[idx]) >>> 0;
        }
      }

      // 5. En passant square diff
      if (prevEpHashable) {
        const kEp = IDX_EP + (prevEpSquare & 7);
        zLo = (zLo ^ keyLo[kEp]) >>> 0; zHi = (zHi ^ keyHi[kEp]) >>> 0;
      }
      if (newEp !== null && epIsHashable(this, newEp, them)) {
        const kEp = IDX_EP + (newEp & 7);
        zLo = (zLo ^ keyLo[kEp]) >>> 0; zHi = (zHi ^ keyHi[kEp]) >>> 0;
      }

      // 6. Turn flip
      zLo = (zLo ^ keyLo[IDX_SIDE]) >>> 0;
      zHi = (zHi ^ keyHi[IDX_SIDE]) >>> 0;

      this._zobristLo = zLo;
      this._zobristHi = zHi;
    }

    if (!captureUndo) return;
    return {
      move: word,
      movingRole,
      capturedRole,
      capturedSq,
      castlingPlan: plan,
      isEnPassant,
      promoRole,
      epSquare: prevEpSquare,
      castling: prevCastling,
      castlingMask: prevCastlingMask,
      halfmoves: prevHalfmoves,
      fullmoves: prevFullmoves,
      kingSq: prevKingSq!,
      checkers: prevCheckers,
      zobristLo: prevZobristLo,
      zobristHi: prevZobristHi,
    };
  }

  unmakeMove(undo: Undo | NullUndo): void {
    // A pass records no piece edits — restore clocks/turn/caches only.
    if ((undo as NullUndo).isNull === true) {
      this.unmakeNullMove(undo as NullUndo);
      return;
    }
    const normal = undo as Undo;
    const from = normal.move & 0x3f;
    const to = (normal.move >> 6) & 0x3f;
    const us = opposite(this.turn);

    this.turn = us;
    this.halfmoves = normal.halfmoves;
    this.fullmoves = normal.fullmoves;
    this.epSquare = normal.epSquare;
    this.castling = normal.castling;
    this.castlingMask = normal.castlingMask;
    this.kingSq[0] = normal.kingSq[0];
    this.kingSq[1] = normal.kingSq[1];
    this.checkers = normal.checkers;
    this._zobristLo = normal.zobristLo;
    this._zobristHi = normal.zobristHi;

    if (normal.castlingPlan !== null) {
      const plan = normal.castlingPlan;
      this._clearSquare(plan.kingTo);
      this._clearSquare(plan.rookTo);
      this._putPiece(plan.kingFrom, us, Role.King);
      this._putPiece(plan.rookFrom, us, Role.Rook);
    } else {
      this._clearSquare(to);
      this._putPiece(from, us, normal.movingRole);
      if (normal.capturedSq >= 0 && normal.capturedRole >= 0) {
        const them = opposite(us);
        this._putPiece(normal.capturedSq, them, normal.capturedRole as Role);
      }
    }
  }

  legalMoves(outBuffer?: Uint16Array): Uint16Array {
    if (outBuffer) {
      const count = legalMovesInto(this, outBuffer);
      return outBuffer.subarray(0, count);
    }
    // Reentrant calls (e.g. through custom property accessors) must not
    // overwrite an in-flight list. Caller-owned buffer contract unchanged.
    if (ownedMoveScratchBusy) {
      const local = new Uint16Array(256);
      return local.subarray(0, legalMovesInto(this, local));
    }
    ownedMoveScratchBusy = true;
    try {
      const count = legalMovesInto(this, ownedMoveScratch);
      return ownedMoveScratch.slice(0, count);
    } finally {
      ownedMoveScratchBusy = false;
    }
  }

  forEachLegalMove(fn: (moveWord: number) => void): void {
    forEachLegalMove(this, (from, to, promo) => {
      fn(((from & 0x3f) | ((to & 0x3f) << 6) | ((promo & 0x0f) << 12)) >>> 0);
    });
  }

  toSan(moveWord: number): string {
    const move = unpackToMove(moveWord);
    return makeSan(move, this);
  }

  toUci(moveWord: number): string {
    const move = unpackToMove(moveWord);
    return makeUci(move);
  }

  toFen(): string {
    return makeFen(this);
  }

  parseSan(san: string): number | null {
    const res = parseSan(san, this);
    return res.ok ? packOf(res.value) : null;
  }

  /**
   * `parseSan` with the failure reason kept.
   *
   * `parseSan` maps every error — `san/ambiguous`, `san/noLegalMove`,
   * `san/invalidSan` — onto the same `null`, so a caller cannot tell "no such
   * move" from "several moves answer to this and you must disambiguate". Those
   * are different answers for a UI: one is an error, the other needs the
   * candidates named (BlindBase ADR-042, field report #11).
   *
   * The error code is returned rather than a richer object because the codes
   * are the library's own error vocabulary (`SanError["code"]`), already
   * documented and already i18n-keyed upstream.
   */
  parseSanResult(
    san: string,
  ): { ok: true; moveWord: number } | { ok: false; code: string } {
    const res = parseSan(san, this);
    return res.ok
      ? { ok: true, moveWord: packOf(res.value) }
      : { ok: false, code: res.error.code };
  }

  parseUci(uci: string): number | null {
    const res = parseUci(uci);
    return res.ok && isLegal(this, res.value) ? packOf(res.value) : null;
  }

  /**
   * Every packed move word `san` could denote here, or the reason it names none.
   *
   * `parseSan` reports `san/ambiguous` and discards the matches, so a caller
   * can tell the user the input was ambiguous but not which moves it meant.
   * This returns them, letting a caller present the disambiguated spellings
   * rather than making the user guess (BlindBase ADR-042, field report #11).
   *
   * A resolved move comes back as a one-element array, so this can replace
   * `parseSan` wherever the caller only needs "one move, or a reason".
   */
  parseSanCandidates(
    san: string,
  ): { ok: true; moveWords: number[] } | { ok: false; code: string } {
    const res = parseSanCandidates(san, this);
    return res.ok
      ? { ok: true, moveWords: res.value.map(packOf) }
      : { ok: false, code: res.error.code };
  }

  /**
   * Perft with caller-owned per-ply scratch buffers and analysis contexts.
   * Correctness: the parent ply's moves and castling plans remain untouched
   * when the recursive child recalculates check/pin/castling information.
   * This preserves the ordinary fully-maintained make/unmake contract.
   */
  /** Specialized perft-only make: no clock/hash updates or Undo snapshot array.
   * Public makeMove/unmakeMove remain entirely unchanged.
   * All rule-relevant state (castling, en-passant, checkers, turn, piece boards)
   * is updated exactly, and restored by _unmakePerft.
   */
  private _makePerft(word: number, pieceCodes: Uint8Array): PerftUndo {
    const from = word & 63, to = (word >>> 6) & 63;
    const promoRole = promoCodeToRole((word >>> 12) & 15) ?? null;
    const movingRole = (pieceCodes[from] - 1) as Role;
    const us = this.turn;
    const them = opposite(us);
    const prevCastling = this.castling;
    const prevMask = this.castlingMask;
    const prevEp = this.epSquare;
    const prevCheckers = this.checkers;

    const plan = movingRole === Role.King ? detectCastling(this, from, to) : null;
    const isEp = movingRole === Role.Pawn && prevEp !== null &&
      to === prevEp && (from & 7) !== (to & 7);
    let capturedRole: Role | -1 = -1, capturedSq = -1;
    if (isEp) {
      capturedRole = Role.Pawn;
      capturedSq = us === Color.White ? to - 8 : to + 8;
    } else if (plan === null) {
      const cap = pieceCodes[to] === 0 ? undefined : (pieceCodes[to] - 1) as Role;
      if (cap !== undefined) { capturedRole = cap; capturedSq = to; }
    }

    // Perft-private exact square cache: eliminates roleAt bitboard probing.
    // Update in the same order as chess960 overlapping source/dest edits.
    pieceCodes[from] = 0;
    if (capturedSq >= 0) pieceCodes[capturedSq] = 0;
    this._clearSquare(from);
    if (capturedSq >= 0) this._clearSquare(capturedSq);
    if (plan !== null) {
      pieceCodes[plan.rookFrom] = 0;
      pieceCodes[plan.rookTo] = Role.Rook + 1;
      pieceCodes[plan.kingTo] = Role.King + 1;
      this._clearSquare(plan.rookFrom);
      this._putPiece(plan.rookTo, us, Role.Rook);
      this._putPiece(plan.kingTo, us, Role.King);
      this.kingSq[us] = plan.kingTo;
    } else {
      pieceCodes[to] = (promoRole ?? movingRole) + 1;
      this._putPiece(to, us, promoRole ?? movingRole);
      if (movingRole === Role.King) this.kingSq[us] = to;
    }

    if (!this.isChess960) {
      const mask = prevMask ?? getCastlingMask(this);
      const updated = (mask & CASTLE_CLEAR_STD[from] & CASTLE_CLEAR_STD[to]) >>> 0;
      this.castlingMask = updated;
      this.castling = CASTLING_RIGHTS_TABLE[updated];
    } else {
      let nextWhite: ReadonlySet<number> = prevCastling.white;
      let nextBlack: ReadonlySet<number> = prevCastling.black;
      if (movingRole === Role.King) {
        if (us === Color.White) {
          if (nextWhite.size) nextWhite = new Set<number>();
        } else if (nextBlack.size) nextBlack = new Set<number>();
      }
      if (movingRole === Role.Rook) {
        if (us === Color.White && nextWhite.has(from)) {
          const next = new Set(nextWhite); next.delete(from); nextWhite = next;
        } else if (us === Color.Black && nextBlack.has(from)) {
          const next = new Set(nextBlack); next.delete(from); nextBlack = next;
        }
      }
      if (capturedRole === Role.Rook && capturedSq >= 0) {
        if (them === Color.White && nextWhite.has(capturedSq)) {
          const next = new Set(nextWhite); next.delete(capturedSq); nextWhite = next;
        } else if (them === Color.Black && nextBlack.has(capturedSq)) {
          const next = new Set(nextBlack); next.delete(capturedSq); nextBlack = next;
        }
      }
      if (nextWhite !== prevCastling.white || nextBlack !== prevCastling.black) {
        this.castling = Object.freeze({
          white: fixedRookRights(nextWhite),
          black: fixedRookRights(nextBlack),
          whiteKing: nextWhite.has(7), whiteQueen: nextWhite.has(0),
          blackKing: nextBlack.has(63), blackQueen: nextBlack.has(56),
        });
      }
    }

    this.epSquare = null;
    if (movingRole === Role.Pawn && Math.abs(to - from) === 16) {
      // The target of a double push is reachable only by an opposing
      // pawn next to the mover on the same rank. No cross-halfboard shifts.
      const enemy = them === Color.White ? this.white : this.black;
      const adjacent = PERFT_ADJACENT_FILES[to];
      if ((us === Color.White
          ? this.pawn.lo & enemy.lo & adjacent
          : this.pawn.hi & enemy.hi & adjacent) !== 0) {
        this.epSquare = (from + to) >>> 1;
      }
    }
    this.turn = them;
    this.checkers = kingAttackers(this, them);
    return {
      word, movingRole, capturedRole, capturedSq, promoRole,
      castlingPlan: plan, castling: prevCastling, castlingMask: prevMask,
      epSquare: prevEp, checkers: prevCheckers,
    };
  }

  private _unmakePerft(undo: PerftUndo, pieceCodes: Uint8Array): void {
    const from = undo.word & 63, to = (undo.word >>> 6) & 63;
    const us = opposite(this.turn);
    this.turn = us;
    this.castling = undo.castling;
    this.castlingMask = undo.castlingMask;
    this.epSquare = undo.epSquare;
    this.checkers = undo.checkers;
    if (undo.castlingPlan !== null) {
      const plan = undo.castlingPlan;
      pieceCodes[plan.kingTo] = 0;
      pieceCodes[plan.rookTo] = 0;
      pieceCodes[plan.kingFrom] = Role.King + 1;
      pieceCodes[plan.rookFrom] = Role.Rook + 1;
      this._clearSquare(plan.kingTo);
      this._clearSquare(plan.rookTo);
      this._putPiece(plan.kingFrom, us, Role.King);
      this._putPiece(plan.rookFrom, us, Role.Rook);
      this.kingSq[us] = plan.kingFrom;
    } else {
      pieceCodes[to] = 0;
      pieceCodes[from] = undo.movingRole + 1;
      this._clearSquare(to);
      this._putPiece(from, us, undo.movingRole);
      if (undo.capturedSq >= 0) {
        pieceCodes[undo.capturedSq] = undo.capturedRole + 1;
        this._putPiece(undo.capturedSq, opposite(us), undo.capturedRole as Role);
      }
      if (undo.movingRole === Role.King) this.kingSq[us] = from;
    }
  }

  perft(depth: number): number {
    if (depth <= 0) return 1;
    const compact = compactPerft(this, depth);
    if (compact !== undefined) return compact;
    const lists = Array.from({ length: depth }, () => new Uint16Array(256));
    const contexts: (CheckContext | undefined)[] = new Array(depth);
    // Local to this invocation; never observed by public move API.
    const pieceCodes = new Uint8Array(64);
    for (let sqIdx = 0; sqIdx < 64; sqIdx++) {
      const role = this.roleAt(sqIdx);
      if (role !== undefined) pieceCodes[sqIdx] = role + 1;
    }

    const visit = (ply: number, remaining: number): number => {
      const ctx = analyzeCheckContext(this, contexts[ply], true);
      contexts[ply] = ctx;
      if (remaining === 1) return countLegalMoves(this, ctx);

      const moves = lists[ply];
      const count = legalMovesInto(this, moves, ctx);
      let nodes = 0;
      for (let i = 0; i < count; i++) {
        const undo = this._makePerft(moves[i], pieceCodes);
        nodes += visit(ply + 1, remaining - 1);
        this._unmakePerft(undo, pieceCodes);
      }
      return nodes;
    };
    return visit(0, depth);
  }
}

export type WritableBoard = {
  white: sq.MutableSquareSet;
  black: sq.MutableSquareSet;
  pawn: sq.MutableSquareSet;
  knight: sq.MutableSquareSet;
  bishop: sq.MutableSquareSet;
  rook: sq.MutableSquareSet;
  queen: sq.MutableSquareSet;
  king: sq.MutableSquareSet;
  occupied: sq.MutableSquareSet;
  promoted: sq.MutableSquareSet;
  kingSq: [number, number];
};

export function emptyBoard(): BoardLike {
  const e = sq.empty();
  return {
    white: e,
    black: e,
    pawn: e,
    knight: e,
    bishop: e,
    rook: e,
    queen: e,
    king: e,
    occupied: e,
    promoted: e,
    kingSq: [-1, -1],
  };
}

export function cloneBoard(board: BoardLike): BoardLike {
  return {
    white: { lo: board.white.lo >>> 0, hi: board.white.hi >>> 0 },
    black: { lo: board.black.lo >>> 0, hi: board.black.hi >>> 0 },
    pawn: { lo: board.pawn.lo >>> 0, hi: board.pawn.hi >>> 0 },
    knight: { lo: board.knight.lo >>> 0, hi: board.knight.hi >>> 0 },
    bishop: { lo: board.bishop.lo >>> 0, hi: board.bishop.hi >>> 0 },
    rook: { lo: board.rook.lo >>> 0, hi: board.rook.hi >>> 0 },
    queen: { lo: board.queen.lo >>> 0, hi: board.queen.hi >>> 0 },
    king: { lo: board.king.lo >>> 0, hi: board.king.hi >>> 0 },
    occupied: { lo: board.occupied.lo >>> 0, hi: board.occupied.hi >>> 0 },
    promoted: { lo: board.promoted.lo >>> 0, hi: board.promoted.hi >>> 0 },
    kingSq: board.kingSq ? [board.kingSq[0], board.kingSq[1]] : [-1, -1],
  };
}

export function newScratchBoard(): WritableBoard {
  return {
    white: { lo: 0, hi: 0 },
    black: { lo: 0, hi: 0 },
    pawn: { lo: 0, hi: 0 },
    knight: { lo: 0, hi: 0 },
    bishop: { lo: 0, hi: 0 },
    rook: { lo: 0, hi: 0 },
    queen: { lo: 0, hi: 0 },
    king: { lo: 0, hi: 0 },
    occupied: { lo: 0, hi: 0 },
    promoted: { lo: 0, hi: 0 },
    kingSq: [-1, -1],
  };
}

export function cloneAsWritable(board: BoardLike): WritableBoard {
  return {
    white: { lo: board.white.lo >>> 0, hi: board.white.hi >>> 0 },
    black: { lo: board.black.lo >>> 0, hi: board.black.hi >>> 0 },
    pawn: { lo: board.pawn.lo >>> 0, hi: board.pawn.hi >>> 0 },
    knight: { lo: board.knight.lo >>> 0, hi: board.knight.hi >>> 0 },
    bishop: { lo: board.bishop.lo >>> 0, hi: board.bishop.hi >>> 0 },
    rook: { lo: board.rook.lo >>> 0, hi: board.rook.hi >>> 0 },
    queen: { lo: board.queen.lo >>> 0, hi: board.queen.hi >>> 0 },
    king: { lo: board.king.lo >>> 0, hi: board.king.hi >>> 0 },
    occupied: { lo: board.occupied.lo >>> 0, hi: board.occupied.hi >>> 0 },
    promoted: { lo: board.promoted.lo >>> 0, hi: board.promoted.hi >>> 0 },
    kingSq: board.kingSq ? [board.kingSq[0], board.kingSq[1]] : [-1, -1],
  };
}

export function copyBoardInto(dst: WritableBoard, src: BoardLike): void {
  dst.white.lo = src.white.lo; dst.white.hi = src.white.hi;
  dst.black.lo = src.black.lo; dst.black.hi = src.black.hi;
  dst.pawn.lo = src.pawn.lo; dst.pawn.hi = src.pawn.hi;
  dst.knight.lo = src.knight.lo; dst.knight.hi = src.knight.hi;
  dst.bishop.lo = src.bishop.lo; dst.bishop.hi = src.bishop.hi;
  dst.rook.lo = src.rook.lo; dst.rook.hi = src.rook.hi;
  dst.queen.lo = src.queen.lo; dst.queen.hi = src.queen.hi;
  dst.king.lo = src.king.lo; dst.king.hi = src.king.hi;
  dst.occupied.lo = src.occupied.lo; dst.occupied.hi = src.occupied.hi;
  dst.promoted.lo = src.promoted.lo; dst.promoted.hi = src.promoted.hi;
  if (src.kingSq) {
    dst.kingSq[0] = src.kingSq[0];
    dst.kingSq[1] = src.kingSq[1];
  }
}

export function clearSquareInPlace(b: WritableBoard, sqIdx: number): void {
  if (sqIdx < 32) {
    const inv = ~(1 << sqIdx);
    b.white.lo &= inv; b.black.lo &= inv; b.pawn.lo &= inv; b.knight.lo &= inv;
    b.bishop.lo &= inv; b.rook.lo &= inv; b.queen.lo &= inv; b.king.lo &= inv;
    b.occupied.lo &= inv; b.promoted.lo &= inv;
  } else {
    const inv = ~(1 << (sqIdx - 32));
    b.white.hi &= inv; b.black.hi &= inv; b.pawn.hi &= inv; b.knight.hi &= inv;
    b.bishop.hi &= inv; b.rook.hi &= inv; b.queen.hi &= inv; b.king.hi &= inv;
    b.occupied.hi &= inv; b.promoted.hi &= inv;
  }
  if (b.kingSq) {
    if (b.kingSq[0] === sqIdx) b.kingSq[0] = -1;
    else if (b.kingSq[1] === sqIdx) b.kingSq[1] = -1;
  }
}

export function putPieceInPlace(b: WritableBoard, sqIdx: number, piece: { color: Color; role: Role }): void {
  if (sqIdx < 32) {
    const bit = (1 << sqIdx) >>> 0;
    if (piece.color === Color.White) b.white.lo |= bit;
    else b.black.lo |= bit;
    switch (piece.role) {
      case Role.Pawn: b.pawn.lo |= bit; break;
      case Role.Knight: b.knight.lo |= bit; break;
      case Role.Bishop: b.bishop.lo |= bit; break;
      case Role.Rook: b.rook.lo |= bit; break;
      case Role.Queen: b.queen.lo |= bit; break;
      case Role.King: b.king.lo |= bit; break;
    }
    b.occupied.lo |= bit;
  } else {
    const bit = (1 << (sqIdx - 32)) >>> 0;
    if (piece.color === Color.White) b.white.hi |= bit;
    else b.black.hi |= bit;
    switch (piece.role) {
      case Role.Pawn: b.pawn.hi |= bit; break;
      case Role.Knight: b.knight.hi |= bit; break;
      case Role.Bishop: b.bishop.hi |= bit; break;
      case Role.Rook: b.rook.hi |= bit; break;
      case Role.Queen: b.queen.hi |= bit; break;
      case Role.King: b.king.hi |= bit; break;
    }
    b.occupied.hi |= bit;
  }
  if (piece.role === Role.King && b.kingSq) {
    b.kingSq[piece.color] = sqIdx;
  }
}

export function setPiece(board: BoardLike, sqIdx: number, piece: { color: Color; role: Role }): Board {
  const nb = new Board(board);
  putPieceInPlace(nb, sqIdx, piece);
  return nb;
}

export function removePiece(board: BoardLike, sqIdx: number): Board {
  const nb = new Board(board);
  clearSquareInPlace(nb, sqIdx);
  return nb;
}

export function pieceAt(board: BoardLike, sqIdx: number): { color: Color; role: Role } | undefined {
  const bit = sq.singleton(sqIdx);
  if (sq.isEmpty(sq.and(board.occupied, bit))) return undefined;
  const color = sq.has(board.white, sqIdx) ? Color.White : Color.Black;
  let role: Role | undefined;
  if (sq.has(board.pawn, sqIdx)) role = Role.Pawn;
  else if (sq.has(board.knight, sqIdx)) role = Role.Knight;
  else if (sq.has(board.bishop, sqIdx)) role = Role.Bishop;
  else if (sq.has(board.rook, sqIdx)) role = Role.Rook;
  else if (sq.has(board.queen, sqIdx)) role = Role.Queen;
  else if (sq.has(board.king, sqIdx)) role = Role.King;
  if (role === undefined) return undefined;
  return { color, role };
}

export function hasPiece(board: BoardLike, sqIdx: number): boolean {
  return sq.has(board.occupied, sqIdx);
}

export function kingSquare(board: BoardLike, color: Color): number | undefined {
  if (board.kingSq !== undefined) {
    const k = board.kingSq[color];
    if (k >= 0) return k;
  }
  const ks = color === Color.White ? sq.and(board.white, board.king) : sq.and(board.black, board.king);
  return sq.first(ks);
}

export function occupiedEqualsWhiteBlack(board: BoardLike): boolean {
  return sq.equals(board.occupied, sq.or(board.white, board.black));
}

export function rolePartitionEqualsOccupied(board: BoardLike): boolean {
  const roles = sq.or(
    sq.or(sq.or(board.pawn, board.knight), sq.or(board.bishop, board.rook)),
    sq.or(board.queen, board.king),
  );
  return sq.equals(roles, board.occupied);
}

export function boardEquals(a: BoardLike, b: BoardLike): boolean {
  return (
    sq.equals(a.white, b.white) &&
    sq.equals(a.black, b.black) &&
    sq.equals(a.pawn, b.pawn) &&
    sq.equals(a.knight, b.knight) &&
    sq.equals(a.bishop, b.bishop) &&
    sq.equals(a.rook, b.rook) &&
    sq.equals(a.queen, b.queen) &&
    sq.equals(a.king, b.king) &&
    sq.equals(a.occupied, b.occupied) &&
    sq.equals(a.promoted, b.promoted)
  );
}
