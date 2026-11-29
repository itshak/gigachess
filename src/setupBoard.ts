// Editor/setup values only; no playable engine.
import * as sq from "./squareSet.js";
import type { SquareSet } from "./squareSet.js";
import { Color, Role } from "./types.js";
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

export function setPiece(board: BoardLike, sqIdx: number, piece: { color: Color; role: Role }): BoardLike {
  const nb = cloneAsWritable(board);
  clearSquareInPlace(nb,sqIdx);
  putPieceInPlace(nb, sqIdx, piece);
  return nb;
}

export function removePiece(board: BoardLike, sqIdx: number): BoardLike {
  const nb = cloneAsWritable(board);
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
