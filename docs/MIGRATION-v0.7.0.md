# Migrating to GigaChess 0.7.0 (development candidate)

The native Board96 API is available through the staged `gigachess/native96`
entry. The root, core and fast entries currently retain the old native
object API as a control; this is not the final public API selection.
Do not treat the candidate as a published package.

Board96 v1 is a 96-byte little-endian payload shared with Rust. JavaScript
retained object memory is larger than the payload. Native color values
are Black=0 and White=1 (the old object API uses the reverse). Squares,
roles and packed moves2 words retain their encoding. Castling in moves2
uses king-to-rook; standard UCI normalization belongs at the adapter boundary.

Native setup: use Board96.fromFen or checked Board96.fromFields with
16 Uint32 mask words, turn, castling rook squares, EP, clocks and variant.
Fields are copied and validated; the hash/checkers are derived, not trusted
from caller data. readBitboardsInto copies into caller-owned storage.
Use play(word) for checked play, playTrusted(word) for already validated
words, or makeMove(word, prior) and unmakeMove(prior) with an independent
Board96 scratch board. Clone/copyInto own or copy the underlying payload.
Use caller-owned move buffers for allocation-free iteration; nested visitors
must use distinct buffers. parseSanResult distinguishes ambiguity and no
legal move and returns candidate words.

The chess.js, chessops and chesstree import paths remain available.
Playable states in these adapters now use Board96; permissive setups and
lexical compatibility paths still use the old implementation. For native
playable chess.js states, boardInstance exposes Board96 and pos/_pos are
detached compatibility projections; modifying them does not edit the game.
Code relying on these GigaChess-specific extensions must migrate.
Existing valid FEN/SAN/PGN and packed move contracts are retained.

Native checked byte replay rejects odd-length input, accepts unaligned
little-endian bytes, and reports the first illegal ply. The chess.js
compatibility facade retains its historical trailing-byte behavior.
PgnParser.feed accepts arbitrary chunks but buffers a complete game until
finish(); it is not constant-memory token streaming.

Final root API, downstream lockfiles, performance exceptions and release
acceptance are still pending.
