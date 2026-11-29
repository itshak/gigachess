## 1. Freeze evidence and joint contract
- [ ] 1.1 Pin Rust v0.2.0, npm 0.6.0, RC d8a9e05 and peer builds; verify previous artifacts and baseline outputs.
- [ ] 1.2 Reconcile prior-candidate tasks and port inventory; retain negative results and classify every outstanding hypothesis as test/reject/defer with rationale.
- [x] 1.3 Agree Board96 v1 offsets, LE, sentinels, absent rights, cache validity, clock overflow and editor/setup policy with Rust; assert matching fixture digest.
- [x] 1.4 Inventory all native signatures, Color uses, mutable fields, aliases, functional Position users, adapters, package exports and actual downstream lockfiles; specify migration.

## 2. Native Board implementation and selection
- [x] 2.1 Implement directly operated Rust-shaped 96B candidate with six roles, Black/White occupancy, full metadata and caches; no legacy wrappers.
- [ ] 2.2 Compare direct typed, scalar, 88/96/104B and relevant arena alternatives without compatibility overhead; measure heap, GC, copy, cold and mutation; choose 96B if comparable.
- [ ] 2.3 Align color/square/role/sentinel conventions and audit hashes, pawns, castling, editor/empty state, FEN and Chess960; test both variants and clock limits.
- [x] 2.4 Implement checked/trusted direct Board96 encoding/decoding, caller buffers, owned copies and endian fallback; cross-language byte fixture and corrupted payload tests.
- [x] 2.5 Implement direct full-state checked/trusted move and replay, ordinary/special/null moves, hash/checkers and exact first illegal ply; no old Board fallback.
- [ ] 2.6 Benchmark full-copy vs delta undo, clone/copyInto and stack/arena scratch; preserve independent ownership and restoration.
- [ ] 2.7 Port direct legal movegen, count, buffer/visitor, standard and 960 paths; compare fused geometry, batched pawn counts and paired emission.
- [ ] 2.8 Integrate perft selected private kernel, compare fused child vs copy/undo, verify root/reentrancy; finish relevant hash and nearest-ray/HQ experiments.
- [ ] 2.9 Port SAN/UCI/FEN/repetition directly, ambiguity/check/mate and rank-scan hypotheses; validate PGN and retained buffering decision.
- [x] 2.10 Remove superseded native object engine, mutable views, redundant fields and aliases; consolidate Position/exports/entry caches as justified, update exact native spec.

## 3. Adapters and downstream migrations
- [x] 3.1 Retain documented chess.js/chessops one-line import swaps and chesstree behavior; run upstream-style parity and package/type tests, measure separately from native.
- [x] 3.2 Migrate real GigaBoard native adapter, including castling, promotion, null, hash, repetition and rendering; run repo tests/benchmarks with candidate package.
- [ ] 3.3 Migrate BlindBase JS frontend chess wrapper and binary exchange; preserve tandem authoritative backend, GUI/MCP behavior; local build/tests on aiserver, macOS/Windows owner acceptance if needed.
- [ ] 3.4 Coordinate BlindBase backend and CBVault updates with Rust change; pin actual dependency versions and verify stored game/puzzle/CTG/position search and old-data decode without FEN intermediary where practical.
- [ ] 3.5 Record downstream revisions, installable candidate versions, migration instructions and bounded disk policy; no stale native engine or accidental second version in deployed lockfiles.

## 4. Correctness and performance acceptance
- [x] 4.1 Run complete npm test/typecheck/build, all 24 official quick gates and extended suites; validate legal sets/order contract, caches, ownership and callback reentrancy.
- [x] 4.2 Run all 960 backranks/castles, six deep perft fixtures, exhaustive 65536 words per representative root, invalid binary bytes, cold/late tables and per-ply Rust comparison.
- [ ] 4.3 Benchmark native and adapter workloads separately: short/full replay, movegen, make/unmake, notation, PGN/FEN, full/bulk perft, memory, GC and startup; compare 0.6 and prior RC.
- [x] 4.4 Run independent Node22/24 Linux/Windows x64/ARM64 and macOS ARM, browser Chromium/Firefox/WebKit long samples and UI simulation, Bun/Deno; investigate earlier cold and Chromium deficits.
- [ ] 4.5 Run pinned pure-JS competitor matrix and separate WASM data; combine finalists with ablations; record all wins/losses, threshold review and explicit performance-only exceptions.
- [ ] 4.6 Confirm paired Rust Board96 tests and all downstream acceptance gates; validate clean tarball installs and emitted declarations.

## 5. Release
- [ ] 5.1 Update README, benchmark report, repo About, changelog, exact native spec, ADRs, version 0.7.0 and migration (old/new API, binary version, color, editor/Undo, adapters); no unverified performance claims.
- [ ] 5.2 Run full exact-final-source matrix, verify package dry-run, migration and shared contract digests; owner acceptance for remaining performance exceptions, no correctness waiver.
- [ ] 5.3 Coordinate Rust 0.2.1 (if public API added), CBVault/BlindBase/GigaBoard dependency rollouts; merge validated JS and archive only completed paired changes.
- [ ] 5.4 After release acceptance publish npm 0.7.0 through normal workflow, verify registry and GitHub release, clean main and installed downstream versions.

## Initial Board96 implementation status
Direct native Board96, binary codec and direct replay implemented. The existing root and adapters remain the independent control pending layout selection and migration. Local movegen, notation and undo are implemented but measured selection and acceptance are open. See bench/results/native-board96-round1/REPORT.md.

Round 2: 10/10 corrected CI, Rust 5/5, CBVault 5/5 public workspace. GigaBoard migration staged in its separate feature branch; BlindBase direct decoder and Rust pins staged locally (12/12 isolated codec tests), not full app acceptance. FEN/clone still below RC; task 2.10 remains open.

Round 3: direct checked fields and caller-owned mask projection, ambiguity
and caller-buffer visitor, chess.js/chessops/chesstree playable-state migration.
Local pawn-count ablation selected for independent testing; boolean attack
probe, castling-parser and clone variants did not justify replacement.
New peer and ablation CI lanes; GigaBoard previous-source 3/3 confirmed.
Root/core/fast still use old native Board. Adapter setup/lexical fallbacks,
full downstream migration and exact-source acceptance remain open.
See bench/results/native-board96-round3/REPORT.md.

Round 4: native-only root/core/fast cutover; previous implementation moved
to development-only reference directory and excluded from npm tarball.
No runtime playable fallback in chess.js/chessops/chesstree. Native
official benchmark harness, strict installed declarations and whitespace
scanner tests added; BlindBase frontend direct migration underway.
See bench/results/native-board96-round4/REPORT.md. Final acceptance remains
open; the round-3 full matrix is green but not the round-4 source.

Round 4 final: 10/10 Node matrix on 8af790a, browser and peer lanes green on e83d169 (test-only changes afterwards); direct Board96 package smoke and legacy export rejection passed. Documentation and raw evidence updated. Performance exception review and downstream full native acceptance remain open.

Library release requested after disclosure of performance tradeoffs. 991b449 exact Node matrix 10/10; e83d169 browser 3/3 and release evidence 8/8 (same production source). GigaBoard integration/benchmark 3/3 on 5d48aa4. BlindBase frontend 3046/3046, native compile passed, full native app qualification remains separate. No downstream gate or specific performance exception is falsely marked accepted.

Publication verified on 2026-11-29: v0.7.0 tag 9e11864, npm latest
0.7.0, shasum 28a1e2dd32cbb5774245a4b5a23ec5978ebcdef2. Run
46298040980 passed build, tests, quick benchmarks and npm upload; registry
propagation exceeded the workflow verification window. Independent
registry lookup, exact checksum and fresh install (root and fast,
startpos 20 legal moves, perft(3) = 8902, Polyglot start hash) passed
after propagation; GitHub release created against the existing tag.
Main CI 46298038932 passed. Downstream release pins/acceptance remain open.
