# Source audit and implementation handoff — 2026-12-14

Planning-only review. Findings labeled present/partial/gap are based on
source inspection, not a new JS test run. Every correctness row must
receive an independent regression result before closure.

## Immutable baselines

- JS npm gigachess@0.7.1; registry gitHead and tag peeled commit
  7be5db30c367956f2912944097f69100a3b887aa; integrity
  sha512-18du0WSMd/ADA6lPM+Of6xsDlkUSIzCy52Y//fpHB9fQVXpHl8r4lRPmAa50YndSXL05rQmoCZpbiUWQGvJpyA==.
  Registry metadata verified; fresh tarball install is task 1.1.
- JS main 1f64ce135d4e8940bd5fb7b2aeb4de4cbe8dab7c differs from tag only
  README and logo. Repository itshak/gigachess.
- Existing unmerged explicit variant branch acce4f3f0c7c98e5412bad619a40a480a0a701b7.
  Contains fromFenWithVariant, withVariant, variant accessor and portable
  fixture; reconcile rather than reimplement or blindly merge.
- Rust published 0.5.1, 76dab009047e4e852b204f230fa4eb25ac49e82c;
  published registry checksum 22c969da2e614fc4d78290ac210ccd406aa9c7d739896bdca9e9d16819118c5c.
  Read source changelog, release notes and final review.
- Rust research consolidation 471b176b758e68e63864be7d520d960a479e86ea;
  research dossier a78bcfb929dcef3bf29e8ca92b5cac3305febb8a.
  Reachability 1a65d47740e5eb60fa82d1606f62a0edfc7921c1.

## Published Rust correctness and capability inventory

| Source / release | JS main inspection | Disposition |
|---|---|---|
| 0.2.0 checked promotion nibble, full-cache trusted replay | nativeBoard96.ts:102 legal rejects reserved promotions, transition maintains checkers and loaded hash | Present in native path; exhaustive cross-entry tests |
| 0.3.0 d41726a6: Board96 LE, explicit field import, canonical absent rights, saturation, X-FEN | fromFields/validate/fromBinary/encodeInto, transition, FEN scanner already native | Present in core; check binary/cache and text equivalence |
| 0.3.1 e18a695b: null increments fullmove only after Black | JS 0.7.1 changelog, transition null branch at 394 | Already released; preserve and test undo/saturation, PGN numbering |
| 0.4.0 0a4f6a46 explicit variant | main fromFen boolean/inference, byte 78, no fromFenWithVariant; unmerged acce4f3 | Confirmed API gap on main; integrate branch and extend metadata propagation |
| 0.4.0 explicit variant in consumers | chesstree.ts:306 defaultGame hardcodes standard, :340 fromFen(rootFen) without authoritative variant | Confirmed source gap: test Chess960 tag with castling-free/standard-looking FEN; preserve adapter contract |
| 0.4.0 0a4f6a46 MoveEvent | no equivalent exported native move-event contract; nativeChess has adapter-specific verbose description | Add shared native facts and portable fixtures |
| 0.4.0 5e45394c/8ff8e36c geometry/SEE | attacks.ts helpers and movegen pins exist, not complete Rust native public geometry or SEE API | Reuse low-level masks, port missing semantics, independent exact oracle |
| 0.4.1 12217a72 legal EP, square threshold SEE | nativeBoard96.ts:361 hasLegalEp; :601 repetitionKeyHex; SEE absent | Retain legal EP, verify Rust parity; add exact/threshold SEE |
| 0.5.0 208ae201, 80f97e43, d7a3fbed native safety | legal validates numeric word, roleAt/colorAt bounds, legalMovesInto checks 256 words; JS no Rust MaybeUninit/PEXT boundary | Audit all public numeric/typed-buffer capacities and recursion/resource errors; language-specific implementation |
| 0.5.0 f0f7425f logical equality vs cache repair | Board96 logical/repetition compare and private refresh/ensureHash; public encodeInto validates caches | Preserve identity distinctions; explicit private refresh before cache-dependent boundary; no stale public state |
| 0.5.0 91a06074 castling, FEN, EP, codec | See GC050 ledger below | Reproduce exact witnesses on current JS, patch failing paths |
| 0.5.0 7bc09498 hypothetical occupancy, stream error parity | attacks.ts and nativeBoard96.ts private attackers removed parameter; no shared native geometry API | Carry removal/blocker distinction into geometry; test codec precedence |
| 0.5.0 251be247 measured movegen dispatch / perft | nativeMovegen96.ts fused pins/checks, private compact perft | Compare only applicable independent optimizations; no Rust ISA assumptions |
| 0.5.1 15685a57 FEN direct byte decode | nativeBoard96.ts direct ASCII scanner accumulates role/color masks and hashes | Already analogous; measure incremental candidate only |
| 0.5.1 3cf15755 reuse SAN legality admission | chesstree parseSan then playTrusted already avoids repeated check; nativeChess and notation may duplicate work | Audit all call sites and measure same-output fusion |
| 0.5.1 e05d93d3 stop SEE when no next recapture origin | no JS exact SEE | Include with exact model and independently test |

Read Rust full review at
https://github.com/itshak/gigachess-rs/blob/76dab009047e4e852b204f230fa4eb25ac49e82c/reviews/final-independent-050/findings.json
and remediation diff 91a0607499a1186d131bb6f64b0de050c7375e30.
The following ledger maps all 18 findings, not a claim all are JS bugs.

| Rust finding | Source observation / planned JS verification |
|---|---|
| GC050-001 Chess960 castle from check | Native castleLegal already tests cached current checkers, original rook transit, final occupancy. Preserve, test exact white witness 7k/8/8/8/8/8/8/RK5r w A - 0 1, b1a1 refused; black mirror and stationary/swap. Stale-cache new kernels require fresh safety. |
| GC050-002 phantom EP | validate checks rank, target vacancy and opposing pawn, legal checks victim. Reproduce k7/8/8/6P1/8/8/8/7K w - f6 0 1; setup adapters may differ but cannot play invalid. |
| GC050-003 off-rank right | validate checks active king/rook home rank. Test 4k3/8/8/8/8/8/4K2R/8 w H - 0 1 and correct inactive-king cases. |
| GC050-004 partial word | fromMoves2 rejects odd length, copies odd-offset view; packedMove.ts:152 packedToMoves constructs Uint16Array with byteLength shifted right and raw byteOffset: confirmed truncation/unaligned-view gap, also host-endian assumption. Fix checked boundary without changing raw numeric packing contract. |
| GC050-005 trusted formatter before legality | nativeBoard96.ts:527 toSan trusts word and may playTrusted; keep documented trusted renderer separate from checked SAN export, ensure malformed e2e5/null/promotion input rejected before it is called. Audit actual exported ingestion paths. |
| GC050-006 zero-spelled castling | parseSanCandidates normalizes zero to O; verify PGN tokenizer and strict codec, retain permissive external contract. |
| GC050-007 joined delimiters | src/pgn.ts parseMovetext has separate tree parser; differential attached comments/nags/numbers, unclosed comments/variations and malformed NAG, no blind replacement. |
| GC050-008 workload gates | new exact npm 0.7.1 controls, all historical gates, report losses. |
| GC050-009 archive attribution | inspect THIRD_PARTY_NOTICES and npm tarball inclusion; preserve MIT attribution for any adapted source, no GPL implementation. |
| GC050-010 native indices narrowed | JS Number safe integer and typed-array range semantics, audit offsets/counts/witnesses, avoid bitwise narrowing of long record indices. Rust usize migration not literal port. |
| GC050-011 duplicate attack backend | JS lazy split32, cold ray and root/fast module caches are deliberate; audit duplicate initialization and readiness, no native BMI2 port. |
| GC050-012 common start reparse | startWords template already exists; arbitrary FEN batch still constructs per replay. Compare owned start reuse. |
| GC050-013 exchange state rebuild | no JS native SEE; test direct split32 and role/occupancy reuse, no duplicate persistent board representation. |
| GC050-014 package/docs contract | npm tarball, declarations, export and migration receipts. |
| GC050-015 dormant experiments | reference excluded from package; audit actual production graph, no second playable Board. |
| GC050-016 incomplete timed checksums | per-ply independent parity and equal demand-specific sink signatures before timing. |
| GC050-017 text/intermediate collections | fromMoves2 already direct native, odd-offset copies and FEN start boundary remain; prototype direct byte and native start. |
| GC050-018 undo cache coverage | full 96-byte snapshots vs logical/repetition equality, verify hash/checkers separately at each restoration. |

Additional source references: JS nativeBoard96.ts:44 roleAt, :89
castleLegal, :102 legal, :263 refresh, :272 validate, :306 binary,
:323 clone, :387 transition, :430 replay, :484 caller-owned undo,
:527 SAN. Native replay has no per-ply Undo; transition already
uses knownRole, skips rights processing after exhaustion and handles
specials. Do not count these as new improvements. Packed byte conversion
gap follows directly from typed-array constructor semantics; no test
execution performed in this planning task.

## Rust replay opportunity inventory

| Opportunity | Source/evidence | JS relevance |
|---|---|---|
| Fused event derivation and mutation | research demand output 536bdddb, isolated minimal 2e19b981 | High; JS no native event replay, avoid second decoding and per-ply objects |
| Minimal ordinary transition | same isolated candidate, million run 49314541787 | High, compare existing no-Undo transition not Rust undo baseline |
| Certified role planes | 95598d18, native 49318755421, consolidated 471b176b | High; split32 equivalent role decode only after occupied-square proof |
| Position-only demand and cache modes | 471b176b, 49324756391/49324756406 | High, private restricted state only |
| Shared start and byte certificate | 95598d18, 49318755411 | High for repeated batches; JS cannot borrow immutable arbitrary view |
| Checked prefix | 2832fde9 then 471b176b | High; existing checked role reuse already present; isolate event/validation costs |
| Full checked validation after stop | 1e7ecd82 then 471b176b | High; preserve suffix errors and cancellation |
| Checked branch-free role decoder | 9489372a, 49319058702 | Rust rejected (+2.9–7.6% latency); JS only optional independent control |
| Earlier general B1/B2/B3/B4 | 49248107631 | Mixed regressions; no unconditional adoption |
| Stronger reachability | 1a65d477, 49243111569 | Add conservative rules, no planner policy |
| Sequential LMDB header/move cursor | temporary PlyByte adapter 49318755421 | Driver responsibility, not JS library port |
| Feature-only / executable layout | 49319058831, 49324756414 | JIT/shape/layout lesson, not Rust compiler tuning |

Rust exact combined run 49324756391 successful 100K (6,717,385
half-moves): event B/A .80047, positions C/A .63152, early C/A
.80590, admission B/A .98677. Checked prefix B/A .72143,.70571,
.79191,.76725; full observation minimal tail C/A .71927,.74477,
.74178,.81343. Whole-record checked and prefix-only are not same work.
Million 49324756406 successful 996,160 nonempty games / 66,636,922
plies: event .86426, positions .69134, early .86460, admission .98324.
Both use independent parity, 30 paired blocks. Not JavaScript timing.

Constituent native 100K 49318755421 B/SCID .771827
[.768020,.780979] (warm verified sequential scan, excludes admission).
Exact consolidated native million 49324926443 failed due to receipt
path after successful import, no timing. Default strict primitive
gates both pass with identical executable text; enabled Magic/PEXT
fail, macOS cancelled. Independent variants 49326332828 pass all 960
starts, 1,136 games / 68,069 plies, both backends. Rust publication
not approved. Use correct published source for factual parity and
qualified experimental algorithms as hypotheses.

## Portable fixture inventory

From pinned Rust tests/data: board96-v1.tsv, moves2-v1.tsv,
position-keys-v1.tsv, replay-state-v1.tsv, explicit-variant-v1.tsv,
move-event-v1.tsv, native-geometry-v1.tsv, native-geometry-see-v1.tsv.
Compare existing JS fixture hashes before importing; preserve shared
vectors unchanged, note exact generator versions and any new additions.
Retain Rust independent_input_boundaries, independent_archive_positions,
independent_cache_oracles, native_variant_events, native_geometry_see,
repetition_parity and consolidated certified replay tests as oracle
requirements. Reproduce independently in JS; do not treat agreement of
two implementations sharing a bug as independent proof.

## Agent assignment

Implement this OpenSpec on aiserver in a separate branch/worktree;
read proposal, design, specs, tasks and this audit in full. First
deliver correctness-only checkpoint and complete source-to-test ledger
for every Rust release/fix; then add native primitives, then independent
performance ablations, then exact combined qualification. Keep all
tasks unchecked until evidence exists. Do not develop on the owner's
Mac, publish packages, alter production consumers or reopen Board96.
Public heavyweight testing on GitHub Actions, private apps/data only
on authorized aiserver. Return immutable source revisions, exact runs,
raw evidence, negative results, API migration decision and independent
review dossier. No final release approval implied.
