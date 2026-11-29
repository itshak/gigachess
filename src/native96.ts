// Experimental native Board96 entry during v0.7 migration, not release-ready.
export { Board96 as Board, Board96, NativeColor as Color, BOARD96_SIZE, BOARD96_VERSION } from "./nativeBoard96.js";
export const Role = { Pawn: 0, Knight: 1, Bishop: 2, Rook: 3, Queen: 4, King: 5 } as const;
export type Role = (typeof Role)[keyof typeof Role];
export type { Square } from "./types.js";
export { ensureZobristLoaded, zobristTablesLoaded } from "./zobrist.js";
export { ensureMagicTablesLoaded, magicTablesLoaded } from "./attacks.js";
export { packMove, NULL_MOVE_WORD } from "./packedMove.js";

export type { Board96Fields } from "./nativeBoard96.js";
