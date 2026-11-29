// src/index.ts — GigaChess root entry (MIT): Native Rust-Mirrored API
// Exports native Board, Undo, bitboards, Zobrist, packed moves, and rules.
// Note: The chess.js-compatible Chess class is exported via "gigachess/chessjs".

export * from "../squareSet.js";
export * from "./board.js";
export * from "../types.js";
export * from "../util.js";
export * from "./fen.js";
export * from "./san.js";
export * from "../pgn.js";
export { isCheck as isCheck960, isCheckmate as isCheckmate960, perft as perft960 } from "./chess.js";
export * from "../zobrist.js";
export * from "../packedMove.js";

// attacks: explicit to avoid duplicate kingAttackers with chess
export {
  knightAttacks,
  kingAttacks,
  pawnAttacks,
  bishopAttacks,
  rookAttacks,
  queenAttacks,
  ensureMagicTablesLoaded,
  magicTablesLoaded,
  ray,
  between,
  lineRay,
  LINE_RAY_LO,
  LINE_RAY_HI,
  isAttacked,
} from "../attacks.js";
export { kingAttackers } from "../attacks.js";
export {
  CASTLE_PATH_LO,
  CASTLE_PATH_HI,
  CASTLE_CLEAR_STD,
} from "../castling.js";

// chess core (avoid duplicate Position and kingAttackers)
export {
  dests,
  allDests,
  detectCastling,
  isCheck,
  isCheckFresh,
  isCheckmate,
  isStalemate,
  isInsufficientMaterial,
  isFiftyMoveDraw,
  isSeventyFiveMoveDraw,
  isThreefoldRepetition,
  repetitionKey,
  isFivefoldRepetition,
  isLegal,
  isNullMoveLegal,
  perft,
  countLegalMoves,
  legalMovesInto,
  forEachLegalMove,
  MoveCounter,
  makeMove,
  makeNullMove,
  play,
  INITIAL_FEN,
} from "./chess.js";
export type { CastlingPlan, NullUndo } from "./chess.js";

// chesstree integration (tree shapes + analysis API, folded into the root)
export {
  pgnImport,
  buildTree,
  build,
  pgnExport,
  TreeWrapperImpl,
  NAG_GLYPHS,
  glyphForNag,
} from "../chesstree.js";
export type {
  TreeWrapper,
  TreeNode,
  Path,
  Comment,
  Glyph,
  Clock,
  Shape,
  Eval as TreeEval,
  Game,
  Player,
  AnalyseData,
} from "../chesstree.js";
