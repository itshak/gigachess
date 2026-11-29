> **Owner policy update (2026-11-29):** [ADR-021](../../adr/021-native-first-performance-versioning-and-shared-board.md) supersedes compatibility-first and legacy-object retention requirements below. Reopen native Board selection: first benchmark a directly implemented Rust v0.2.0-shaped 96B full-state layout including Chess960. The 88B replay-only candidate is not release-approved. Pre-1.0 native API breaks are permitted for performance or architecture, with migration; optional chess.js/chessops adapters remain supported. Reconcile detailed tasks/specs before acceptance. This records policy, not completed implementation.

# Compact core and Rust convergence — GigaChess JS 0.7.0

## Why
Rust v0.2.0 (tag e95637db) reduced Board from 144 to 96 bytes and improved
1.664x geometrically versus v0.1.11 across 522 cases (full perft 2.55x,
trusted replay 1.99x). JS v0.6.0 already shares six role and two color
bitboards, but its Board uses separate mutable split32 objects, redundant
occupancy, Set-backed castling, and per-move Undo objects. Its separate
perft state still holds 30 Int32 words (120 bytes) of bitboards. These
are opportunities, not proof that native improvements transfer to JS.

## What changes
- Evaluate contiguous 104/96/88-byte ordinary-state payloads, flat scalar
  classes, depth-indexed arenas, and compressed role planes; select on
  measured performance, correctness and ownership, not byte count alone.
- Port and experimentally refine Rust's role-known XOR transitions,
  quiet/capture specialization, undo-free checked/trusted replay, compact
  Chess960 metadata, fused perft child kernels, move emission, geometry,
  pawn counting, hash deltas and SAN/FEN/UCI improvements.
- Converge the logical state and transition contracts, not native ABI.
  Maintain pure TypeScript split32 arithmetic and zero runtime dependencies.
- Preserve published API by default. Before 1.0, a demonstrated material
  performance benefit may justify narrowly scoped breaking changes;
  explicitly inventory, benchmark, document and migrate those changes.
  Never break chess semantics, wire encoding or hash/repetition contracts
  unilaterally. Compatibility wrappers remain available by default.
- Run GitHub CI experiments and full release acceptance, including prior
  deferred macOS/browser verification and UI-load tests. Release v0.7.0
  only with reproducible net gains and correctness gates satisfied.

## Consolidation and impact
This change supersedes the unfinished scope of
correctness-and-perft-experiments-20261124, dual-engine-hardening-20261123
and js-movegen-competition-20261125. Their original files and unchecked
tasks are preserved under docs/research/superseded-openspec; see
carry-forward.md for the disposition. No old task is falsely marked done.
Existing normative specs still apply except explicit deltas here. Rust
v0.2.0 is the fixed reference; no Rust implementation change is required
unless a separately coordinated contract change becomes necessary.
Affected areas: Board, compatibility adapters, movegen, attacks, castling,
replay, perft, hashing, parsers/notation, tests, benchmarks, docs and npm
release metadata. MIT attribution and dependency policy remain mandatory.

## Non-goals
No WASM/native dependency, no arbitrary FEN or move-list caching, no
weakened rules or test coverage, no blanket public API rewrite, no forced
88-byte layout at the expense of speed or semantics, no unqualified
universal fastest claim. This proposal does not authorize implementation
before the change is applied or mark a future release as published.
