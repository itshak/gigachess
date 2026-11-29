# Design — direct native Board with Board96 interoperability

## Baselines and evidence
Pin npm 0.6.0 + source tag, Rust 0.2.0 e95637db, and JS integrated RC
d8a9e05 plus policy a13743d. Retain rounds 1–5 and peer/browser artifacts;
previous 88/96 speedups are from standard-only kernels, not native Chess960.
See ADR-021 and prior-candidate/ for full historical experiment scope.
Do not inherit prior completion flags as final native-Board acceptance.

## Architecture
Use 96 bytes / 24 u32 words, explicit LE metadata, roles/color masks, cached
king squares, actual rook coordinates, clocks, hash/checkers. Prototype
direct Uint32/Int32 and scalar access, avoid accessor wrappers, Set or
SquareSet allocations in hot loops. Compare typed-array and arena ownership
where justified; JavaScript alignment and heap overhead are not Rust's
32-byte aligned Copy object. Native Color target Black=0/White=1. Audit
every indexing, hash seed, pawn direction, turn, adapter and consumer use.
If a measured native difference wins, preserve Board96 wire conversion,
publish rationale and measure its cost. No BigInt in hot bitboard loops.

Native Board owns one full-state representation for both variants.
FEN/import/editor builds validated state; setup metadata (including old
promoted flags/empty or arbitrary positions) may live in a distinct
explicit setup value, not an alternative rules engine. Define boundaries
for playable FEN, u16 limits and clock overflow with Rust; do not silently
truncate. Cold initialization must still support legal chess operations.
Consider synchronous canonical hash constants, explicit readiness and
validated recomputation at binary boundaries. Do not export stale caches.

Movegen, mutation, legality, replay, clone/undo, SAN/UCI/FEN, repetition
operate directly on the authoritative state, with no old Board conversion
or replay length threshold required merely for conversion overhead.
Consolidate functional Position helpers as direct native methods or
non-owning explicit projections. Remove redundant legacy representations
after differential tests. Compare full-copy snapshot versus compact delta
undo and caller-owned workspace; no aliasing or hidden global state.
Retain specialized private perft only if measured and root state/caches
are exact. Reuse proven guard, XOR, known-role, early SAN, paired emission
and shared-mask algorithms; benchmark remaining hash/geometry/pawn/fused
child/rank scan hypotheses from prior-candidate, preserving negative results.
Reject slow PGN incremental implementation unless a better measured version
emerges; clarify buffered feed semantics and test chunk/corruption/ownership.

## Public native API and adapters
Prototype minimal native primitives (names illustrative): Board.fromFen,
fromBinary/encodeInto, clone/copyInto, make/playChecked, undo/restore,
legalMovesInto (count), countLegalMoves, visitor, parse/render, key/checkers.
Decide exact signatures with measured direct operations; API changes need
not exceed an artificial percentage to simplify architecture. Document
native ownership, typed views, editing, validation and trusted inputs.
Do not silently detach a formerly mutable ref; replace/remove with explicit
migration. Keep externally documented chess.js/chessops APIs, including
error/move/castling behavior, via separate adapters; chesstree feature
parity retained. Audit root/core/fast entries and reduce duplicated caches
or code where beneficial. Adapter overhead never sets native design.
Update native specs and migration examples for actual selected signatures.

## Board96 contract and consumers
The shared-native-board spec is byte-identical with the Rust change.
Assert Rust size/alignment/offsets with safe tests; explicit codecs handle
endianness, padding, absent rights and checked caches. Use versioned envelope
or explicit version argument outside 96 bytes. Export into caller buffers,
decode aligned/unaligned without FEN. No raw memory transmute. Trusted fast
decode must have a documented input provenance and cannot make invalid Rust
enums or unsafe reads. Golden fixture corpus generated independently in both
repos; include per-ply exchange and byte corruption tests. Storage codecs
can remain compressed. Coordinate pinned actual versions with CBVault,
BlindBase tandem backend/front end and GigaBoard; update call sites,
not engine duplication. Validate regenerated/old database data, puzzle
setup/solution and opponent prep. Private BlindBase tests on aiserver,
not GitHub CI; keep job disk budget around 5–6GB, no full Mega database
in CI. Open-source GigaChess/CBVault/GigaBoard heavy matrix on GitHub CI.

## Acceptance
Use equivalent workloads with both published baseline and current RC,
ABBA/counterbalanced repetitions, independent processes, raw JSON and
variance. Target >=20% geometric improvement vs 0.6; require >=3%
repeatable improvement, no >5% critical regression unless repeat confirms
and explicit owner performance exception. Prefer common 96B when near tied;
architecture simplification can justify API break without a minimum speed
threshold. All correctness gates mandatory, no exceptions. Test all 24
official quick gates, complete extended perft/movegen, six deep positions,
all 960 starts, overlap/swap castles, null, EP, promotions, malformed words,
golden wire/key/repetition, cold/warm and ownership. Use Linux/Windows x64
and ARM where available, macOS ARM, Node22/24, Chromium/Firefox/WebKit
long calibrated samples and simulated UI, Bun/Deno, fresh process GC/cold.
Investigate RC Chromium movegen/FEN and cold regressions. Compare pinned
drumevp source/published, chessops, chess.js; report WASM separately.
Verify native and adapter package clean installs/declarations, downstream
native consumers and migration; report all losses. Final README, repo
About, changelog, ADRs/specs, version and migration accurate. Publish only
after exact final source gates and coordinated Rust contract acceptance.

## Owner decision — native-only cutover
No backward-compatible native object API, public legacy entry or runtime
fallback is permitted. Root/core/fast SHALL use Board96; the old implementation
is a development-only reference under src/reference, excluded from npm
tarball and production dependency graphs. Chess.js/chessops/chesstree
interfaces use Board96 exclusively for playable state; editor values are
not a chess runtime. Migrate actual downstream source and pin one candidate
version rather than keep an adapter that reconstructs the old native Board.
