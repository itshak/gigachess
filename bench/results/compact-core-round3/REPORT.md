# Round 3: compact checked replay and reversible transition

Reference: existing Round 2 Board, unchanged public runtime.
All new core variants are research-only, not bundled or exported.
Round 2 CI 46262749069: 10/10 succeeded. Raw artifacts preserved.

## Compact checked replay
Two independent targeted legality paths: pseudo-legal geometry and
post-move attack probe, or fast acceptance for an unchecked non-king,
non-EP move whose origin is not aligned with the king. Other paths still
perform exact king safety checks. Castling tests transit and destination.
Root validation falls back for noncanonical rights/EP, unsupported
geometry, clocks, promoted metadata (smaller layouts), Chess960 and
unavailable hash tables. First illegal ply is reported.
Eight standard positions x 65,536 words (524,288 distinct comparisons
per path/layout; six combinations), covering castling, double check,
promotion, pinned en passant, and null. 22,429 seeded/real-game plies
validated per-ply against the full reference state and both legality paths.
Local Node24 Linux x64, 14 counterbalanced samples per lane:
| Layout | Checked real games | Checked seeded games |
|---|---:|---:|
| 104B full attack | 2.030x | 1.882x |
| 96B full attack | 2.081x | 2.159x |
| 88B full attack | 2.100x | 1.894x |
| 104B fast guard | 2.162x | 2.204x |
| 96B fast guard | 2.225x | 2.297x |
| 88B fast guard | 2.181x | 2.146x |

## Reversible mutation
Depth-indexed caller-owned arena, no global scratch. Compare saved
payload with precreated subarray views, scalar restoration loop, and
delta that restores bitboards plus previous hash/checkers/clocks/rights/
promoted metadata. Exact restoration of all words and full reference
states on 16,113 real plies, 18 standard shared vectors, null and
independent workspace isolation. Nine variants; 20 counterbalanced
samples per lane. Timing includes two public state materializations per
game; workspace allocation is amortized across games.
| Layout | Copy-view bytes / speedup | Copy-loop speedup | Delta bytes / speedup |
|---|---:|---:|---:|
| 104B | 104 / 1.585x | 1.457x | 44 / 1.255x |
| 96B | 96 / 1.637x | 1.500x | 36 / 1.310x |
| 88B | 88 / 1.621x | 1.511x | 28 / 1.328x |
Copy is faster locally; delta is smaller. No final selection before CI.
Public Undo remains independently allocated and unchanged.

## Browser pilot
Pinned Playwright 1.65.1, Chromium/Firefox/WebKit on Linux CI. Actual
published v0.6.0 fast bundle vs branch fast bundle; three fresh contexts
per side in alternating order. Cold import and first move list, warmed
generation/SAN/FEN/replay, perft correctness, and fixed per-frame chess
work plus DOM mutation/layout. Report frame intervals, CPU durations,
and supported Long Tasks API observations (null means unsupported).
Not an actual hardware accessibility/UI test. Local syntax checked,
no browsers installed on disk-constrained aiserver. Results pending.

## Remaining blockers
Checked prototype assumes canonical standard positions; permissive
fallback and public raw bitboard representation still need boundary
validation before production dispatch. Rust/JS shared logical state is
not a shared native ABI. Next: integrate selected checked/trusted kernel
in TypeScript behind proven eligibility, test public raw-reference
semantics and cold path, then extend compact move generation and perft.
Browser smoke is not a full final browser release acceptance, and Bun/
Deno, competitors, PGN incremental parser remain outstanding.
