> **Owner policy update (2026-11-29):** [ADR-021](../../adr/021-native-first-performance-versioning-and-shared-board.md) supersedes compatibility-first and legacy-object retention requirements below. Reopen native Board selection: first benchmark a directly implemented Rust v0.2.0-shaped 96B full-state layout including Chess960. The 88B replay-only candidate is not release-approved. Pre-1.0 native API breaks are permitted for performance or architecture, with migration; optional chess.js/chessops adapters remain supported. Reconcile detailed tasks/specs before acceptance. This records policy, not completed implementation.

## 1. Baselines and research
- [x] 1.1 Pin v0.6.0 npm/source, main, Rust v0.2.0, competitors and toolchains; reproduce the published JS baseline with exact correctness outputs.
- [ ] 1.2 Review Rust release diff, 43-round research, JS Phase 9–22 and prior failures; build a port/skip/retest inventory with source symbols, rationale and testable hypotheses.
- [x] 1.3 Inventory public exports, declaration files, live mutable references, promoted metadata, permissive FEN/clocks, subclassing and downstream consumers.
- [x] 1.4 Predeclare benchmark lanes, acceptance thresholds, repeat counts, memory method and CI runner matrix; record environment and disk limits.
- [ ] 1.5 Establish matched shared Rust/JS fixtures, independent oracles, full-state reference transition and deep perft baselines.

## 2. Board layout experiments
- [x] 2.1 Implement independent object-baseline, 104B and 96B split32 typed-array candidates with lossless metadata and measured sidecar costs.
- [x] 2.2 Prototype 88B packed payload, derive metadata where safe, test overflow/absent rights/Chess960/permissive FEN; reject any lossy encoding.
- [ ] 2.3 Prototype flat scalar monomorphic class and contiguous arena; compare Int32/Uint32 layouts, copy/clone, mutation, heap/external memory, JIT and GC.
- [ ] 2.4 Evaluate derived occupancy, overlapping role planes and compressed role decoding separately; preserve promoted state and cold behavior.
- [ ] 2.5 Compare compatible live views/setters with potential breaking APIs; test independent ownership, subclasses, copyFrom/loadFen and compatibility adapters.
- [x] 2.6 Select and document measured board layout finalists; record rejected layouts and actual payload versus retained heap.

## 3. Mutation and replay
- [x] 3.1 Port role-known XOR mutation and compare quiet/capture and color/role specialization with current clear/put.
- [x] 3.2 Implement special-move fallback, compact castling rights/rook metadata, EP relevance, promotion, null and correct incremental checkers/hash.
- [x] 3.3 Separate transition from undo capture, test reversible compact undo and reusable private scratch without public aliasing.
- [x] 3.4 Implement and benchmark full-state undo-free trusted replay and checked packed-word validation/replay, including unaligned LE bytes, odd-length rejection and first illegal ply.
- [ ] 3.5 Test hash-delta and side/role indexing, pawn-home/fixed deltas, castle deltas and guarded checkers refresh; retain only measured wins.
- [x] 3.6 Compare full apply/undo, clone+apply, checked/trusted replay and matched cache outputs on seeded and real-game corpora.

## 4. Legal movegen and perft
- [x] 4.1 Evaluate shared six-role/two-color masks in compact perft, depth-indexed state and move workspaces, Chess960 fallback and reentrant ownership.
- [ ] 4.2 Test fused check/pin geometry, empty-ray guards, boolean attack probes and split32 nearest-ray/HQ alternatives.
- [ ] 4.3 Test batched pawn counts, promotion gating, double-push reuse and EP candidates; compare count-only and materialized paths.
- [x] 4.4 Test paired emission, role-known internal enriched moves and caller-buffer/visitor paths; preserve wire format and validated move ordering.
- [ ] 4.5 Compare fused direct-child generation, copy-child, make/unmake, leaf counts and full-state visitor kernels.
- [ ] 4.6 Validate and benchmark all variants separately and in combinations on standard, tactical, endgame, promotion, pinned EP and Chess960 positions.

## 5. Notation, hashing and parsing
- [x] 5.1 Port early no-check SAN and known-role targeted legality; preserve ambiguity, discovered checks, mate and permissive FEN behavior.
- [ ] 5.2 Test numeric UCI sorting and direct parsing/rendering, rank-wise FEN scanning/emission and optional optimized PGN/replay flows.
- [x] 5.3 Verify PGN incremental parsing claims versus finish-buffering behavior; test limits, corruption and long games; fix stale dev-only UltraChess import.
- [x] 5.4 Retain canonical template ownership, late Zobrist initialization and compact split32 blobs; regenerate and exhaustively verify blobs if changed.

## 6. Correctness and interoperability
- [ ] 6.1 Run complete npm tests, typecheck, build, all 24 quick gates and extended movegen/perft suites for every finalist.
- [ ] 6.2 Verify all 960 backranks, swap/overlap/empty-path castles, underpromotions, null, pinned EP, clocks and deep reference perft.
- [ ] 6.3 Exhaustively test 65536 packed words on representative boards; differential fuzz valid/invalid positions against independent oracles.
- [x] 6.4 Import Rust v0.2.0 replay-state-v1.tsv and existing shared key/moves2 fixtures; verify per-ply FEN, ordered notation, clocks, checkers, Polyglot and independent repetition equivalence.
- [ ] 6.5 Verify root restoration, context/buffer isolation, callback reentrancy, ownership, promoted state, cached hash/checkers and cold/loaded table parity.
- [x] 6.6 Verify chess.js/chessops/chesstree adapters, public declarations and actual downstream GigaBoard/BlindBase usage; document any proposed API break with paired measurements and migration.
- [ ] 6.7 Run Rust shared contract checks on pinned v0.2.0; coordinate any necessary wire/rules change in a separate joint ADR, not unilateral JS edits.

## 7. CI experiments and combined candidate
- [x] 7.1 Add bounded GitHub CI experiment matrix and immutable artifacts; run independent Node22/24 Linux x64/ARM64, Windows x64/ARM64 where available and macOS Apple Silicon.
- [ ] 7.2 Run cold import, warm/UI operations, realistic PGN/replay, full/bulk perft, snapshot, allocation, retained heap, GC and bundle benchmarks; separate setup-inclusive and kernel-only lanes.
- [ ] 7.3 Run Chromium/Firefox/WebKit under idle and simulated UI load, recording long tasks/frame latency and correctness; Bun/Deno smoke.
- [ ] 7.4 Compare pinned previous npm/source, drumevp published/source, chessops, chess.js and other eligible pure JS peers; WASM UltraChess reported separately warm/cold.
- [ ] 7.5 Combine strongest variants using controlled factorial/ablation rounds; repeat counterbalanced runs, quantify interactions, publish all wins/losses and select production winner.
- [ ] 7.6 Meet predeclared release thresholds; investigate regressions and record explicit acceptance for exceptions and any justified API break. Do not mark missing Mac/browser results passed.

## 8. Final release
- [ ] 8.1 Consolidate production code, remove dead experimental branches from runtime, preserve reproducible harnesses and historical evidence, audit license/zero dependencies.
- [ ] 8.2 Re-run complete correctness and cross-platform release matrix on exact final source; verify 24 official gates, registry-package dry run and installed package smoke before tag.
- [ ] 8.3 Update mirrored specs/ADRs, AGENTS/config, README, BENCHMARKS, CHANGELOG, package version/description, GitHub About and migration docs with honest measured results and caveats.
- [ ] 8.4 Record acceptance including API decisions and any performance exceptions, archive this change only after completed requirements, merge validated candidate.
- [ ] 8.5 Publish v0.7.0 through normal npm release workflow only after acceptance; verify npm registry installed package, GitHub release, final CI and clean main. No Rust release implied.


## Candidate closeout (not release acceptance)
See docs/research/compact-core-port-inventory.md and
bench/results/compact-core-release-candidate/REPORT.md. Final combined
candidate is prepared at package version 0.7.0, with no publication.
Unchecked hypotheses, independent acceptance, performance exceptions
and final release tasks remain open; the grouped inventory does not
represent every Rust experiment as independently reproduced in JS.
