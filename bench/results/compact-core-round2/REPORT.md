# Compact core round 2 — isolated mutation and mutable layouts

Reference: Round 1 (505b74b), successful 10-runner CI 46260174515.
Runtime additionally rejects odd byte streams in trusted replay, matching
checked replay and the OpenSpec wire contract. No change to valid input API.

## Role-known mutation variants
Generated isolated JS variants preserve the compiled module graph and
compare quiet XOR, quiet+capture XOR, reuse of the validated role, and the
combination. Only static replay uses the experimental XOR path; reversible
public mutation retains its prior behavior. Full-state comparison on
11,174 seeded plies plus 19 fixed Rust vectors and final checked/trusted
replay. Local combined checked replay 1.111x; quiet XOR trusted 1.069x.
Variants not selected yet: measure independently on all 10 runners.

## Mutable live-view feasibility
Typed 64B/80B masks, flat scalar bank, slab arena and object control use
the real Board mutation, undo, movegen, FEN and clone-construction paths.
2,304 plies per variant plus exact ordered moves and undo restoration;
live refs across loadFen/copyFrom and independent arena slots verified.
The wrappers preserve normalized chess state but change raw signedness
or enumeration shape. They do not solve the public API compatibility issue.
Local make/undo/clone performance regressed severely (typed64-i make
0.658x, typed64-u 0.456x, flat64 0.184x). Arena retained ~893 bytes vs
~1089 for object; insufficient benefit for overhead. Reject these wrapper
designs as production candidates unless independent evidence overturns
the result. Do not interpret 64B as total board memory.

## Direct compact full-state trusted replay
Research kernel uses six role and two color masks directly in a typed
payload, derives occupancy, keeps cached checkers and Polyglot key,
updates king/turn/rights/clocks/EP, applies captures, promotion, standard
castling and null. Compare 104/96/88B with unconditional slider attacks
and empty-ray guards. 96/88B fall back on promoted metadata; 88B also falls
back on nonrepresentable clocks and 16-bit overflow. Unsupported Chess960
and noncanonical starts fall back to the reference; input is legal trusted
standard words only, not a checked decoder. No production API exposed.
Boundary conversion to full Board is included in throughput measurements.
Per-ply state verified for 10,742 seeded and 16,113 actual-game plies, all
19 shared Rust rows (including Chess960 fallback), null and wide/overflow
clocks. Full-state comparison normalizes signed bitboard values via
toPosition; raw mutable alias compatibility is not proven by this test.

Local Node24 Linux x64, shared host, 14 counterbalanced samples per lane.
| Candidate | Seeded speedup vs Round 1 | Real-game speedup |
|---|---:|---:|
| 104B | 1.487 | 1.157 |
| 96B | 1.514 | 1.106 |
| 88B | 1.354 | 1.306 |
| 104B guarded | 1.640 | 1.440 |
| 96B guarded | 2.361 | 1.477 |
| 88B guarded | 1.725 | 1.538 |

The sampled 96B seeded result has significant dispersion; do not market
a single-host maximum. See raw JSON. Independent CI determines selection.

Real game corpus: exact first 256 games from pinned Lichess CC0 January
2013 compressed corpus (SHA256 aa40b3671fa3cf1072eb182892cd90b0e1e003a4a5943492f64b77e7f3fd1635).
Extract with zstd -dc, retaining bytes before the 257th [Event header.
Fixture bench/compact-core/real-256.pgn SHA256
e09e06dddab502d7607ffe5d109267c093a9cfa8888ee52bad464f2930707f36.
All games parsed, 0 empty. Bounded fixture avoids host-dependent Zstd
concatenated/skippable-frame streaming support and repeated decompression.

## Next steps
CI all 10 configurations with full/extended correctness and official gates
on the actual source. The experimental direct core is not yet a production
Board or checked replay path: add compact targeted legality, robust
permissive-state validation, special-move guard checks, endian/byte stream,
cold-table behavior, ownership and full Rust contract. Combine measured
winners, then integrate selected kernel without a public API break.
Browser/UI and competing engines remain outstanding; do not publish.

## Independent CI completed
Run 46262749069, exact commit cc0c40431f89f81ced8d08c4d7a18c281c4e6db0:
all 10 configurations passed full and extended tests, quick gates and
experimental comparisons. Raw artifacts preserved in ci/.
Guarded direct replay geometric means vs Round 1 (all win 10/10):
104B 1.648x seeded / 1.431x real; 96B 1.772x / 1.520x;
88B 1.772x / 1.519x. Minimum real speedup for 88B 1.261x, 96B 1.233x.
88/96 are effectively tied; both remain finalists for direct kernels.
Combined object XOR+known role checked 1.091x (9/10 wins), but trusted
1.051x with a 0.781x outlier and public makeMove 0.966x, min 0.724x.
Do not integrate that object combination wholesale. Direct kernels have
substantially stronger and more consistent gains.
