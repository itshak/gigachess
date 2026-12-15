<p align="center">
  <img src="./assets/logo.png" width="220" alt="GigaChess Logo" />
</p>

<h1 align="center">GigaChess</h1>

<p align="center">
  <strong>High-performance pure JavaScript/TypeScript chess library.</strong>
  <br>Native Board96 · Rust interoperability · high-throughput checked and trusted replay.<br>
  Full chess rules. Zero runtime dependencies. No WebAssembly.
</p>

<p align="center">
  <a href="https://github.com/itshak/gigachess/actions/workflows/ci.yml"><img src="https://github.com/itshak/gigachess/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="https://www.npmjs.com/package/gigachess"><img src="https://img.shields.io/npm/v/gigachess?style=flat-square&color=blue" alt="npm version"></a>
  <a href="https://bundlephobia.com/package/gigachess"><img src="https://img.shields.io/bundlephobia/minzip/gigachess?style=flat-square&color=emerald" alt="bundle size"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square" alt="License: MIT"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Strict-blue?style=flat-square" alt="TypeScript"></a>
</p>

---

## 0.8.0 development candidate

Native Board96 supports validated replay records, prepared starts, event and
logical-position projections, exact SEE, geometry and conservative reachability.
Designed for game databases, viewers, opening explorers, position analysis and
accessibility-focused chess apps.

[Migration and API examples](docs/MIGRATION-v0.8.0.md) ·
[Qualification evidence](openspec/changes/port-rust-native-replay-performance/implementation-progress.md).
This branch is unpublished. On one million real source records (67.5 million
plies), checked endpoint replay achieved 1.16× and trusted endpoint replay
2.20–2.34× throughput versus published 0.7.1. Certified position observation
achieved 14.33–17.31× versus the candidate's full-snapshot control (same logical
output; admission excluded; three measured blocks).

![Certified logical-position observation](assets/benchmark-080-projection.svg)

[Complete candidate benchmark tables, including losses and methodology](docs/BENCHMARKS-v0.8.0.md).
The historical 0.6.0 tables below are not 0.8.0 measurements. Final engineering
acceptance is pending.

## Measured performance

In the historical 0.6.0 measurements, GigaChess leads every supported pure-JS workload in our independent
Linux and Windows benchmark matrix, including move generation, notation,
FEN, game replay and perft. It is built for chess applications, interactive
boards, analysis tools and high-throughput game databases.

| Benchmark | vs chess.js | vs chessops |
|---|---:|---:|
| Mixed-position perft | **132–164×** | **7.8–9.9×** |
| Starting-position perft (depth 5) | **80–104×** | **9.6–13.4×** |
| SAN move lists | **7.4–8.1×** | **2.7–3.1×** |
| FEN round trip | **4.3–6.3×** | **3.0–3.8×** |

Throughput ratios across five tested Node.js configurations; higher is better.
Perft measures legal move-tree traversal, not AI search strength.
[Full results, all competitors and methodology](#performance-comparisons-060).

- **Pure TypeScript, zero runtime dependencies:** no WASM, native binaries or compilation step to begin playing.
- **Complete chess rules:** standard chess, Chess960, SAN, UCI, FEN, PGN and annotated study trees.
- **Developer-friendly:** chess.js and chessops-style interfaces over the same engine, plus a high-throughput stateful Board API.
- **Compact and correct:** independent packed 16-bit moves, checked replay, incremental Polyglot hashes, FIDE repetition keys and reversible moves.
- **MIT licensed:** use in open-source or commercial projects.

### GigaChess 0.7.0 — shared native Board96

Version 0.7.0 replaces the old native API with a single directly
operated **96-byte Board96** payload matching the GigaChess Rust
Board96 v1 little-endian interchange format. JavaScript object overhead is additional.
There is no legacy playable fallback. The chess.js and chessops-style
interfaces also use Board96 for play.

Across ten independently tested Node 22/24 configurations (Linux and
Windows x64/ARM64, macOS ARM64), 0.7.0 improves median throughput
versus npm 0.6.0 by 1.84× for checked replay, 1.67× for trusted replay,
2.08× for SAN and 1.29× for make/undo. FEN parsing and some clone/perft
lanes remain slower; see the full ranges, not just the wins.

[0.7.0 benchmark and correctness evidence](bench/results/native-board96-round4/REPORT.md) ·
[Migration guide](docs/MIGRATION-v0.7.0.md)

### Optimized pure-JavaScript Board

The optional `gigachess/fast` entry delivers an independently minified ESM
Board with the same public rules and move encoding. Load the compact attack
and hash tables for peak throughput:

~~~ts
import { Board, ensureMagicTablesLoaded, ensureZobristLoaded } from "gigachess/fast";
await Promise.all([ensureMagicTablesLoaded(), ensureZobristLoaded()]);
const board = Board.fromFen();
~~~

Import the table-loading hooks from the SAME /fast entry: the ordinary
/core module has separate module-local caches. Specialized perft uses its
own reversible, clock-independent internal move path; makeMove/unmakeMove
still fully maintain Zobrist, castling, clocks, and move validation.
Both entry points work without awaiting attack tables; the synchronous fallback is exact. Await hash readiness before using Polyglot keys.

## 📦 Installation

The current npm release is **0.7.1**. The historical 0.6.0 comparisons and
0.7.0 Board96 qualification below are version-specific, not new measurements
of 0.7.1.

```bash
npm install gigachess
```

---

## 🚀 Quick Start

```ts
import { Board } from "gigachess";

// Initialize starting position
const board = Board.fromFen();

// Parse SAN and execute a legal move
const move = board.parseSan("e4");
if (move === null) throw new Error("Illegal move");
const undo = board.clone();
board.makeMove(move, undo);

console.log(board.toFen());    // 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
console.log(board.inCheck());  // false

// Instant O(1) reversible unmake
board.unmakeMove(undo);
console.log(board.toFen());    // startpos restored
```

---

## Performance comparisons (0.6.0)

![GigaChess benchmark comparison](./assets/benchmark-comparison.png)

Minimum GigaChess throughput advantage over each competitor across five Linux/Windows Node.js configurations. The strongest tested pure-JS competitor, drumevp, is also included: GigaChess is 2.33–3.73× faster in the separate direct move-generation comparison. See the [full benchmark report](docs/BENCHMARKS.md) for ranges, exact workloads, pinned versions and raw measurements.

| Workload | chess.js 1.4.0 | chessops 0.15.1 | drumevp 1.3.2 | drumevp source | GigaChess 0.5.0 |
|---|---:|---:|---:|---:|---:|
| Native move list | 1,706.09× | 5.09× | 2.83× | 2.79× | 3.45× |
| Normalized UCI list | 309.80× | 1.69× | 1.43× | 1.35× | 1.49× |
| SAN list | 7.44× | 2.72× | — | — | 1.28× |
| FEN round trip | 4.34× | 3.00× | 1.56× | — | 1.51× |
| Validated UCI replay | 358.57× | 3.70× | 5.22× | — | 4.71× |
| Start perft d5 | 79.75× | 9.57× | 1.80× | 1.81× | 4.26× |
| Kiwipete perft d4 | 103.78× | 9.11× | 1.76× | 1.75× | 4.75× |
| Endgame perft d5 | 45.86× | 7.60× | 1.35× | 1.37× | 4.79× |
| Promotion perft d4 | 90.96× | 8.71× | 1.64× | 1.65× | 4.39× |
| Mixed perft d3 | 132.10× | 7.83× | 1.66× | 1.63× | 3.57× |

The native list workload uses each library's public return type (chess.js produces verbose move objects); normalized UCI and SAN are separate. — means unsupported/not measured. 20,000 positions, 300 validated games, exact move-set and SAN parity. Final Apple Silicon/browser performance remains unverified.

### WebAssembly comparison

UltraChess (Rust/WASM) is a separate runtime category, not part of the
pure-JS ranking. Its warm perft throughput is higher, while GigaChess leads
validated replay and offers synchronous first-use without WASM initialization.
See the [separate warm and cold-start comparisons](docs/BENCHMARKS.md#ultrachess-rustwebassembly-separate-category).

---

## 🔄 Drop-in `chess.js` Compatibility

For supported `chess.js` APIs, switch the import:

```ts
// Simply replace your import:
// import { Chess } from "chess.js";
import { Chess } from "gigachess/chessjs";

const chess = new Chess();
chess.move("e4");
chess.move("e5");
console.log(chess.fen());     // 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
console.log(chess.history()); // ['e4', 'e5']
```

---

## 💡 Common Recipes

### 1. Legal Move Generation
```ts
import { Board } from "gigachess";

const board = Board.fromFen();

// Visit an independently owned list (callbacks may reenter):
board.forEachLegalMove((move) => {
  console.log(board.toSan(move));
});

// Or write into a reusable caller-owned buffer without list allocation:
const buffer = new Uint16Array(256);
const count = board.legalMovesInto(buffer);
```

### 2. Game State & Terminal Checks
```ts
const board = Board.fromFen();

board.inCheck();               // false
board.isCheckmate();           // false
board.isStalemate();           // false
board.isSeventyFiveMoveDraw(); // false
board.isInsufficientMaterial();// false
board.turn;                    // 0 = Black, 1 = White
```

### 3. Incremental Polyglot Zobrist Hashing
```ts
import { Board, ensureZobristLoaded } from "gigachess";

// The compact Zobrist data is loaded on demand; no wait is needed for normal
// movegen, but await readiness before asking for a meaningful position key.
await ensureZobristLoaded();
const board = Board.fromFen();

// Fast 64-bit Polyglot key updated in O(1) during moves:
const hash = board.zobrist(); // { lo: number, hi: number }
console.log(board.zobristHex()); // "463b96181691fc9c"

// FIDE repetition equivalence ignores en-passant when the capture is illegal.
// Polyglot hashing intentionally retains its pseudo-legal EP rule; don't
// substitute the repetition key in opening-book or interoperable database keys.
const fideKey = board.repetitionKeyHex();
```

### 4. Chess960 (Fischer Random)
```ts
import { Board } from "gigachess";

// Load any of the 960 starting positions:
const board = Board.fromFen("rnqbbknr/pppppppp/8/8/8/8/PPPPPPPP/RNQBBKNR w KQkq - 0 1", true);
console.log(board.toFen());
```

### 5. Binary Move Stream Replay (`moves2`)
```ts
import { Board } from "gigachess";

// Replay full games from compact 16-bit buffers:
const moves = new Uint16Array([ /* packed 16-bit moves */ ]);
const board = Board.fromMoves2Trusted(moves); // trusted, already-validated data

// Files, network input and imported bytes should use the checked API:
const safeBoard = Board.fromMoves2Checked(moves);
// It rejects illegal moves (and truncated byte words) rather than mutating
// the board into an invalid position. Little-endian Uint8Array views with an
// odd byte offset are supported, too.
```

---

## 🔬 Under the Hood: Why GigaChess is Fast

1. **In-Place Bitboard Mutation**: Unlike engines that clone full state on every move, `Board` mutates bitboards in-place and uses a caller-owned Board96 snapshot for instant $O(1)$ rollback.
2. **32-bit integer pairs**: Bitboards use unsigned low/high words and typed lookup tables, avoiding BigInt arithmetic in hot move-generation loops.
3. **Stockfish Single-Pass Pin Analysis (`CheckContext`)**: Checkers and pin lines are computed once per position, turning legal move validation into fast bitwise intersections.
4. **Compact packed moves**: Independent Uint16Array results and caller-owned buffer APIs reduce allocation; no internal move-list cache.
5. **Compact sliding tables and perft state**: Split-half occupancy lookups, exact cold ray fallback, and independent compact perft state.
6. **Reusable canonical initial position**: Independent mutable state per board, plus less allocation in FEN and SAN hot paths.

---

## Related chess libraries

Building a full-stack chess application? Run GigaChess locally in the browser for responsive interaction, use the Rust implementation for backend replay and processing, and add the React board or native database reader when needed.

| Project | Use it for |
|---|---|
| **GigaChess JS/TS (this library)** | Pure JavaScript/TypeScript chess rules, move generation and game replay in browsers or Node.js |
| [GigaChess Rust](https://github.com/itshak/gigachess-rs) | Native chess rules, legal move generation and high-throughput game replay |
| [GigaBoard](https://github.com/itshak/gigaboard) | Accessible, high-performance React chessboard UI |
| [CBVault](https://github.com/itshak/cbvault) | Read ChessBase databases and opening books, search games and export PGN |

Board96 v1 is a canonical 96-byte little-endian position format shared by GigaChess JS/TS and Rust, alongside the 16-bit `moves2` encoding. A web or desktop frontend and a Rust backend can exchange compatible positions using the checked binary codecs instead of repeatedly formatting and parsing FEN. This is a wire-format contract, not a guarantee about JavaScript object size, native memory layout, network latency or compatibility with older releases.

All four projects are MIT-licensed and separately distributed. You do not need to adopt the entire stack; each package brings only its own dependencies.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and testing. Bug reports with a FEN, move sequence, expected result and package version are particularly useful. For performance changes, include reproducible benchmark evidence.

## 📜 License

MIT © [Itshak](https://github.com/itshak) & [GigaChess Contributors](https://github.com/itshak/gigachess/graphs/contributors).

---

## Cross-language correctness and maintenance

The pure-TypeScript engine and [gigachess-rs](https://github.com/itshak/gigachess-rs)
are separate implementations. JavaScript has **no WebAssembly startup or
runtime dependency**. Both share the canonical 96-byte Board96 v1 binary format and 16-bit moves2, king-to-rook
castling, null sentinel `0xffff`, Polyglot vectors and Chess960 rook-file hash
seed. See the [mirrored core contract](openspec/changes/compact-core-rust-parity-v0.7.0/specs/mirrored-core-contract/spec.md)
and the shared `tests/position-keys-v1.tsv` / `tests/moves2-v1.tsv` fixtures.

Benchmark numbers above describe specific workloads on specific hardware; they
are not a universal ranking across every JavaScript/WASM chess engine. For an
apples-to-apples pure TypeScript comparison and planned performance experiments,
see the [maintenance research](docs/research/superseded-openspec/dual-engine-hardening-20261123/research.md).

## ForcePly ecosystem

[ForcePly](https://github.com/forceply) develops interoperable chess infrastructure:
[GigaChess Rust](https://github.com/itshak/gigachess-rs) and
[TypeScript](https://github.com/itshak/gigachess) provide chess rules and compact board representations;
[ChessDB](https://github.com/forceply/chessdb) defines shared database contracts;
[CBVault](https://github.com/itshak/cbvault), [PlyByte](https://github.com/forceply/plybyte)
and [ScidVault](https://github.com/forceply/scidvault) provide native database implementations
at their respective published or development stages.
[PlyBridge](https://github.com/itshak/plybridge) is a conversion application in development.
Each project has independent release and qualification criteria.
