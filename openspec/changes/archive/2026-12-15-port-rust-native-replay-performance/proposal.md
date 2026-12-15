## Why

The native Rust peer has advanced from the shared Board96 release through
0.5.1, fixing chess-state and codec defects, adding geometry/SEE and
demonstrating demand-specific replay gains. The TypeScript peer should
converge on the corrected semantics and useful primitives while selecting
its own measured split32/JIT implementations instead of copying Rust's
ownership or machine-code assumptions.

## What Changes

- Reconcile every applicable Rust correctness change since the original
  shared Board96 baseline, including independent 0.5.0 review findings,
  explicit Chess960 identity, castle safety, playable FEN/EP, null clocks,
  checked moves2/SAN/movetext, cache and boundary behavior. Preserve already
  correct code and port missing regressions with shared independent fixtures.
- Integrate or reconcile the existing explicit-variant proposal and source
  acce4f3f0c7c98e5412bad619a40a480a0a701b7; propagate authoritative variant
  through native and actual downstream import/replay boundaries.
- Add equivalent native move facts, geometric attack/pin/x-ray queries,
  exact/threshold SEE (move and square) and conservative reachability
  primitives where absent; retain portable conformance and measured cost.
- Investigate fused checked and certified event/position replay, ordinary
  transitions, branch-free role lookup, shared starts, direct byte iteration,
  demand-specific cache maintenance, admission and early observation stop.
  Preserve checked/trusted scopes, public Board coherence and safe ownership.
- Reuse SAN admission and eliminate needless duplicate replay/formatting,
  FEN conversions and allocation in real native and adapter workloads.
- Qualify exact candidate against published npm 0.7.1 and independent oracles
  on Node/browser engines and consumers. Preserve negative experiments.
  No Rust/WASM dependency, storage redesign, forced API break or publication.

## Capabilities

### New Capabilities
- `gigachess-native-replay-parity`: explicit replay scopes, move facts, safe
  admission/ownership, correctness catch-up and demand-specific native scans.
- `gigachess-native-geometry-see`: Rust-equivalent geometry, local exchange
  and conservative forward reachability primitives.

### Modified Capabilities

None of the archived legacy requirements is replaced here. This delta builds
on the active native-only Board96 and mirrored-core-contract requirements
in compact-core-rust-parity-v0.7.0; reconcile historical spec drift when
archiving, not by restoring the old object API.

## Impact

Primary source: src/nativeBoard96.ts, native96.ts, packedMove.ts,
nativeMovegen96.ts, attacks.ts, pgn.ts, nativeChess.ts, chesstree.ts,
chess960 and chessops adapters. New small pure TypeScript modules may be
appropriate. Root/core/fast share one authoritative native state.
Existing 0.7.1 APIs retain valid-input behavior; stricter rejection of
malformed input and additive APIs are intended. If a measured native break
is necessary, ADR-021 requires a new minor (provisionally 0.8.0), migration
and separate owner approval. No version bump or release in this proposal.
No Board96/moves2/key format change or required Rust implementation change;
coordinate any shared semantic issue and future stable replay API with
the Rust agent before adopting. MIT, zero runtime dependencies, no WASM.
GigaBoard, BlindBase and ChessCoachPal integrations require separate
representative tests; private applications/datasets stay on aiserver.
See audit.md for exact source findings and dispositions.
