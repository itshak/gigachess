## 1. Baseline and correctness inventory

- [x] 1.1 Verify published npm 0.7.1 integrity, gitHead, tag, current main and Rust exact pins; record install receipts, toolchain versions and source diff.
- [x] 1.2 Read audit.md, full Rust GC050-001–018 findings, release commits, shared specs and research dossiers; complete release-by-release ledger with source locations, JS applicability, independent repro, disposition and tests, including non-release fixes.
- [x] 1.3 Reconcile explicit variant branch acce4f3 and historical native-only OpenSpec without rewriting prior acceptance; verify exact fixtures and unresolved downstream tasks.
- [x] 1.4 Freeze same-scope npm/source A/A2 baseline, 24 official gates, real corpus manifests and raw output signatures; verify package root/core/fast and independent oracles.

## 2. Correctness catch-up (mandatory before optimization)

- [x] 2.1 Port/reconcile explicit variant construction, variant byte, strict Standard active rights and metadata propagation through clone/undo/replay/FEN import, chess960, PGN and chesstree; verify explicit-variant TSV and actual consumer round trips.
- [x] 2.2 Port GC050-001 castling-from-check and all three occupancy witnesses, both colors and all king/rook file pairs; prove JS checked play, generator, perft, SAN, replay and adapters agree with independent oracle. Fix only failing paths.
- [x] 2.3 Reproduce GC050-002/003, strict FEN/fields/binary/setup boundaries, phantom EP, wrong victim/occupied target/rank, inactive king, X-FEN and Shredder-FEN; verify accepted noncapturable EP and pinned EP hash/repetition.
- [x] 2.4 Reconcile null clocks and pass legality, reserved word/promotion bits, square/index bounds, caller buffers and hash/cache invariants; verify shared replay-state/keys/moves2/Board96 vectors, 65536 words per representative start and saturation/undo.
- [x] 2.5 Fix checked packed byte conversion and strict moves2 SAN export (GC050-004/005), odd lengths and odd offsets, detached/shared/resizable buffer policy, malformed-first vs trailing error precedence; verify exact errors and no partial success.
- [x] 2.6 Audit GC050-006/007 movetext grammar and error scope, attached annotations/numbers, zero castles, NAG, nested variation/comments, malformed delimiters; verify strict mainline parity, existing tolerant PGN/adapter contract, complete tree annotation preservation.
- [x] 2.7 Reconcile every remaining GC050 review finding, debug/ownership and logical vs cached equality, hypothetical occupancy and package provenance; record explicit JS-specific fixes or justified not-applicable verdicts.
- [x] 2.8 Run npm test/typecheck/build, extended perft/movegen, all 960 starts and independent multi-ply 68K+ oracle, per-ply Board96/FEN/SAN/UCI/key/checkers/undo and random differential. Record exact correctness-only checkpoint, zero unresolved factual mismatch.

## 3. Shared native primitives

- [x] 3.1 Add native move facts and checked/trusted distinctions with unchanged move-event-v1.tsv; verify mover/role/capture/EP/actual castling endpoints/null and malformed actions.
- [x] 3.2 Add native geometry, role counts, legal capture origins, pins, x-rays/lines/uncovered attacks, hypothetical occupancy and legal EP using existing split32 primitives; verify native-geometry vectors and independent oracle.
- [x] 3.3 Implement exact move/square SEE with Legal/Geometric modes, optional decline, promotion and validated values; verify native-geometry-see vectors and exhaustive small capture trees.
- [x] 3.4 Implement exact threshold comparisons and no-recapture terminal fast path, screen both against exact-score predicates on real captures, EP, promotions and pathological branching; verify no approximation and archive paired data.
- [x] 3.5 Port conservative reachability including aggregate promotion deficit and active rook-origin subset; verify true descendants never pruned across random games/variations and explicit impossible cases.
- [x] 3.6 Qualify public exports/types, pure-TS dependency graph and per-primitive performance; preserve old API and update portable conformance hashes.

## 4. Replay experiments (one hypothesis per patch)

- [x] 4.1 Benchmark direct LE byte readers vs existing aligned and unaligned-copy lanes; validate exact ranges and framing; retain only measured gains.
- [x] 4.2 Implement/prototype private owned start+record admission, one-time validated start and safe repeated scans; test mutation/aliasing/reentrancy/callback error/shared buffer policy and quantify actual allocation, admission and break-even.
- [x] 4.3 Ablate known-role/capture reuse, branch-free occupied role lookup vs chain, ordinary quiet/capture kernel, special fallback and no-Undo transition; record which are already present, compare full-state and restricted sinks separately.
- [x] 4.4 Implement fused certified full-event, projected and position-only replay; compare allocation-free primitive sinks vs object output, initial endpoint and early stop, exact per-ply parity.
- [x] 4.5 Isolate demand-specific hash/checker work with private state, explicit refresh and fresh legality where needed; test every cache-dependent boundary, lazy table readiness and no stale public Board. Reject if gains do not justify complexity.
- [x] 4.6 Implement checked single-pass chain lane and full-record observer with checked tail/minimal tail, cancellation and error staging; compare prefix-only vs same-scope full validation, malformed suffix and atomic/AbortSignal equivalent tests.
- [x] 4.7 Evaluate Rust checked-plane negative result as a control only if useful; do not adopt without independent JS evidence. Preserve adverse/inconclusive arms and all raw A/A2/B samples.
- [x] 4.8 Promote winning arms from real-256 to 25K then 100K; compare exact integrated candidate with constituent controls and published package; million bulk projection for qualified finalists.

## 5. Notation and actual consumers

- [x] 5.1 Screen Rust 0.5.1 FEN direct byte/role decode against already optimized JS scanner and shared-start template; measure cold and arbitrary-start clone/parse.
- [x] 5.2 Reuse successful SAN admission on unchanged board and split body/suffix; compare no duplicate transition/legality with exact notation and error digests.
- [x] 5.3 Audit nativeChess and chesstree per-move clones/FEN, repeated state reconstruction, variation origin and metadata; screen safe reuse, verify complete tree and compatibility adapter parity.
- [x] 5.4 Coordinate real GigaBoard, BlindBase and ChessCoachPal consumer cases and candidate pins; benchmark representative native/adapter/UI work on authorized environments; no private CI data.
- [x] 5.5 Keep planner/index/cursor work in ChessDB/PlyByte or their consumer layers; verify no database-specific dependency in core.

## 6. Integrated qualification and independent review

- [x] 6.1 Run exact candidate correctness matrix (Node22/24, Linux x64/ARM64, Windows, macOS ARM64, Chromium/Firefox/WebKit, Bun/Deno where supported); capture failures and unavailable runners.
- [x] 6.2 Run calibrated paired benchmarks with 30 shuffled blocks, cold/warm, CPU/wall, p50/p95, CI, GC/heap/RSS/bundle, official 24 gates and complete existing primitive regression controls; use same scope and digest, report all losses.
- [x] 6.3 Run pinned competitor and representative consumer tests with matching semantics and clean installed tarball; record declarations, exports, startup, zero deps and provenance; distinguish WASM and cached results.
- [x] 6.4 Review exact final source and benchmark manifests independently; disposition every hypothesis and correctness item, no unresolved rule/ownership defects, explicit owner decision for any residual performance exception.
- [x] 6.5 Prepare API/semver/migration/changelog and synchronized shared fixture updates, downstream handoff and rollback plan; no merge/tag/npm publish without explicit separate authorization.

Evidence and remaining composite-task dispositions: [final qualification handoff](final-qualification-handoff.md). Checked items do not imply final release acceptance.

Current completed-evidence and residual-exception disposition: [final remediation checkpoint](final-remediation-checkpoint.md) and [GC050-001–018](gc050-final-disposition.md).

Final runtime selection and engineering closure: [definitive independent acceptance handoff](final-independent-acceptance.md). Task 5.4 engineering evidence is complete: six counterbalanced private application board-interaction blocks, 576/576 test executions, exact package identity and unchanged manifests; test duration is not physical frame timing. See evidence/private-consumer-ui-aggregate-080.json. Task 6.4 is independent reviewer/owner disposition, not implementation-agent self-approval.
