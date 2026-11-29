# GigaChess JS 0.7.0 — native Board96 convergence

## Why
ADR-021 replaces compatibility-first incremental replay with native-first
architecture. Rust v0.2.0 ships a measured 96-byte, 32-byte-aligned Copy
Board. Previous JS 96B is not byte compatible; current 88B replay returns
a legacy object Board and excludes Chess960. Both direct 88B and 96B
experiments are near tied across ten runners. Prefer the actual Rust field
layout, not a new layout merely of the same size.

## What changes
- One authoritative native JS Board for standard chess and Chess960, direct
  split32 operations, packed moves2, compact undo and caller-owned buffers.
- Implement the Rust-shaped 96B candidate first, compare against previous
  88/96/104B and object controls without legacy accessors; measure cold,
  warm, heap/GC, browser and full workflows. Preserve proven improvements.
- Coordinate Board96 v1 portable byte encoding with Rust change
  `shared-native-board-96`. Align native color conventions to Rust unless
  a documented measured alternative wins; define setup/editor semantics.
- Remove legacy native object views, duplicate Position engine, redundant
  occupancy, Set-backed runtime rights, raw signedness, aliases and
  subclass guarantees when no longer needed. Choose native signatures
  for performance, not backward compatibility.
- Keep dedicated chess.js/chessops one-line import adapters and advertised
  compatibility surfaces; isolate conversion costs. Preserve MIT, pure
  JS/TS and zero runtime deps. Evaluate root/fast/core consolidation.
- Migrate real GigaBoard, BlindBase frontend/backend and CBVault callers
  using paired Rust/JS builds; preserve compact database storage and moves2.
- Finish prior outstanding performance hypotheses or document a measured
  rejection/explicit deferral. Complete exact release matrix and migration.
  Release v0.7.0 only after acceptance; no publish implied by proposal.

## Impact
Native v0.6 and prior v0.7 candidate users may need source changes:
Board construction/fields, Position, Undo, buffers, enums, aliases and
exports. Compatibility adapters retain documented external API. Versioning:
pre-1.0 breaks in a new minor, post-1.0 only major; changelog/migration each
release. No uncoordinated moves2, hash or persisted data changes.

## Consolidation
Retains change ID `compact-core-rust-parity-v0.7.0`. Previous proposal,
design, tasks and spec deltas remain under `prior-candidate/` for evidence;
the previous 88B candidate is a benchmark control, not a release approval.
Earlier superseded changes remain accounted for by carry-forward.md.
Paired Rust change defines same Board96 requirement; downstream source
changes are coordinated deliverables, not parallel independent Board
designs. No new standalone legacy Board implementation is authorized.
