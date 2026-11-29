// Experimental native Board96 entry during v0.7 migration, not release-ready.
export { Board96 as Board, Board96, NativeColor as Color, BOARD96_SIZE, BOARD96_VERSION } from "./nativeBoard96.js";
export { Role, Square } from "./types.js";
export { ensureZobristLoaded, zobristTablesLoaded } from "./zobrist.js";
export { ensureMagicTablesLoaded, magicTablesLoaded } from "./attacks.js";
export { packMove, NULL_MOVE_WORD } from "./packedMove.js";
