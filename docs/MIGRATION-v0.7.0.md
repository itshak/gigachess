# GigaChess 0.7.0 — native Board96 migration
This is a deliberately breaking pre-1.0 release: no legacy native API or
alternate playable engine is shipped. The development reference engine is
excluded from the package and exists solely for differential testing.
Use `gigachess` (or the same native core via `gigachess/core`, bundled
`gigachess/fast`). All playable state is the Rust-shaped 96-byte Board96 v1
payload. JavaScript object overhead is measured separately. Color values
are Black=0, White=1; squares a1=0 and roles P,N,B,R,Q,K=0..5 remain unchanged.
Use `Board.fromFen(fen, chess960?)` instead of new Board/parseFen Position.
`Board.fromFields` checks eight mask pairs, castling origins and clocks;
`readBitboardsInto` and `readPieces` copy into caller-owned buffers. Editor
setups are separate; no kingless playable board or mutable cache alias.
Use `play(word)` for checked mutation, `playTrusted(word)` for previously
validated words, `makeMove(word, prior)` / `unmakeMove(prior)` with independent
Board96 scratch, `clone` and `copyInto` for snapshots, `loadFen` for
transactional replacement. Use halfmove/fullmove, inCheck, countLegalMoves,
legalMovesInto, toSan/parseSan/parseSanCandidates (Uint16Array),
parseSanResult (ambiguity/no legal move), toFen, zobrist/equalsForRepetition.
Strict SAN is default; adapters may request tolerant capture notation.
Use `fromMoves2Checked` for external streams, `fromMoves2Trusted` for
already-validated streams. Both reject odd byte counts; checked replay
reports first illegal ply. Existing LE moves2 and null sentinel stay
unchanged. Castling uses king-to-rook wire words, standard UCI king landing
accepted by parseUci. Chess960 explicit flag can be passed when no rights
identify the variant. Board96 v1 requires u16 clocks, saturated increments,
exact kings, rights, EP and caches. Hash tables must be loaded before binary
exchange and keys for arbitrary positions.
The chess.js and chessops-style import paths are interfaces over the one
native engine, not old compatibility engines. Illegal play is rejected;
chess.js history returns owned Board96 snapshots rather than Position
objects; there is no legacy pos/_pos or old native field API. PGN tree
replay uses Board96, invalid start positions yield no tree. PgnParser.feed
buffers one complete game until finish, not constant-memory streaming.
GigaBoard and BlindBase must upgrade their native calls, not depend on
older package versions; downstream candidate pins and application-level qualification remain separate from the library release.
