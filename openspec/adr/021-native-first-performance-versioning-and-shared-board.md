# ADR-021: Native-first performance, versioning and shared Board design

**Status:** Accepted architectural policy (owner decision, 2026-11-29).
**Scope:** GigaChess Rust and GigaChess JavaScript/TypeScript, and their
native consumers. This supersedes any earlier requirement to preserve
the native API or a legacy Board at the expense of performance before 1.0.
It does not announce a completed Board migration or new release.

## Decision 1 — Native API is the performance API

The native API is the primary product: maximize measured throughput,
latency, allocation efficiency, memory locality and startup performance
for realistic workstation, search, replay, movegen, mutation, notation
and perft workloads. Correct chess rules, cache integrity, safe ownership,
validation at untrusted boundaries and the documented wire contracts are
non-negotiable. Prefer direct native packed moves, caller-owned buffers,
copyable/compact state, explicit checked/trusted operations and native
language optimizations. Do not force native callers through legacy
object shapes, adapters, redundant conversions or duplicate state engines
for backward compatibility. A simpler structure is a valid reason to
break an immature API; use representative benchmarks to select among
performance alternatives. No arbitrary byte-count target overrides evidence.

JS remains pure JS/TS, split32 in hot loops, without mandatory WASM.
Rust uses native u64, Copy, and appropriate hardware specialization.
Both may use private specialized workspaces/kernels (e.g. hashless perft)
when they demonstrably help and cannot leak incomplete state. Such
kernels are not alternative public Board implementations.

## Decision 2 — Versioning and migration

Before 1.0, native public APIs, signatures, fields, enums and internal
layouts may change incompatibly when this improves performance or
architecture. Publish breaking changes in a new 0.MINOR.0 version
(not a patch) with clear release notes and migration instructions.
Do not require retaining the previous API, duplicate engine, live
mutable object views, or a compatibility shim. A release still requires
correctness, benchmark evidence and explicit recording of changes.
From 1.0 onward, incompatible public API changes require a new MAJOR
version; compatible additions use minor releases, fixes use patch
releases. For each released version provide a changelog and migration
notes (explicitly state when no migration is needed); for breaks include
old/new examples, affected entry points and supported upgrade steps.
Verify representative downstream integrations; update our own consumers
rather than letting their old API dictate the new architecture. Maintain
consistent documentation of these promises across both repositories.

## Decision 3 — External compatibility is an optional boundary

JS maintains dedicated chess.js and chessops drop-in adapter entry
points (one-line import swap for the documented supported API surface).
They delegate to the native engine and may incur their own conversion
cost. Compatibility tests are required for the advertised surface;
do not constrain native storage or hot paths to emulate their objects.
Other adapters (including chesstree and any Rust compatibility surface)
must likewise remain outside native hot paths. This policy does not
introduce a Rust chess.js/chessops facade or change the already documented
Rust adapter scope. No old GigaChess native facade is mandated.

## Decision 4 — Shared Board design, starting with shipped Rust 96B

Use the released Rust v0.2.0 Board (commit
e95637db2fa7981a3e094c806b36b954278705a1) as the cross-language reference.
Its C-layout, 32-byte-aligned, 96-byte state has:
- bytes 0..47: six u64 role masks P,N,B,R,Q,K (48 bytes);
- bytes 48..63: two u64 color masks, in Rust order Black then White;
- bytes 64..79: cached kings Black/White (64..65), four original
  castling rook squares WK/WQ/BK/BQ (66..69), turn (70), rights (71),
  en passant (72), padding (73), u16 halfmove (74..75), u16 fullmove
  (76..77), Chess960 flag (78), padding (79);
- bytes 80..87: Polyglot hash; bytes 88..95: cached checkers.
These offsets follow the pinned Rust declaration on supported target
ABIs; confirm with offset/size assertions before making a binary contract.
Occupancy is derived; history is external. Standard and Chess960
share the same Board. Rust's 32-byte alignment is not guaranteed by
JavaScript ArrayBuffer; 96-byte payload excludes JS object/view overhead.

The earlier JS 96B experimental payload is NOT this layout. It uses
different word order, 32-bit clocks, packed metadata and different
color conventions; the direct replay variant is standard-only. The
currently integrated 88B path is also standard-only and materializes
the old public Board. Do not describe either as binary-compatible.
Build and benchmark the Rust-shaped 96B native JS candidate first,
with direct full-state mutation, movegen, checked/trusted replay,
copy/undo, hashing, notation, cold behavior and Chess960 on that same
authoritative state. Compare direct alternatives without legacy
accessor costs. Prefer the common logical layout when throughput is
comparable; allow a measured language-specific difference when it
materially improves real workloads, documenting the reason and bridge.

Rust uses Black=0 / White=1; current JS uses White=0 / Black=1.
Both use role P=0,N=1,B=2,R=3,Q=4,K=5, a1=0, and standard rook-right
bits WK=1,WQ=2,BK=4,BQ=8. Rust NO_EP=255. Resolve color/EP sentinels,
rook-square semantics, clock limits, invalid/empty setup state and
legacy promoted metadata explicitly. Do not silently truncate clocks
or drop metadata; define accepted native ranges and editor/import
boundaries, documenting changes. A JS-only setup/export representation
can carry editor metadata if required without duplicating the engine.

## Decision 5 — Binary interoperability is a separately specified contract

Aim for one versioned portable 96-byte position payload aligned with
the reference layout if the performance and correctness experiments
support it, with explicit little-endian encoding, field offsets,
reserved/padding bytes set to zero, enum/sentinel values, checked
decoding, and canonical golden vectors shared by both languages.
Do not persist or transmit a raw Rust memory dump (padding may be
uninitialized, native endian and ABI assumptions differ); do not
transmute untrusted bytes into a Rust Board. Encode/decode explicitly.
Use direct typed-array access when valid on the JS host, no FEN
roundtrip for binary exchange. Version outside the fixed-size payload
or in a separately specified envelope. Any future layout/wire change
needs joint review and fixture parity; internal layout is not a
stable API unless deliberately documented as such.

Preserve the shared little-endian 16-bit moves2 encoding, Polyglot
and Chess960 hashes, null and castling conventions and repetition
semantics unless a coordinated joint revision and data migration are
designed. Compact database storage (e.g. BlindBase board_bytes) need
not be 96 bytes: store the best disk format and decode directly to
the native Board. CBVault and BlindBase Rust code should depend on
gigachess::Board, not invent competing runtime boards. Pin and verify
the actual dependency versions; upgrading a Rust dependency can
require call-site migration. BlindBase frontend and GigaBoard should
consume the new JS native Board without a second authoritative chess
engine. Preserve storage codecs that serve a distinct purpose.

## Verification / release gate

Require paired Rust/JS field-level and byte-level fixtures (including
standard, Chess960, special moves, clocks, null, empty/editor policy,
invalid bytes and alignment), full correctness and benchmark suites,
cold/warm, Node/browser/runtime and real downstream tests. Benchmark
native operations, not compatibility wrappers, as the primary
performance claims; publish comparable adapter results separately.
Record wins, regressions, allocations and actual retained memory,
not just payload sizes. The current JS 0.7.0 candidate is not the final
architecture; reconsider its selection and release gates under this
ADR. No release or implementation migration is authorized by this
documentation-only commit.
