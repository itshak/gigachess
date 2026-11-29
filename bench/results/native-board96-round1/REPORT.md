# Native Board96 initial implementation and selection evidence

Status: development candidate, not release acceptance. Rust-shaped 24-word storage is directly operated; the previous root engine remains the independent control during selection and adapter migration. No conversion to legacy Board on the native hot path. The 96-byte binary contract excludes the JS object and its bookkeeping.

## Correctness

- 19 shared before/after golden vectors, SHA256 `28f22d9e08aed6a758ae8e57a18a2f2598100464d158bab342fa3faf375e7b36`.
- 16,113 real-game plies with legal-set, FEN and hash equality; 2,302 SAN samples; 262,144 exhaustive packed-word checks.
- All 960 starting backranks; 2,880 roots, 67,110 reversible transitions, 3,822 castles. Independent Rust oracle checked all legal moves and null where legal on 5,362 roots, including 2,482 generated adversarial roots, with byte-identical results.
- Six deep reference perft workloads total 593,631,134 nodes, exact restoration; binary corruption, unaligned slices, cold tables and clock saturation tested.

## Local paired evidence (Node 24 Linux x64)

Ratios below are control/candidate elapsed time (higher is better), from eight balanced samples on 1,600 positions and pinned games. Raw initial iterations and final samples are retained. FEN parsing on the candidate includes stricter playable-position validation; valid workload inputs and outputs match. Memory sample uses 32,768 independently owned clones after GC; JS heap and ArrayBuffer accounting are reported separately.

| Workload | vs npm 0.6.0 | vs prior optimized RC |
| --- | ---: | ---: |
| Clone | 1.037 | 0.921 |
| Make/undo | 1.396 | 1.487 |
| Caller-buffer movegen | 1.092 | 1.077 |
| Owned-list movegen | 0.965 | 0.933 |
| SAN | 2.324 | 1.348 |
| FEN rendering | 1.055 | 1.066 |
| FEN parsing | 0.715 | 0.625 |
| Trusted replay | 1.523 | 0.951 |
| Checked replay | 2.525 | 0.902 |
| Perft | 1.050 | 0.938 |
| Parse boundary | 0.970 | 0.876 |

Measured candidate heap about 248 B and ArrayBuffer 96 B per board, compared with about 1,082 B heap for the old representation. This is not a claim that the JS object itself occupies only 96 bytes. Binary decode about 1.56–1.73 us and encode 0.56–0.66 us in these samples. No universal fastest-library claim from this evidence.

## Remaining gates

Investigate FEN/replay/owned-list/clone/perft regressions against RC, direct alternative layouts, undo/arena/visitor experiments, cold and independent runner/browser measurements. Replace native root only after selection, migrate chess.js/chessops/chesstree adapters, real GigaBoard/BlindBase/CBVault consumers, run complete release and packaging gates. Temporary `gigachess/native96` is development-only, not a promised final API. Rust native test fixture carrying an impossible kingside castling right after a promoted queen replaced its rook was corrected; 60 Rust library tests subsequently passed locally. Cross-platform rerun is required.
