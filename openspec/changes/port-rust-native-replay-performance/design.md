## Context

The production JS Board owns a 24-word Uint32Array, with six exclusive
role planes and two color masks, split32 attacks, packed metadata and
lazy Polyglot tables. See audit.md for exact source observations and
pinned evidence. The older native object engine is development-only.
The Rust research revision is qualified for the measured replay lanes,
not yet approved for publication. Do not make the JS change dependent
on Rust's experimental feature or binary linking.

## Goals / Non-Goals

- Correctness first: catch up all applicable published Rust fixes and
  independently prove identical state and facts across both engines.
- Optimize native consumers for actual demand, preserving full-state
  behavior of existing operations and retaining one rules engine.
- Select JS-specific implementations through reproducible measurement,
  including mobile/browser startup, latency and heap/GC.
- No Board96/moves2 changes, alternative public engine, runtime WASM,
  database indexing, tactical classification, or forced release.

## Decisions

### D1. Source and correctness baseline

Start from main 1f64ce135d4e8940bd5fb7b2aeb4de4cbe8dab7c,
compare actual npm 0.7.1 (tag/gitHead 7be5db30c367956f2912944097f69100a3b887aa,
registry integrity recorded in audit.md). Main differs only in docs/logo
from the tag. Reconcile the explicit variant branch as a separate
attributable patch before optimization. Import unchanged portable
Rust fixture files with checksums and record any intentionally different
adapter contract. Use Rust 0.5.1 for published rules/primitives and
471b176b758e68e63864be7d520d960a479e86ea for experimental lanes,
1a65d47740e5eb60fa82d1606f62a0edfc7921c1 for strengthened reachability.
Obtain the full Rust independent review inventory, not just changelog.
Apply confirmed fixes in isolated commits, produce before/after
regression witnesses; do not rewrite working JS castling/EP simply
because Rust had a defect. Correctness has no performance exception.

### D2. Validation ownership and byte views

A Rust immutable borrow is not a JS Uint8Array. A readonly type, freeze
of a wrapper, pointer identity, content hash or caller promise alone
does not establish immutability. Prefer private copied record/start
snapshots at reusable admission boundaries; do not expose the backing
array, mutable Board, or internal view to callbacks. Compare one-shot
checked direct traversal, owned admission plus repeat replay, and
explicitly trusted existing caller contract separately. No new
unchecked admission of arbitrary input. Reject shared/resizable or
detached buffer inputs where stable snapshot cannot be established;
document support and test exact-view semantics. SharedArrayBuffer
copying without a consistent snapshot protocol does not establish
one coherent source record. Preserve caller ownership on error.

Use direct aligned Uint16Array on little-endian hosts and compare
DataView.getUint16(offset,true) vs two-byte arithmetic for unaligned
Uint8Array; bounds and framing checked once, avoid temporary word copy
when safe. Do not interpret Uint16Array numeric elements as raw LE
bytes on a big-endian host. Never reuse a validation proof across
different start, record, variant, null policy, or changing data.
Expose per-record/arena ownership overhead honestly; Rust 24-byte
certificate is not a JS heap or token size target. Stage one-shot
results and cancellation without unsafe persistent certification.

### D3. Distinct kernels and cache modes

Keep full-state public Board paths and existing lazy hash readiness.
For owned internal scans, compare:
- full state and complete events (hash + checkers coherent);
- position-only and primitive event/projection sinks with no per-ply
  object construction where possible, and only needed derived caches;
- checked chain with known mover, validation once and shared transition;
- certified ordinary quiet/capture specialization, special dispatch to
  established promotion/castle/EP/null transition;
- checked prefix and whole-record checked observer (separate validation
  tail after the observation decision).

In JS legal() currently uses cached checkers for null, castling and an
ordinary early exit; cannot use it on stale checker state. Either keep
checker maintenance or prove fresh targeted safety and correct special
dispatch. Hash-skipping must invalidate hashReady; refresh fully before
any existing Board, hash, repetition, SAN, movegen or binary boundary
requiring it. Do not expose a mutable normal Board with stale caches.
Design restricted read-only projections or caller-owned output values
and compare callback allocation, reentrancy and lifetime; callback may
retain values, invoke a nested scan, throw or attempt input mutation.
Preserve full result, exact endpoint and no hidden global workspace.
Poll cancellation before each step and at terminal boundary, specify
error precedence and 0-/1-based translation explicitly.

Compare chain role decode to split32 occupied-square bit-plane
arithmetic using P,N,B,R,Q,K indices: for selected half, low bit of
role index from N|R|K, middle from B|R, high from Q|K, then test square.
Only after occupancy/ownership established; no new persistent planes.
Measure monomorphic/inline path, numeric arguments and allocations
against existing chain. Rust checked-plane ablation was slower;
do not default to it. Keep existing known-role and zero-rights
shortcuts unless an isolated improvement wins. Compare no-Undo
forward mutation to existing transition (already no Undo allocation).
Avoid forcing JS to emulate Rust u64, PEXT, stack layout, compile flags,
Copy size, LMDB cursor or machine-code scheduling.

### D4. Primitive and notation port

Use native masks and existing split32 helpers for geometry, not the
old chessops object bridge. Distinguish geometric attack identities,
hypothetical occupancy, legal capture origins and legal EP. Port
move-event field contract and shared vectors before fused event replay.
Implement exact target-local SEE with all legal/geometric capture origins,
promotion choices, king safety and optional decline; use numeric bounded
scores (nonnegative u16 input values), not BigInt. Compare exhaustive
small-tree reference and exact threshold; terminal no-recapture and
occupancy/pin pruning only if proven. Reuse working legal EP and
geometry rather than duplicate rules. Expose conservative forward
reachability separately; no false exclusions even for promotions,
rook swaps/rights and variations, no database policy in core.

Measure SAN admission reuse on unchanged board and combined pre-move
SAN body + post-move suffix, not weaker SAN validation; compare
existing early-SAN shortcut. Strict mainline codecs may omit tree
allocation only when annotations/variations explicitly out of scope.
Full PGN tree replay preserves every supported annotation, variant,
ordering, error/tolerance, sibling origin and duplicate handling.
Optimize repeated initial FEN, redundant clone, duplicate FEN rendering
and repeated SAN admission in nativeChess/chesstree only with full
output parity, not by dropping comments/variations or check suffix.
Review old PGN incremental rejected experiment before any new streaming
work; no reimplementation solely to port Rust's byte tokenizer.

### D5. Evidence and release gates

Pin corpus and fixtures by SHA256. Begin existing real-256 and synthetic
special moves, then 25K and 100K public licensed/redistributable
standard games and rich variant/annotated/custom starts; promote
successful bulk lanes to million projection with bounded hosted jobs.
Reuse prior public Rust corpus source/manifest only with verified
license and exact moves2 digest; no proprietary data or private CI.
Measure real work, output digest/count, intermediate parity and exact
end-state separately from timed loops. A actual npm package, A2
independently installed same package, source control, single ablation B
and final integrated candidate, same warmed tables/output and scope.
Use randomized 30 paired blocks with independent processes, calibrated
JIT warmup, raw wall/CPU and p50/p95, paired bootstrap CI; report GC,
heap/ArrayBuffer/external/RSS where available and allocation evidence.
Use cold separate processes and browser first interaction, cold vs
loaded tables, root/core/fast, short (1/4/8/12/16/32) and full replay,
checked/trusted/full-state/event/position, admission+one/repeated scans,
stop frequency and real cancellation poll cost. Include clone, make/
undo, movegen/count, SAN/FEN, PGN/tree, Board96 codec, perft, SEE,
geometry, UI-facing and adapter costs; all 24 official quick gates
plus extended suite. Compare unchanged-source controls when JIT
layout alters existing performance; do not tune random names to win.
Proposed engineering acceptance: repeatable >=3% target-lane gain
with CI excluding parity at both 25K and 100K, no reproducible
statistically supported regression in existing critical workloads.
Smaller gains require explicit rationale and repeat; any remaining
adverse critical cell needs independent attribution and explicit
owner disposition, never a silent threshold change. No inherited
Rust percentage target. Report all negative and inconclusive arms.

Screen on aiserver, substantial public tests and builds on GitHub
Actions: Node 22/24 Linux x64/ARM64, Windows x64, macOS ARM64,
Chromium/Firefox/WebKit; Bun and Deno compatibility/cold checks.
Preserve existing ten-configuration and browser recipes, update
npm baseline from 0.6 to 0.7.1. Pinned current pure-JS competitor
chessops/chess.js/drumevp where equivalent; warmed WASM only
separate comparison, never required runtime. Consumer clean
tarball installs, declaration/export and zero-dependency verification,
GigaBoard and actual BlindBase/ChessCoachPal integration with pinned
candidate and representative accessibility-facing workflows. No Mac
development; hosted macOS unavailable is outstanding not waived.

## Risks / Trade-offs

- Mutable typed arrays and JIT deopts → owned proof, stable shapes,
  independent cold/warm processes, allocation and reentrancy tests.
- Stale hash/checkers or early stop concealing errors → restricted
  internal state, validated refresh, explicit scopes and staged results.
- Geometry/SEE cost and branching → exact semantics, selective demand,
  no approximations, pathological latency measurement.
- Variant metadata lost at FEN boundaries → explicit variant carried
  through import and tree, retained legacy inference only by contract.
- Previous active OpenSpec historical drift → preserve historical
  evidence and reconcile only completed relevant requirements.
- Unresolved Rust enabled-gate and native-million harness → do not
  claim Rust release acceptance; JS qualification independent.

## Migration Plan

Correctness patch series, isolated performance ablations, integrated
candidate, independent review, consumer candidate pins then owner
release decision. Existing published valid-input signatures unchanged
by default. For any justified break, choose minor and migration under
ADR-021 before release; no version number precommitment. Roll back
individual failed kernels without removing correctness fixes. Do not
merge the pending variant branch or publish from this planning task.
