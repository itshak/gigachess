<p align="center">
  <img src="./assets/logo.png" width="220" alt="GigaChess Logo" />
</p>

<h1 align="center">GigaChess</h1>

<p align="center">
  <strong>One of the fastest pure JavaScript/TypeScript chess libraries.</strong>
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

## GigaChess 0.8.0

**Pure TypeScript, immediate synchronous first use, and high-throughput chess replay — without WebAssembly.**

Native Board96 supports validated replay records, prepared starts, event and
logical-position projections, exact SEE, geometry and conservative reachability.
Designed for game databases, viewers, opening explorers, position analysis and
accessibility-focused chess apps.

[Migration and API examples](docs/MIGRATION-v0.8.0.md) ·
[Complete benchmark evidence](docs/BENCHMARKS-v0.8.0.md).

### Fast startup, even against Rust/WASM

Fresh local Node 24.13.0 processes on Linux x64 (24 samples per entry,
local package files; process launch and network transfers excluded):

| Time to first legal-move list | Median |
|---|---:|
| GigaChess /fast, synchronous fallback | **12.04 ms** |
| GigaChess root, synchronous fallback | 26.20 ms |
| GigaChess /fast, attack and hash tables loaded | 56.95 ms |
| UltraChess 1.4.0 inline WASM | 587.74 ms |
| UltraChess 1.4.0 default WASM | 591.67 ms |

On this host, the fast entry produced its first list about 49× sooner
than UltraChess; with both optional tables loaded, about 10× sooner.
This is time to usable output, not import time alone or a universal
browser/network latency claim. Warm WASM perft and move generation can
be much faster. See [all warm and cold results](docs/BENCHMARKS-v0.8.0.md#rustwebassembly-comparison).
Across five hosted Linux/Windows/macOS configurations, the first legal list arrived 28.36–59.79× sooner than either UltraChess entry.

### Real-game replay

On one million real source records (67.5 million plies), the final 0.8.0
qualification achieved 1.18–1.20× checked and 1.95–2.31× trusted endpoint
throughput versus published 0.7.1. Certified position observation achieved
14.54–19.02× versus the candidate's full-snapshot control (same logical
output; admission excluded; three measured blocks).

![Round 17 certified logical-position observation](assets/benchmark-080-projection.svg)

### Measured pure-JavaScript performance

Fresh final 0.8.0 qualification, five Node 24 configurations
(Linux x64/ARM64, Windows x64/ARM64, macOS ARM64). Higher is better;
ranges include slower configurations. Output representations differ for
native move lists and are not directly equivalent.

| Workload | chess.js 1.4.0 | chessops 0.15.1 | drumevp 1.3.2 |
|---|---:|---:|---:|
| Native move list (API-specific output) | 91.86–208.91× | 2.21–2.55× | 6.51–11.37× |
| FEN round trip | 4.36–18.33× | — | 2.76–6.42× |
| Validated UCI replay | 343.09–469.96× | — | 8.18–9.74× |
| Mixed perft | — | 5.54–13.16× | 1.76–3.69× |
| Starting-position perft d4 | — | 10.23–13.87× | 1.89–2.18× |

Cached drumevp move-list retrieval is faster than fresh generation;
some endgame/promotion perft and existing-primitive comparisons also lose. No claim
of universal nonregression. See the [full results and limitations](docs/BENCHMARKS-v0.8.0.md).
Final refresh: 6/6 jobs and 120/120 official gates passed.

- **Pure TypeScript, zero runtime dependencies:** no WASM or native binaries.
- **Complete chess rules:** standard chess, Chess960, SAN, UCI, FEN, PGN and annotated study trees.
- **Developer-friendly:** chess.js and chessops-style interfaces over the same engine, plus a high-throughput stateful Board API.
- **Compact and correct:** packed 16-bit moves, checked replay, incremental Polyglot hashes, FIDE repetition keys and reversible moves.
- **MIT licensed:** open-source or commercial use.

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

Install the current release from npm. This README documents version 0.8.0; older benchmark reports remain version-specific.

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

## Performance comparisons

[Full GigaChess 0.8.0 report](docs/BENCHMARKS-v0.8.0.md) includes
the pure-JavaScript peer comparisons, separate Rust/WASM results,
methodology, negative results and raw evidence. Historical 0.6.0
comparisons remain available in [the historical report](docs/BENCHMARKS.md)
and are not presented as current measurements.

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
