// Native Board96 core. No legacy functional Position or reversed Color API.
export * from "./native96.js";
export * from "./squareSet.js";
export { squareFile, squareRank, squareFromCoords, squareName, parseSquare, roleToChar, charToRole } from "./util.js";
export { packOf, unpackMove, unpackToMove, movesToPacked, packedToMoves, roleToPromoCode, promoCodeToRole, PROMO_NONE, PROMO_KNIGHT, PROMO_BISHOP, PROMO_ROOK, PROMO_QUEEN, NULL_MOVE_SAN, NULL_MOVE_UCI, nullMove, isNullMove } from "./packedMove.js";
export type { Move, PackedMove } from "./nativePublicTypes.js";
export { INITIAL_FEN } from "./nativeBoard96.js";

export type { ZobristKey } from "./zobrist.js";
