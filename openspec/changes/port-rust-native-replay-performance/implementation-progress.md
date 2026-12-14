# Implementation checkpoint 2026-12-14

Branch: implementation/port-rust-native-replay-performance; proposal cacfbabcc71613af3d0be3098070cdc2e76cef62.
Environment: aiserver, debian, Node 24.13.0, npm 11.6.2; npm ci successful.
Registry package downloaded with matching SHA-512 integrity and gitHead 7be5db30c367956f2912944097f69100a3b887aa; A/A2 clean-install controls still outstanding.

- dd6a121: cherry-picked explicit variant source acce4f3 with attribution. Seven portable fixtures pass. This is not closure of task 2.1.
- 18cefeb: fixed raw moves2 framing truncation and unaligned byte-view rejection, confirmed before patch. Numeric words remain numeric; bytes decoded LE. Checked synchronous paths reject shared/resizable/detached buffers. New boundary test passes offsets 0–3, invalid framing, stable-buffer policy and adapter atomicity. Existing packed-move suite 25/25.
- c89d929: authoritative Chess960 PGN metadata in chesstree and native chess.js-style adapter, additive variant parameter on constructor/load/moves2. New variant import/PGN/variation/undo regression passes. Existing chesstree 59/59, chess.js parity 22/22 including 1049 sampled positions. Full Board96 fixture suite and actual downstream consumers still outstanding.
- Build succeeded after each patch. No performance claim or release authorization. No version bump. Worktree-local backups excluded from commits.

Open: strict SAN export, full correctness ledger and independent oracles; tree-only wrapper variant retention, chessops/setup and actual downstream metadata propagation; all primitive and replay work and paired cross-platform qualification. Do not mark composite OpenSpec tasks complete from partial evidence. No npm publish or merge.
