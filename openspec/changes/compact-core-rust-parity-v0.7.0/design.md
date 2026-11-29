> **Owner policy update (2026-11-29):** [ADR-021](../../adr/021-native-first-performance-versioning-and-shared-board.md) supersedes compatibility-first and legacy-object retention requirements below. Reopen native Board selection: first benchmark a directly implemented Rust v0.2.0-shaped 96B full-state layout including Chess960. The 88B replay-only candidate is not release-approved. Pre-1.0 native API breaks are permitted for performance or architecture, with migration; optional chess.js/chessops adapters remain supported. Reconcile detailed tasks/specs before acceptance. This records policy, not completed implementation.

# Design

## Baselines and evidence
Freeze npm v0.6.0, source tag v0.6.0 and current main (60547be, same
production source as f700465); record any divergence. Rust reference:
v0.2.0 and its archived 43-round experiments and release REPORT.md.
Read JS Phase15/22 reports and earlier patches before new work.
Phase22 retained canonical template, early SAN, flat leapers, compact
split32 rook tables, targeted legality and scalar hashing. Folded hash,
alternate LocalOut buffers, extra leaf paths and popcount tables were not
retained; revisit only with a new hypothesis tied to changed state layout.
Do not rerun already settled experiments without documenting why.

## Logical representation
Six role masks intersected with white/black occupancy; combined occupancy
derived or retained only if evidence favors it. Explicit side, king
coordinates, castling rights with original rook squares, EP, clocks,
Chess960, cached checkers, split Polyglot key. Preserve JS promoted metadata
and all supported permissive FEN/clock semantics; no silent truncation.

| Candidate | Payload hypothesis |
|---|---|
| A | Existing mutable object reference implementation |
| B | 104B: eight 64-bit masks, 16B caches, 16B metadata, 8B promoted |
| C | 96B: Rust-like 64B masks, 16B caches, 16B metadata; promoted sidecar if needed |
| D | 88B: 64B masks, 16B caches, 8B packed metadata; derive kings or use lossless encoding/sidecar |
| E | Flat monomorphic scalar split32 fields (no fixed heap-size claim) |
| F | Contiguous arena with fixed stride and explicit ownership, depth-indexed search scratch |
| G | Overlapping slider or three-bit role planes, optional derived pawn mask |

B-D are target payloads, NOT demonstrated full heap sizes. Metadata must
support all accepted clocks, noncanonical FENs, Chess960 rook coordinates,
absent rights and EP sentinels; prove roundtrip and overflow behavior.
If a sidecar/slow fallback is needed, measure it, count its memory and
preserve semantics. No arbitrary narrowing to u16 clocks or home-rank
rook assumptions for accepted inputs without explicit contract review.
Rust uses repr(align(32)) 96B; JS ArrayBuffer has different alignment and
headers. Measure retained heap, external/ArrayBuffer memory, allocations
and GC with independent boards and large pools; never equate payload with
total memory. Use split32 bit ops, not BigInt in hot loops. Compare
Int32Array/Uint32Array, scalar and arena without forcing a shared ABI.
A versioned portable snapshot is optional; never expose unversioned
internal layout as wire format. Shared moves2 stays unchanged.

## Transition and movegen architecture
One authoritative full-state transition family with ordinary role-known
XOR kernels and cold special paths (castling, EP, promotion, null).
Experiment independently with quiet/capture split, side specialization,
role-at-occupied decoding, king/rook rights clearing, EP relevance gates,
incremental hash deltas and cached checkers. Compare current clear/put path.
Separate transition from Undo capture; checked replay validates words
without unnecessary Move object materialization, trusted replay skips
validation only and neither drops full-state caches. Public reversible
API, compatibility and callback ownership remain safe. Undo stack may use
reusable typed storage with explicit lifetime; public undos cannot alias
scratch. Test reference semantics for mutable public bitboards, subclassing,
loadFen, clone, copyFrom, castling sets, board.pos/board.board and wrappers.
If direct mutation prevents efficient storage, evaluate explicit setters,
stable views and read-only snapshots with migration, not silent detachment.

Movegen: compare current general and standard kernels with role masks
intersected at use, unified check/pin geometry, empty-ray prefilters,
boolean attack probes, nearest-ray/HQ alternatives in split32, fused
pawn batches/count union/promotion gates, paired target emission and
known-role child transitions. Compare direct count versus materialization,
paired stores versus scalar, internal enriched u32 versus wire u16;
never change shared moves2. Preserve exact move sets and established order
unless separately justified as a documented JS-only API change.
Perft: compare existing 120B+metadata per-ply state, compact 6+2 masks,
copy-child vs make/unmake, depth arena reuse, direct leaf and fused
generate/apply/visit kernels. No hash-skipping outside private perft;
full-state visitor must expose exact caches. Nested/reentrant calls and
Chess960 fallback must not corrupt root or other live contexts.

Notation/hash: compare targeted legality on known role, direct UCI
parse/format and numeric sort key, early no-check SAN with discovered
check/EP/promotion/castling fallback and permissive-FEN guard, rank-wise
FEN scanning/emission, hash index/side folding, fixed pawn-home delta,
castle-right delta. Prior rejected folded/displacement hash, role-code
compression and HQ alternatives require a fresh measured hypothesis.
Retain existing optimized start template and sliding blobs unless an
independently superior alternative passes cold/loaded exhaustive parity.
PEXT, Rust SIMD and native compiler intrinsics are not JS port targets.

## Experiment selection and release gates
Run isolated A/B variants, then factorial combinations of strongest
non-overlapping wins; use ABBA/counterbalanced repeated independent
processes, equal work/corpora, pinned versions/runtime and machine metadata.
Measure cold import/initialization, warm first/steady use, JIT/GC,
allocation/heap, clone, checked/trusted replay, move application, count,
materialization, SAN/UCI/FEN/PGN, full/bulk perft, Chess960, hash and
browser frame responsiveness. Include setup-inclusive and kernel-only
lanes, never compare unmatched cache/output contracts.
Run on GitHub Actions Linux x64/ARM64, Windows x64/ARM64 where available,
macOS Apple Silicon, Node22/24; browser Chromium/Firefox/WebKit with
UI-load/long-task/frame latency lanes; Bun/Deno smoke. Keep aiserver
working sets small (5-6 GB per job), clean transient artifacts, use CI
for matrices. Record source hashes, exact parameters, medians, spread,
raw results, failures and negative findings. No fake results or selective
platform deletion. Run all 24 official quick gates and full npm tests.
Pin published/source drumevp, chessops, chess.js, previous npm gigachess;
include other credible pure-JS peers if supported and separate UltraChess
WASM warm/cold data. No GPL runtime code; MIT attribution for borrowed code.

Selection thresholds (research policy): target >=20% geometric throughput
gain over v0.6.0 on a predeclared equally weighted representative workload
suite; seek 1.3-2.5x replay, 1.3-2x full perft/mutation, 1.5-3x snapshot,
1.1-1.4x generation. These are objectives not claims. Require a repeatable
>=3% geomean improvement for release; no material (>5%) regression on
critical end-to-end, cold, UI or compatibility lanes unless explicitly
justified with evidence and owner approval. Report per-platform ratios
and all regressions; if targets missed, keep researching or request a
release decision, never manufacture a win. For an API break require a
paired compatible-vs-breaking design comparison: material repeatable
benefit (normally >=10% on affected representative workload or measured
memory/GC/UI gain), no comparably performant compatible alternative,
migration guide, downstream smoke, and explicit release acceptance.
Use evidence rather than byte-count or isolated kernel wins. Pure JS
competitive leadership should be maintained in comparable supported lanes;
any material lost lane requires documented investigation and acceptance.

## Correctness
Use Rust release replay-state-v1.tsv and existing key/moves2 vectors,
fixed cross-language source versions and a shared corpus; compare exact
per-ply FEN, castling, clocks, EP, checkers, SAN/UCI, Polyglot and legal
repetition separately. Check all 960 backranks and unusual Chess960
castles, null, pinned EP, promotions, malformed words (all 65536 in
representative boards), unaligned LE buffers and truncated checked inputs.
Independent chessops/chess.js and Rust oracle, seeded differential fuzz,
deep reference perft, full make/unmake and workspace restoration,
invalid input limits, ownership and reentrancy, late table initialization.
Publish fixture digests. Preserve existing tests and extend rather than
relax; regenerate both split32 blobs byte-exactly if touched.

## Migration
Inventory exports/declarations and public mutable state before changing.
Use internal prototype branches; no public breaking change solely for
architectural aesthetics. Update compatibility docs, ADR/config, CHANGELOG,
README, BENCHMARKS, package metadata and repository About with measured
results. Test registry-installed v0.7.0 and downstream GigaBoard/BlindBase
consumer APIs; release through normal authorized npm workflow only after
acceptance. Tag once, verify registry and release. No Rust release implied.
