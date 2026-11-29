# Round 1 — compact core / Rust parity (preliminary)
Pinned JS v0.6.0 source tag 0f31de417be01b0764f8f2bd9478c20d24983609, proposal base 1985c99c208f85d5eca484c5b6ab5923f507c326, same board.ts SHA256
068faa04ab88a189154b48576c51687d3071e592d74c3ba613e2c19d4c06ab1d.
Published npm integrity sha512-0cBWvsB9/KbwP7YRewxcZ8POVCtrUQF4iOZD8J+3/l3/qpm6gmPsgWkStxECls01Qmgh665wx/mJSSFkrPT+tQ==.
Rust v0.2.0 resolved commit e95637db2fa7981a3e094c806b36b954278705a1.
Shared 19-row Rust replay fixture SHA256 dc8ccf43553b33504fb80ab0b84de7b245408792dd74dc4d74a719a7aa089d4d.

## Changes
- Private transition skips undo snapshot creation for static trusted/checked
  replay, including null. Public make/unmake retains its previous contract.
- Checked packed replay rejects reserved promo bits, wrong-color source,
  missing/extra promotion, and reports first illegal ply. Known-role legality
  bypasses Move decoding and duplicate piece lookup, using existing legality
  rules. No wire-format or exported API change.
- Shared Rust replay vectors plus 262,144 packed words on four representative
  boards, normalized standard castle forms, unaligned bytes and null tests.
- Research-only 64-byte role+color perft bitboards (two variants), and
  104/96/88-byte typed-array snapshot codecs (signed and unsigned).
  Snapshots are not mutable Board implementations. Sidecars preserve
  exceptional clocks, rights, occupancy and promoted metadata. No selection
  of a runtime board layout yet.

## Preliminary local data
Node 24.13.0, Linux x64 Xeon E5-1620 v2; shared host, other jobs active.
Replay measured eight counterbalanced rounds against the actual npm package,
96 seeded games / 9,217 plies, matched final FEN and Polyglot output.
First variant: 1.057x trusted, 0.910x checked, 0.968x makeMove.
Known-role variant: 1.058x trusted, 1.126x checked, 1.017x makeMove.
Current variant including null undo avoidance: 1.078x trusted, 1.187x checked,
0.974x makeMove. Raw samples retained; results need independent CI repeat.
Perft 276/276 depth-three boards match existing compact kernel; simple and
hoisted variants trade wins and losses, not production candidates yet.
Snapshot roundtrip: 512 ordinary and four edge states, all six variants;
isolated GC retained-pool measurement on 32,768 snapshots. Approximate
heap bytes/object: Board 1,106; typed snapshot 251–252 plus 88–104 bytes
ArrayBuffer payload. Not equivalent functionality; headers/sidecars measured
separately. No sidecars in this particular ordinary sample.
See JSON for raw measurements. No performance claim from payload size alone.

## Validation and next tasks
Full npm test passed on the first replay variant; after known-role and null
refinement the new replay suite and all 95 null tests passed. Official
quick run timed out at 120s after 804/804 perft comparisons; NOT a full
24-gate pass. Exact combined source and full/extended suites, gates and
these three experiment suites are scheduled by the new ten-job CI workflow.
No mac/browser results yet. OpenSpec stays active; do not mark acceptance
or release complete. Next: live-view compact Board candidates and scalar/
arena layouts, role-known XOR, real-game replay, isolated mutation/perft
rounds, remaining geometry/notation/parsing work, independent oracles,
browser UI lanes and combined selection.

## Completed independent CI (2026-11-29)
Run 46260174515, exact commit 505b74bce486be781e1fed5994e0cc47fe7b9c9d:
10/10 jobs successful, full/extended correctness and quick gates passed on
Linux x64/ARM64, Windows x64/ARM64, and macOS Apple Silicon (Node 22/24).
Raw artifacts mirrored under ci/. Trusted replay improved on every runner;
checked replay ranged 0.925x to 1.165x, with both macOS results below 1.0.
Initial shared perft kernel lost on all hosts; hoisted variant was close to
parity (mixed 0.967–1.044x), not automatically selected. See Round 2.
