# AGENTS.md — GigaChess AI Agent Instructions

> This file is the canonical "README for AI agents" working on GigaChess.
> All AI coding assistants (Gemini, Claude, Cursor, Copilot, JetBrains AI) should read this file before making any changes.

---

## Project Overview

**GigaChess** is a high-performance, pure TypeScript chess engine and library.
It unifies native stateful `Board` performance, `chess.js` ergonomics, `chesstree` study trees, and Stockfish-level bitboard speed under a 100% permissive **MIT license**.

- **License:** MIT
- **Language:** TypeScript 5.8+ (strict mode, target ES2022)
- **Runtime:** Node.js >=22.5 / Browser (ESM)

---

## Architecture & Tech Stack

| Layer | Technology |
|---|---|
| **Native Board API** | High-performance stateful `Board` with in-place mutation & $O(1)$ `Undo` |
| **Bitboard Engine** | Zero-BigInt 32-bit integer pairs (`{ lo: uint32, hi: uint32 }`) |
| **Sliding Attacks** | Split-32 perfect hashes; compact intersected rook tables and Cartesian bishop tables, lazy-loaded `Uint32Array` |
| **Ray Queries** | Precomputed 4,096-entry $64 \times 64$ flat ray & between tables (`attacks.ts`) |
| **Move Generation** | Stockfish `CheckContext` (single-pass pin and check analysis) |
| **Position Hashing**| Incremental $O(1)$ 64-bit Polyglot Zobrist hashing (`zobrist.ts`) |
| **Move Compression**| 16-bit packed binary move streams (`packedMove.ts`, 2 bytes/ply) |
| **Variation Trees** | `chesstree` compatibility driver (`chesstree.ts`) |
| **Packaging** | ESM exports, TypeScript `.d.ts` declaration maps |

---

## Build & Test Commands

```bash
npm install              # Install dependencies
npm run build            # Compile TypeScript to dist/
npm run typecheck        # TypeScript strict typecheck (MUST pass)
npm test                 # Run all 165+ unit & parity test suites

# Real-World Workstation Benchmarks (24 Gates)
node --expose-gc bench/bench-real.mjs --quick   # Fast verification
node --expose-gc bench/bench-real.mjs           # Full 20-run median verification
```

---

## Project Constitution — ALWAYS Follow These Rules

### 1. Performance & Zero-BigInt Primacy
- **NEVER** use 64-bit `BigInt` for square sets in hot loops — JavaScript engines box `BigInt` on the heap.
- **ALWAYS** use 32-bit unsigned integer pairs `{ lo: number, hi: number }` with `>>> 0` bitwise arithmetic.
- **ALWAYS** run `node --expose-gc bench/bench-real.mjs --quick` before declaring performance changes complete. All 24 gates must remain green.

### 2. Exact Parity (Non-Negotiable)
- GigaChess maintains **100% exact parity** with `chess.js` on SAN/FEN/game state rules and `chessops` on legal movegen.
- Follow [ADR-021](openspec/adr/021-native-first-performance-versioning-and-shared-board.md): native API performance and architecture take precedence over pre-1.0 backward compatibility. Breaking native changes use a new minor before 1.0 and major afterwards; document migration for every release. Keep chess.js/chessops adapters separate. Run the complete test suite for all API or movegen changes.

### 3. License hygiene (MIT-compatible)
- GigaChess is released under MIT. **NEVER** copy GPL-only or restrictive
  third-party chess-library code or add GPL source to the runtime.
- MIT-compatible third-party implementation can be incorporated when it
  demonstrably improves performance **and** preserves chess-rule parity.
  Preserve original copyright/permission notices in any borrowed files,
  append source repository, pinned commit, scope and original license to
  THIRD_PARTY_NOTICES.md, and verify there are no added runtime dependencies.
- Bench competitors (including GPL chessops) may be used as independently
  installed oracles without copying their runtime implementation.

---

## Current JS candidate (Phase 22 EarlySAN)

Read `bench/results/js-phase22-final-2026-11-26.md` first; raw evidence
and summary are in `bench/results/js-phase22-final/`. The selected
implementation is Phase15 TargetFlat plus the canonical initial-position
template and SAN disambiguation simplification. The private template is
initialized on first ordinary Board construction, even arbitrary FEN.
Each instance owns its mutable data; no arbitrary FEN or move-list cache.
The original 4k mixed forced-GC gap is closed on all five tested
Linux/Windows configurations. Keep the template lifetime documented:
it avoids start-position reparsing and prevents observed V8 weak-code
invalidations. Mac validation remains deferred, not waived. Regenerate
both sliding blobs with `node bench/make-split32-tables.mjs` after build;
require byte-exact reproduction and exhaustive cold/loaded parity.
Do not restore the old Cartesian-product rook blob. Preserve results
for native, normalized, SAN, FEN, replay, perft and GC-sensitive lanes.
No unconditional fastest claim. The user authorized 0.6.0 publication; the tag workflow enforces build, correctness and npm verification. Final Mac/browser evidence remains deferred.

## JS performance release gate (2026-11-25)

Read these in order when improving movegen/perft:
- openspec/changes/compact-core-rust-parity-v0.7.0/{proposal.md,design.md,tasks.md}
- docs/research/superseded-openspec/js-movegen-competition-20261125/{proposal.md,design.md,tasks.md}
- bench/results/js-perft-phase4-unified-2026-11-25.md
- bench/results/js-perft-phase5-promotion-2026-11-25.md
- bench/results/js-phase3-experiments-2026-11-25.md
- THIRD_PARTY_NOTICES.md

The optional gigachess/fast entry uses esbuild to produce a separately
minified ESM bundle and lazy magic/Zobrist blobs. Import its table-loading
hooks from the same /fast entry; the ordinary build's module-local caches
are separate. Board.perft uses internal no-hash reversible moves; public
makeMove/unmakeMove must remain fully maintained and FIDE-correct.

Screen on the AI server, then use GitHub Actions for independent
public GigaChess cross-platform validation. Require npm test, frozen perft standard/Chess960/EP fixtures,
exact packed move-order fixtures, and independent chess.js replay/undo
parity before any performance claim. Compare nine or more alternating
rounds of equal-work source and **published** competitor npm package,
plus a paired old/new bundle A/B on start d5, Kiwipete d4,
promotion d4, endgame d5 and mixed corpus. A cached drumevp
move-list result is not comparable to freshly generated GigaChess moves.

Phase 22 EarlySAN beats both published and pinned source drumevp in
all supported independent matrix lanes and all five original direct
comparisons. It also beats published drumevp in the unprimed
initial-position-free control. See Phase22 for explicit regressions
relative to Phase15; Apple Silicon/browser validation is outstanding.
Do not claim unqualified "fastest chess library in JS/TS". Future releases require explicit authorization, correctness and measured performance evidence; 0.6.0 is authorized with deferred Mac/browser checks.

## Repository Map

```
gigachess/
├── src/                           # TypeScript source code
│   ├── chess.ts                   # Unified Super Chess class & core engine
│   ├── attacks.ts                 # Black Magic & 64x64 flat ray/between tables
│   ├── board.ts                   # Board representation & square operations
│   ├── squareSet.ts               # 32-bit pair SquareSet operations & BLSR
│   ├── fen.ts                     # Single-pass FEN scanner & serializer
│   ├── san.ts                     # SAN parser, maker, & disambiguation
│   ├── chesstree.ts               # Variation tree & recursive PGN engine
│   ├── zobrist.ts                 # Polyglot Zobrist hashing & key tables
│   ├── packedMove.ts              # 16-bit packed moves2 binary encoder
│   └── chessops/                  # Exact chessops compatibility module
├── bench/                         # Real-world benchmark harness & corpora
│   ├── suites/                    # Benchmark suites (sliding, perft, pgn, etc.)
│   └── data/                      # Pinned test corpora (PGN, EPD)
├── tests/                         # Unit and parity test suites
├── openspec/                      # OpenSpec specs, ADRs, and change history
└── dist/                          # Compiled production output
```

---

## Mirrored JS/Rust Rules Contract (MANDATORY)

The active OpenSpec change lives in
`openspec/changes/compact-core-rust-parity-v0.7.0/`. Read its proposal, design,
carry-forward and `specs/mirrored-core-contract/spec.md` before editing chess
rules, Chess960, FEN, SAN, repetition, hashing, or packed moves. Compare
its peer contract in `itshak/gigachess-rs` at v0.2.0. The golden fixtures are:

- JS `tests/position-keys-v1.tsv`, `tests/moves2-v1.tsv`
- Rust `tests/data/position-keys-v1.tsv`, `tests/data/moves2-v1.tsv`

Immutable cross-language conventions: a1=0; 16-bit `moves2`
`from | to<<6 | promo<<12`; promotions 0/1=N/2=B/3=R/4=Q; castling
encoded as **king source -> original rook square** (including Chess960);
null sentinel `0xffff` with SAN `--` and UCI `0000`; Polyglot/960 rook-file
hash vectors and deterministic seed `0x00C0_FFEE_DABA_D00D`.
Polyglot uses **pseudo-legal** en-passant reachability. FIDE repetition uses
**legal** en-passant, so use `repetitionKey()` for that different purpose.
Neither engine may silently redefine these contracts alone.

GigaChess JS must remain pure JS/TS, no required WASM import or startup wait.
Rust maintains its own optimized native implementation. Prefer the shared logical Board and benchmark Rust-shaped 96B native JS storage first per ADR-021; specialized perft algorithms may differ. Rust native Color is Black=0, White=1; current JS is the reverse. Explicit conversion is required until a joint binary contract is adopted.
All new rules require paired fixtures and independent parity verification.

### Phase 6 continuation
Read bench/results/js-phase6-2026-11-25.md and its raw JSON before further
work. The draft combined private EP/blocked-castle/direct-pin change
reproduces a large start-d5 gain across three runs, including a fixed-CPU
A/B and one direct published-drumevp win. Kiwipete and raw source movegen
remain deficits; mixed perft is a tie, not proof of fastest. Fixed-CPU
wall and CPU timing helps distinguish shared server scheduling noise.
The kingroles prototype is preserved as a patch, not production code:
targeted tests and one A/B passed, but full repeatability is outstanding.
Run the new independent leaf oracle and gameplay A/B; do not publish or merge.

### Phase 7 continuation
Read bench/results/js-phase7-2026-11-25.md and raw JSON. Standard
perft now uses a separate compact color-role state and per-ply buffers
when safe; public Board state is never modified by that fast path.
Do not weaken the fallback, exact castling/EP and independent tests.
Run test:perft:extended and both benchmark harnesses. Deep perft
now wins all five lanes across Node and Bun on one CPU, but the new
fair uncached public movegen lane still loses. No universal fastest
claim, no merge or npm publication yet.

### Phase 8 continuation
Read bench/results/js-phase8-2026-11-25.md and raw JSON. The draft now
includes the split-32 perfect-hash tables, cold nearest-blocker rays and
direct ordered standard legalMovesInto with guarded private output scratch.
Run test:movegen:extended, test:perft:extended, npm test, the official
pinned-runtime gates and both competitive harnesses. The main nine-round
comparison wins all comparable lanes, but the independent 4,000-position
uncached lane still trails and A/B regression measurements vary. Do not
claim unconditional superiority or merge/publish until resolved.
