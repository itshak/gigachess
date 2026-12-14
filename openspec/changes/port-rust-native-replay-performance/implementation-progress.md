# Implementation checkpoint 2026-12-14

Branch: implementation/port-rust-native-replay-performance; proposal cacfbabcc71613af3d0be3098070cdc2e76cef62.
Environment: aiserver, debian, Node 24.13.0, npm 11.6.2; npm ci successful.
Registry package downloaded with matching SHA-512 integrity and gitHead 7be5db30c367956f2912944097f69100a3b887aa; A/A2 clean-install controls still outstanding.

- dd6a121: cherry-picked explicit variant source acce4f3 with attribution. Seven portable fixtures pass. This is not closure of task 2.1.
- 18cefeb: fixed raw moves2 framing truncation and unaligned byte-view rejection, confirmed before patch. Numeric words remain numeric; bytes decoded LE. Checked synchronous paths reject shared/resizable/detached buffers. New boundary test passes offsets 0–3, invalid framing, stable-buffer policy and adapter atomicity. Existing packed-move suite 25/25.
- c89d929: authoritative Chess960 PGN metadata in chesstree and native chess.js-style adapter, additive variant parameter on constructor/load/moves2. New variant import/PGN/variation/undo regression passes. Existing chesstree 59/59, chess.js parity 22/22 including 1049 sampled positions. Full Board96 fixture suite and actual downstream consumers still outstanding.
- Build succeeded after each patch. No performance claim or release authorization. No version bump. Worktree-local backups excluded from commits.

Open: strict SAN export, full correctness ledger and independent oracles; tree-only wrapper variant retention, chessops/setup and actual downstream metadata propagation; all primitive and replay work and paired cross-platform qualification. Do not mark composite OpenSpec tasks complete from partial evidence. No npm publish or merge.

## Round 2 — 2026-12-14

- Prior checkpoint beec564 completed GitHub Actions run 49363016796 successfully: both Node 22 and 24, build/typecheck/full configured tests/Board96/quick benchmark validation. Not a paired benchmark result.
- Source checkpoint f67338456653933d1f328eaf473bb94fe915fec3. Reproduced and fixed loss of the leading zero in PGN 0-0, and standalone tree export losing Chess960 identity. Tree root now optionally carries variant, native adapter emits it, and explicit/inferred Chess960 survives chessops setup/clone/play/reset with optional setup variant. Existing valid standard adapter outputs preserved by tests.
- Added strict database-only parseMovetextToMoves2 and moves2ToSanMovetext APIs, separate from the tolerant full-tree parser. Zero-based error index, framing, illegal complete word before incomplete tail, validation before SAN, result/numbering, nested-variation/comment/NAG handling, zero/undashed castling and Rust-tolerated origin hints covered. No full cross-language codec differential yet; Rust 76dab009 source was inspected. No optimization claim (new exporter still may render a suffix via a temporary board).
- GC050-001: white original and mirrored black from-check castling witnesses rejected by checked play, generator, SAN, replay, strict export and independent chessops; native logic already correct.
- GC050-002/003: seven malformed FEN witnesses rejected, valid noncapturable EP retained, pinned EP excluded from repetition; native logic already correct.
- GC050-004/005/006/007: raw framing fixed earlier, strict notation APIs and attached-token/malformed-delimiter tests now pass; shared corpus and full strict grammar differential outstanding.
- GC050-010 and 018: exhaustive 65,536 word comparisons at each of seven representative starts (458,752 total), matching independent chessops legal sets plus analysis pass policy. Full range/ownership/caches review still open.
- Local build and new strict-notation, variant-chessops, review-boundary tests passed; existing chessops Board96 differential 16,113 plies / 1,833 positions, chesstree parity 59/59, incremental PGN 3,678 chunk comparisons. Tests wired into npm test.
- Remaining: full independent review ledger closure, actual downstream app tests, Rust oracle 68K+ qualification, all new geometry/event/SEE/reachability primitives, native replay ablations and paired benchmarks. No merge, publication or task-box closure.

## Round 3 — 2026-12-14

- Round 2 checkpoint 0b4384b completed GitHub Actions run 49370317100 successfully on both Node 22 and 24, including typecheck, build, full configured tests, Board96 and quick benchmark checks.
- Primitive source checkpoint 640a7ffac3190e81018149f137211aaedd62a377. Additive checked/trusted move facts, native geometric attacker/defender queries, hypothetical occupancy, legal capture origins, role counts, between/line, absolute pins, x-rays, single-blocker relations and newly uncovered attacks/checkers. All masks/results owned; existing split32 attack tables reused.
- Exact move/square SEE and bounded threshold queries, both legal and geometric modes, nonnegative u16 custom material values and optional subsequent recaptures. Temporary split32 arrays only, not a second playable board representation. No-recapture early return in reply. Performance and allocation cost not yet qualified.
- ReachSignature and castling-rights proof follow strengthened Rust 1a65d477: aggregate promotion deficit, home pawns, pawn/men conservation and exact active rook origins; variant mismatch is not a castling proof. Target signature privately owned.
- Imported untouched shared fixtures from published Rust source 76dab009047e4e852b204f230fa4eb25ac49e82c:
  - move-event-v1.tsv SHA256 b4f7c84e040057feeba698398b2773dae1de035560932d8f4e8cc1e9a73de21e
  - native-geometry-v1.tsv SHA256 099818cb6750a0c4ef5993d4b9b12b6e25766d9c5b1954da497a0f101b53f5be
  - native-geometry-see-v1.tsv SHA256 e7dc6cb87d5cec4b3b4c6b78f8a8daf6031f349cbd461b960217c82596e20f74
- Local Node 24 build and both new suites passed. Native primitives: 1950 move-event cases (including root/core/fast shared vectors), 18 shared geometry cases, 7680 independent coordinate attacker/occupancy comparisons, 8192 line/between comparisons, 1320 ancestor-descendant non-pruning checks. SEE: 54 shared mode/entry-point cases, 2116 exact move scores, 15672 threshold checks, 1658 square scores against independent unpruned array oracle, cold/warm and custom material values. New suites included in npm test.
- Limitations: no direct large Rust differential or actual consumer qualification yet; no paired performance measurements. SEE and reachability implementation prioritizes correctness; additional allocation and code-size effects need screening (fast bundle locally 51.8 KiB vs previous 43.5 KiB, uncompressed esbuild reporting). No claim of speed improvement. All composite tasks remain open until evidence gates met. Next: owned admission and replay-scope experiments, equivalent-work benchmark baseline, and remaining independent correctness receipts.
