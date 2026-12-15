# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.8.0] — Unreleased

### Added
- Explicit Standard/Chess960 identity and checked native Board96 boundaries.
- Native move facts, hypothetical occupancy, geometry, exact and threshold move/square SEE, conservative reachability.
- Owned validated records, prepared starts, checked prefix/full observation and event/logical-position projections.

### Changed
- Direct LE packed replay with unaligned byte views; demand-specific cache maintenance and fused SAN/replay.
- One native Board96 engine and unchanged binary contract.
- Attribution and migration documentation in the npm archive.

### Qualification
- Real million-game endpoint and certified logical-observation qualification passed on Linux x64/ARM64, with identical output digests. Checked endpoint throughput 1.16× and trusted 2.20–2.34× versus 0.7.1; direct logical observation 14.33–17.31× versus complete snapshots for equivalent logical output, excluding admission (three blocks).
- Exact 0.8.0 package and cross-platform competitor qualification passed. Residual primitive performance exceptions and independent review remain outstanding.
- [Migration guide](docs/MIGRATION-v0.8.0.md) and [benchmark evidence](docs/BENCHMARKS-v0.8.0.md). No publication authorized.

## [0.7.1] - 2026-12-04

### Fixed
- Null moves consume one ply: increment the halfmove clock, flip turn and increment the fullmove number only after Black passes. FEN, PGN and Board96 agree across Rust and TypeScript. Existing moves2 words, binary layout and Polyglot keys are unchanged. Replay affected histories to correct previously serialized fullmove counters.
- Add independent expected-state vectors for White and Black passes, undo and clock saturation.

## [0.7.0] - 2026-11-29

### Added
- Rust-compatible 96-byte Board96 v1 state, explicit checked little-endian codec, direct field import and caller-owned projections.
- Direct checked/trusted replay, move generation, SAN/UCI, FEN, repetition and reversible caller-owned snapshots; standard and Chess960.
- Shared binary fixtures and cross-language oracle; cross-platform Node, browser and package checks.

### Breaking changes
- Root/core/fast now use Board96 only. Removed old native Position API and experimental native96/legacy package entries; no old playable fallback.
- Color convention Black=0, White=1; use Board.fromFen and direct packed moves. Counters are u16 and saturate. See the migration guide.
- Chess.js/chessops interfaces and tree replay use Board96; invalid playable setups and illegal moves are rejected. Odd byte streams are rejected.
- Old engine is development-only differential reference, excluded from the npm package.

### Performance and acceptance
- [Round 4 evidence](bench/results/native-board96-round4/REPORT.md) and [migration](docs/MIGRATION-v0.7.0.md).
- The exact-source ten-configuration matrix passed; FEN parsing and isolated clone/perft deficits remain documented. Library release proceeds with documented performance tradeoffs; downstream application qualification remains separate.

## [0.6.0] - 2026-11-26

### Added
- Optimized bundled `gigachess/fast` ESM entry, with separately loaded attack and Zobrist tables.
- Independent packed standard-chess move generator, compact perft state, reproducible split-32 attack tables and exact synchronous ray fallback.
- Checked moves2 replay and FIDE repetition-key handling, with shared Rust/TypeScript contract fixtures.

### Changed
- Reuse a private canonical initial-position template while keeping all mutable board state independent. Simplify SAN disambiguation and FEN/replay hot paths.
- Preserve ordered packed moves, Chess960, null moves, Polyglot keys, undo, and compatibility entry points.
- Replace historical benchmark marketing with independent five-configuration comparisons. Original direct movegen is 2.33–3.73× faster than published drumevp; all ten supported real-game lanes beat tested external pure-JS competitors. Separate UltraChess warm WASM and cold-start measurements.

### Fixed
- Reentrant castling/legality context and mirrored chess-state correctness issues, checked packed replay, cross-platform fixtures and deterministic table generation.
- Isolate the legacy test-only CommonJS oracle from modern chessops metadata.

### Evidence and limitations
- Full correctness suites, 20,000-position legal-move parity, and 12,000-position ordered SAN/UCI parity across all five configurations.
- See [benchmark report](docs/BENCHMARKS.md) for versions, raw data, trade-offs versus Phase15 and deferred final Mac/browser checks.

## [0.5.0] - 2026-10-29

### Added
- **Glyphs Survive Import:** `pgnImport` turns every NAG into a glyph `{ id, symbol, name }`, covering move assessments (`!`, `?`, `!!`, `??`, `!?`, `?!`, `□`) and position assessments (`=`, `∞`, `⩲`, `⩱`, `±`, `∓`, `+−`, `−+` and the rest). Previously a glyph saved by an editor was lost when the game was reopened. A NAG with no standard glyph is kept as `$n`.
- **`NAG_GLYPHS` and `glyphForNag`:** The standard glyph table and its lookup, exported from the root and `gigachess/chesstree`. `Glyph` gains an optional `id` (its NAG).
- **Position Glyphs Exported:** Export writes every glyph as its NAG (from `id`, the symbol, or `$n`), not only the six move glyphs.

### Fixed
- **Lead Comments Keep Their Place:** A comment before the game's first move is the root's comment, and a comment before a variation's first move is that move's `startingComments`; both are written back before the move, byte-identical to the baseline. They used to come back after the move (`({lead} 2. f4)` → `(2. f4 {lead})`). `parsePgn` records them as `PgnMove.startingComments`, and `makePgn` writes them first.

### Notes
- ADR-019 records the glyph divergence from the baseline, which drops NAGs.
- `PgnMove.comments` no longer includes the comments before a section's first move.

---

## [0.4.3] - 2026-10-06

### Added
- **Ambiguous SAN Reports Its Candidates:** `parseSanCandidates` (module and `board.`) returns every legal move a SAN string could denote, so a caller can name the disambiguated moves instead of only reporting that the input was ambiguous. A resolved SAN comes back as a one-element list, so this can replace `parseSan` wherever the caller needs "one move, or the reason".
- **`parseSanDetailed`:** Returns `{ result, candidates }` — exactly what `parseSan` returns, plus the collected matches. `candidates` is `null` when the string was refused before any move could match, which separates "not a SAN" from "an ambiguous SAN".
- **`board.parseSanResult`:** Returns `{ ok: true, moveWord }` or `{ ok: false, code }`, so a UI can distinguish `san/ambiguous` from `san/noLegalMove` and `san/invalidSan` — all three of which `board.parseSan` collapses into one `null`.

### Notes
- `parseSan` and `board.parseSan` are unchanged in signature and behaviour; the new entry points are additive and existing hot paths are untouched.
- Promotion move identity was verified already correct and is now pinned by tests: `a7a8q`/`a7a8r`/`a7a8b`/`a7a8n` are four distinct move words, `makeUci` round-trips each, and the bare `a7a8` is refused rather than defaulting to a queen.
- ADR-018 records why the candidates must not be re-derived by callers.

---

## [0.4.2] - 2026-09-29

### Added
- **First-Class Null Move (Pass):** The null move is now a real value rather than a placeholder — the single 16-bit sentinel word `0xffff` (`isNull()`, `nullMove()`, `isNullMove()`, `NULL_MOVE_WORD`), mirrored from the Rust `Board::make_null_move` reference. `makeNullMove()` (functional) and `Board.makeNullMove()`/`unmakeNullMove()` (stateful) apply the canonical transition: ep cleared, halfmove+1, **fullmove+1 whoever passed** (a pass is a full move, not a half-move), turn flipped, Polyglot key XORed with the turn key. `legalMoves()` never yields a pass.
- **Null Move SAN/UCI Contract:** SAN out is exactly `--` (never suffixed with `+` or `#`, and `makeSan` returns before any check/mate suffix logic); SAN in accepts exactly `--` and `Z0` and rejects `null`, `pass` and every other spelling; UCI is `0000` out and `parseUci("0000")` in.
- **`isCheckFresh` / `isNullMoveLegal`:** Pass legality is always judged from the attack tables via `attackersTo`, never from the cached `checkers` bitboard — a caller holding a stale cache can no longer pass while in check. `isLegal`, `parseSan`, `makeMove` and `makeNullMove` all refuse a pass while the side to move is in check.

### Fixed
- **chesstree Pass Regression:** The null branch of the PGN importer did not advance the position, ply or path and did not descend the mainline, so every node after a pass was one ply out of step and `node.fen` stayed at the parent FEN (a following move could even fail to parse and be dropped). A pass is now a real ply: the result FEN is computed, `pos`/`ply`/`path` advance, and the mainline continues under the pass node. The PGN exporter emits `--` instead of dropping the ply, advancing the move number as a full move, so export→import round-trips exactly. `null` is no longer accepted as a pass spelling.

---

## [0.4.1] - 2026-09-05

### Fixed
- **True Zero Dependencies:** Inlined lightweight `Result` type matching `@badrap/result` contract in `gigachess/chessops`, removing `@badrap/result` from production dependencies (`dependencies: {}`).

## [0.4.0] - 2026-09-05

### Added
- **Native Stateful `Board` Root API:** Promoted the high-performance in-place stateful `Board` engine to root default (`import { Board } from 'gigachess'`), delivering **44.5x faster move execution** (5.98M ops/s) and **11x faster legal movegen** (541k pos/s).
- **Decoupled `chess.js` Wrapper:** `Chess` is now available as a dedicated drop-in wrapper via `import { Chess } from 'gigachess/chessjs'` with full method parity.
- **Chess960 Polyglot Zobrist Scheme:** Full 16-key castling Zobrist derivation matching canonical Polyglot keys and deterministic splitmix64 PRNG constants.
- **Zero-Allocation Legal Move Buffers:** Direct writing into `Uint16Array(256)` via `board.legalMoves(buffer)`.
- **Streamlined TypeScript Marketing Documentation:** Minimalist marketing README and updated branding focused on pure TypeScript performance.

## [0.3.0] - 2026-09-04

### Added
- **Standard Chess Fast-Path Separation:** 4-bit integer castling mask (`WK=1, WQ=2, BK=4, BQ=8`) and instant `CASTLE_CLEAR_STD` table lookups eliminating `Set<number>` allocations.
- **Zero-Allocation Targeted SAN Parser:** Reverse-attacker queries (`attacks.attackersTo & pieceRoleBB`) reducing SAN parse latency from ~6.5 µs to **~493 ns/op** (>8x speedup).
- **Branchless `isCheck` Detection:** Cached `checkers: SquareSet` on `Position` enabling 2-op bitwise check detection (`(lo | hi) !== 0`) at **0.5 ns/op** (>2 Billion ops/sec).
- **Piece-Centric Move Generation:** Direct iteration over piece bitboards with parallel 32-bit pawn push and capture shifts, monomorphized for White and Black.
- **`MoveSink` Bulk Popcount & Zero-Allocation Patterns:** `countLegalMoves(pos)` bulk popcounter at perft leaves, `legalMovesInto(pos, buffer)` packed move writing, and `forEachLegalMove` visitor pattern.
- **Static Castling Path & Flat Line Ray Tables:** 128-entry `CASTLE_PATH_LO`/`HI` and 4,096-entry `LINE_RAY_LO`/`HI` flat typed arrays replacing dynamic loops and pin-ray maps.
- **Lockstep Differential Fuzz Testing:** 1,000-game differential fuzz suite (`tests/fuzz-differential.mjs`) verifying 118,380 plies and 11,684 undos with 0 mismatches.
- **Benchmark Breakthroughs:** Startpos perft throughput increased to **18.50 Mnps** (+117.4% faster than `chessops`), movegen **3.8x–5.3x faster than Rust WASM** (`ultrachess`), and SAN movegen up to **7.4x faster than `chess.js`**.

## [0.2.1] - 2026-09-02

### Changed
- **Rebranding to GigaChess:** Renamed library and npm package identifier to `gigachess`.
- **Ecosystem Alignment:** Unified TypeScript and Rust chess engines under the shared `gigachess` namespace and aligned with GigaBase.
- **Backward Compatibility:** Published `turbochess@0.2.1` forwarding shim package with deprecation notice advising migration to `gigachess`.
- **Brand Assets:** Deployed new cybernetic mechanical knight visual assets (`assets/logo.png`, `assets/social-preview.png`).

## [0.2.0] - 2026-09-01

### Added
- **Unified Super `Chess` Class:** 100% `chess.js`-compatible API with full bitboard backing, 3.5x faster operations, and drop-in replacement ergonomics.
- **Built-in `chesstree` Variation Trees:** `game.toTree()` and `Chess.loadTree(pgn)` for interactive branching analysis and annotated PGN rendering.
- **Zero-BigInt Bitboards:** Split 32-bit `{ lo, hi }` layout executing directly in CPU registers with zero garbage collection overhead.
- **Stockfish `CheckContext`:** Single-pass pin and check analysis calculating king attackers, pins, and check-intercept rays once per position.
- **Black Magic Sliding Bitboards:** Hardware-grade Bishop, Rook, and Queen ray generation yielding over 35.5 Million attacks/second.
- **Precomputed $64 \times 64$ Flat Tables:** $O(1)$ ray and between-square lookup tables (`Uint32Array(4096)`) eliminating dynamic loops.
- **Incremental 64-bit Polyglot Zobrist Hashing:** $O(1)$ XOR updates in `makeMove` and instant repetition/transposition checking.
- **16-bit Packed Move Streams (`moves2`):** Binary move serialization (`Uint16Array`) providing a 25x reduction in game memory footprint (160 bytes for an 80-ply game).
- **Single-Pass FEN Scanner:** 285,000 FENs/sec zero-regex scanner with exact parsing parity.
- **Chessops Compatibility Module:** Deep imports at `gigachess/chessops/*` providing a 100% MIT-licensed drop-in for `chessops`.
- **Automated CI & Release Workflows:** GitHub Actions matrix testing and automated npm publishing on version tags.

### License
- Clean-room implementation under the permissive **MIT License**.
