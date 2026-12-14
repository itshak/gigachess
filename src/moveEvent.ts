// MIT GigaChess. Native pre-move facts; no replay, notation or board copy.
import type { Board96, NativeColor } from "./nativeBoard96.js";
import type { Role } from "./native96.js";

export interface NativePiece { readonly color: NativeColor; readonly role: Role }
export interface CapturedPiece { readonly square: number; readonly piece: NativePiece }
export interface RookMove { readonly from: number; readonly to: number }
export type MoveAction =
  | { readonly kind: "null" }
  | { readonly kind: "piece"; readonly mover: NativePiece; readonly from: number; readonly to: number;
      readonly resultingRole: Role; readonly captured?: CapturedPiece; readonly castleRook?: RookMove };
export interface MoveEvent { readonly side: NativeColor; readonly encoded: number; readonly action: MoveAction }

/** Checked facts, including legal analysis passes. */
export function moveEvent(board: Board96, word: number): MoveEvent | undefined {
  return board.isLegal(word) ? moveEventTrusted(board, word) : undefined;
}

/** Local facts for a canonical word already validated against this exact board.
 * Structural guards are not a substitute for legality or king safety. */
export function moveEventTrusted(board: Board96, word: number): MoveEvent | undefined {
  if (!Number.isInteger(word) || word < 0 || word > 65535) return undefined;
  const side = board.turn;
  if (word === 65535) return { side, encoded: word, action: {kind: "null"} };
  const from = word & 63, encodedTo = (word >>> 6) & 63, promo = word >>> 12;
  const mover = board.pieceAt(from);
  if (!mover || mover.color !== side || from === encodedTo || promo > 4 || (promo && mover.role !== 0)) return undefined;
  let to = encodedTo;
  let castleRook: RookMove | undefined, captured: CapturedPiece | undefined;
  const destination = board.pieceAt(encodedTo);
  if (destination) {
    if (destination.color === side) {
      if (mover.role !== 5 || destination.role !== 3) return undefined;
      const kingside = (encodedTo & 7) > (from & 7);
      const right = (side ? 0 : 2) + (kingside ? 0 : 1);
      if (board.castleRookSquare(right) !== encodedTo) return undefined;
      to = (from & 56) + (kingside ? 6 : 2);
      castleRook = { from: encodedTo, to: (from & 56) + (kingside ? 5 : 3) };
    } else {
      if (destination.role === 5) return undefined;
      captured = { square: encodedTo, piece: destination };
    }
  } else if (mover.role === 0 && (from & 7) !== (to & 7) && board.epSquare === to) {
    const square = to + (side ? -8 : 8), victim = board.pieceAt(square);
    if (!victim || victim.color === side || victim.role !== 0) return undefined;
    captured = { square, piece: victim };
  }
  if (mover.role === 0 && (((from & 7) !== (encodedTo & 7) && !captured) ||
      (!!promo !== ((to >>> 3) === (side ? 7 : 0))))) return undefined;
  return { side, encoded: word, action: { kind: "piece", mover, from, to,
    resultingRole: (promo || mover.role) as Role, ...(captured ? {captured} : {}), ...(castleRook ? {castleRook} : {}) } };
}
