# Migrating to GigaChess 0.7.0 (release candidate)

There is no required migration for valid move streams, FEN, SAN, PGN,
Board mutation, the chess.js/chessops adapters or the packed moves2 wire
format. The root and fast entry points retain independent table caches.
Load the matching table hooks before requesting peak throughput and
Polyglot keys.

The private standard-chess replay kernel uses an 88-byte payload during
eligible long streams. It returns an ordinary Board with the same mutable
bitboard objects, exact numeric representation and complete caches. This
is not a promise that a JavaScript Board object takes only 88 bytes.
Chess960, cold tables, short streams and unrepresentable metadata fall
back to the reference implementation. Public Undo and caller-owned move
lists remain independent.

**Malformed byte streams:** Board.fromMoves2 and Board.fromMoves2Checked
now reject odd-length Uint8Array input instead of silently ignoring the
trailing byte. Align or validate the source stream before calling; never
trim data silently unless a protocol explicitly defines padding. The
legacy chess.js façade's existing separate truncation policy is unchanged.
Checked replay reports the first illegal ply. Valid 16-bit little-endian
streams and unaligned byte views work without migration.

PgnParser.feed accepts arbitrary chunks but buffers one complete game
until finish(). It is not a constant-memory incremental token parser.
For large multi-game archives split the stream into games first. Repeated
finish and subsequent feed continue to return fresh independent trees.

This document accompanies a candidate branch, not a published package.
