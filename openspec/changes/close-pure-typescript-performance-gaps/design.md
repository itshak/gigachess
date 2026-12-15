## Context

Base the program on immutable 0.8.0 release d4d419375a96707a4fff667858e3d9c9fe67ab57 and accepted src tree b920b2668fb219b14b1195a42637ce3ea7ef49c2. Final competitive run 49594738645 (six jobs, all passed), prior acceptance run 49520196952. Use the archived OpenSpec 2026-12-15-port-rust-native-replay-performance and its source-to-test ledger. Do not reopen accepted 0.8.0.

Pinned drumevp source 0bfd032c197dde4dddfcf0810f036cdf78bb8b45, npm @drumevp/chess-engine 1.3.2, declared MIT in source package.json and registry. No standalone LICENSE at pinned root. Owner accepts use of package-declared MIT source; record upstream copyright/authorship, exact original files, revisions, license declaration, adapted lines and third-party dependencies. Retain applicable MIT notices and document the missing standalone text; exclude any component with unclear separate ownership, model assets, third-party incompatible terms or restricted code. Direct adaptation is allowed for evidenced MIT-covered material, but not blanket permission for unrelated assets. Seek upstream license clarification if practical, without making clean-room procedures necessary for demonstrably permissive source. GPL chessops is a black-box correctness/performance reference only.

## Goals / Non-Goals

**Goals:** outperform strongest tested pure-JS/TS peers on equivalent uncached core and practical application workloads; close real disadvantages in endgame/promotion perft; investigate equal-contract repeated queries; protect 0.8.0 replay, cold startup, resource budget and downstream behavior. Establish truthful, reproducible competitive leadership, not a predetermined universal superlative.

**Non-goals:** rewrite Board96; copy engine search/NNUE/WASM; change wire format; sacrifice rules, state maintenance or user-visible functionality for benchmarks; chase unbounded micro-optimizations; delay 0.8.0.

## Decisions

### 1. Evidence-first performance investigation

Reproduce 0.8.0 and source/npm drumevp on Node 22 and 24 across Linux x64/ARM64, Windows x64/ARM64, macOS ARM64. Fresh final 0.8.0 results: raw movegen 2.334–2.708x; fresh preconstructed published movegen 2.659–3.252x; mixed perft no-hash 1.677–3.482x; endgame perft no-hash min 0.751x; promotion perft published min 0.945x; cached retrieval compared to fresh 0.047–0.104x (non-equivalent). Analyze actual source and profiles before asserting causes. Pin versions and inputs, exact digests, raw samples, hardware/Node versions, provenance and confidence intervals.

Separate count-only, raw list, normalized UCI/SAN, validated replay, full-hash versus hash-skipping traversal, cached hit/miss and invalidation, allocation/GC, cold and warm. Never compare cached hits with uncached generation as equivalent. Use counterbalanced paired independent processes, A/A2/B, 30+ blocks for targeted release gates, preregistered practical thresholds and confidence intervals. Preserve negative results. Measure real games and difficult tactical/quiet/endgame/promotion/Chess960 positions; report unsupported lanes, don't silently omit.

### 2. Bounded implementation candidates

Review reusable per-depth move lists, contexts, attack information and undo records; check what already exists. Isolate endgame and promotion hot paths, hash/clock-free count traversal only where contract permits, repeated state calculation, memory layout, JIT and lookup behavior. Test hypotheses independently and together; retain only reproducible improvements with no unacceptable cross-platform effects. Prefer existing Board96 implementation; never change 96-byte interchange or packed move identity. No unqualified parallel board representation.

Investigate opt-in repeated-query cache (or consumer-level cache). Keys and invalidation must cover every mutation, restore, clone, undo, null, castling, EP, promotion and variant; returned arrays cannot mutate cache. No global unbounded cache, no default overhead on replay unless independently justified. Evaluate GigaBoard selection/hover/re-render, repeated queries, real application latency and memory. Compare identical hit and miss patterns for both engines. If user-visible workloads do not benefit, reject it.

### 3. Acceptance policy

Target parity or better vs drumevp on the two known equivalent deficits, subject to practical significance and uncertainty. Prove retained 0.8.0 improvements with published A/A2 controls; protect correctness, checked/trusted million-game replay, projection, SEE, geometry, SAN/PGN, FEN/binary, perft, ownership, Chess960 and interoperability. Explicit reviewer and owner approval for remaining measured tradeoffs; do not declare universal nonregression from a pass gate. Require downstream application tests, installable tarball and package/exports/license verification. Include chess.js/chessops and drumevp, UltraChess default/inline startup plus warmed diagnostics in a separate WASM category. Browser/Bun/Deno and cold first usable move list. Do not claim "fastest" universally from finite experiments; retain "one of the fastest" unless owner approves a precisely bounded substantiated stronger claim.

## Risks / Trade-offs

- JIT/platform variance: repeat independently and compare controls.
- Cache memory/aliasing/invalidation: opt-in, explicit lifecycle tests, no hidden shared mutable state.
- Faster count-only traversal may omit state: distinguish contracts and validate full state on reversible paths.
- Source MIT declaration lacks standalone license file: ledger, notices, exclude ambiguous material; independent provenance review.
- Benchmark tailoring: real and adversarial held-out corpus; freeze metrics before selection.
- Added functionality/size: cold/heap/bundle gates and downstream testing.
