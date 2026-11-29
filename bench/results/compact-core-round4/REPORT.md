# Round 4 — production TypeScript compact replay

Round 3 validated 88/96B checked replay and reversible workspace on all
10 Node configurations and the three browser pilots. The 88B finalist
is nearly tied with 96B and aligns more closely with Rust. This is not
an assertion of shared ABI or total JS object size.

## Implementation
- Internal src/compactReplay.ts owns 22 Uint32 words (88 bytes):
  six shared roles, two colors, checkers, Polyglot key, packed clocks,
  turn/rights/EP/kings; occupancy derived. No WASM, new dependencies
  or public exports. Empty-board rays shared with compact perft.
- Board.fromMoves2 uses it for >=32 plies; checked replay for >=16,
  selected from setup-inclusive local measurements. Short streams
  use reference. Thresholds are provisional pending independent CI.
- Standard positions only, lazy Zobrist ready, canonical mask partition,
  rights/EP, supported clocks and no promoted metadata. Fallback remains
  exact for Chess960, cold state, overflow, unusual roots and malformed
  trusted moves. Checked rejection also replays through the reference
  to preserve permissive behavior and exact first-error semantics.
- Buffer decoding is little endian even on a big-endian JS host.
- The original Board is materialized only on success. Existing bitboard
  references retained; public Undo/movegen/notation are unchanged.
  A transient 18-bit numeric write mask preserves the exact public raw
  signed/unsigned representation, including a cross-half quiet move
  that touches only destination color, role and occupancy. It is not
  part of the 88-byte typed payload, nor is that payload the whole Board.
  The expanded special-move tests caught and fixed this representation
  discrepancy before push. No approved public breaking change beyond
  the earlier explicit odd-byte stream rejection.

## Validation (local Node24 Linux x64)
- Build, typecheck, compact replay tests, 95 null cases, packed moves,
  initial-template ownership, maintenance regression and cold split32
  exhaustive occupancy tests passed during integration.
- 320 seeded/real games, 5,520 prefix full-state comparisons, 2,186
  confirmed eligible long-prefix dispatches; 8,192 malformed trusted/
  checked tail comparisons; 36 direct Rust-vector transitions; 524,288
  exhaustive checked packed-word comparisons over eight positions
  (136 accepted moves, all exact raw-state parity).
- Cold/late tables, null, both wire alignments, odd length, wide/overflow
  clocks, noncanonical rights/EP, atomic fallback and independent boards.
- Final production corpus: 256 pinned real games, 16,113 plies.
  Eight counterbalanced samples per lane; same full FEN and Polyglot
  key checked for actual npm v0.6.0, reference transition, public source
  candidate and fast bundle. Setup included, published baseline uses
  unbundled root; fast bundle comparison is explicitly cross-entry.
| Lane | Public production vs npm 0.6 | Fast bundle vs npm root 0.6 |
|---|---:|---:|
| Trusted full | 1.596x | 1.329x |
| Checked full | 2.586x | 2.065x |
| Trusted 32 ply | 1.288x | 1.092x |
| Checked 16 ply | 1.808x | 1.479x |
| Trusted 1 ply | 0.990x | 1.067x |
| Checked 1 ply | 1.095x | 1.228x |
Other lengths and raw samples in production.json. Short-run variation
and relative regressions remain possible: e.g. bundled trusted 8-ply
0.977x vs npm root, 0.740x vs current unbundled reference; independent
CI required, including like-for-like fast-bundle browser pilot.
No final overall speedup or fastest-library claim.

## CI
The Node matrix now tests actual integrated code (npm test, extended
movegen/perft, 24 quick gates, production-ab, seeded replay-ab, shared
mask perft research). Browser matrix repeats the v0.6.0 fast-to-fast
comparison. Historical experiment scripts and raw evidence remain in
the repository; reproduce their original controls at their pinned
round commits (Round 1 505b74b, Round 2 cc0c404, Round 3 c98767a).
Do not compare a historical mutation generator against the new
production dispatch and mislabel it as the old reference.

## Next work
Compact direct legal move generation, shared-mask perft and reversible
kernel integration are outstanding. The public Board still uses its
object layout for general mutation and movegen. The 88-byte core is
used internally only during eligible static replay. The PGN incremental
parser, competitors, Bun/Deno and full release gates remain outstanding.
No merge, version bump or publish yet.

## Independent production CI
Run 46268179635 (feef919): all ten Node configurations passed the complete
and extended suites, 24 quick gates and public-API A/B. Geometric means vs
published 0.6.0 root: trusted full 1.568x, checked full 1.887x, trusted 32-ply
1.378x, checked 32-ply 1.726x, checked 16-ply 1.495x. Each won 10/10.
Trusted single-ply 0.967x (min 0.797x, 5/10 wins); other short lanes
mostly improved. Do not hide outliers. Round 5 restores inline reference
loops, improves generic attacks and tests a fresh combined build.

Browser run 46268179619: 3/3 correctness passed. Pilot median ratios
for full checked replay Firefox 1.60x, WebKit 3.00x, Chromium 3.86x.
Movegen Firefox 1.00x, WebKit 0.875x, Chromium 0.717x. Short samples
were subject to coarse browser clocks and JIT effects; these are
unresolved performance observations, not proof of final regressions or
permission to discard them. Repeat with longer samples and warmup.
Raw artifacts archived in ci/ and browser-ci/.
