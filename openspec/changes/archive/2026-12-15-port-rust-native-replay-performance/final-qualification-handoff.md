# GigaChess 0.8.0 — preliminary independent review handoff (HOLD)

## Immutable identities and scope

- Release-preparation candidate: `16a8686d4862ebd94ee4b47ee7670b8588cf943b`, tree `9d4cedaa11b10d9cd7c1452c1b2a48c5a463182c`.
- Its complete src/ tree is identical to Round 17 `2b2ca3cc4ad281fe4a735900e6e055ee8a778525`; packaging, documentation and qualification harness changed. No new runtime optimization.
- Fallback `738eeb654ce64f302858006dd8e8486e76a5c2a0`, successful [18-job run](https://github.com/itshak/gigachess/actions/runs/49513532844).
- Published npm 0.7.1: gitHead `7be5db30c367956f2912944097f69100a3b887aa`; integrity sha512-18du0WSMd/ADA6lPM+Of6xsDlkUSIzCy52Y//fpHB9fQVXpHl8r4lRPmAa50YndSXL05rQmoCZpbiUWQGvJpyA==.
- Published Rust reference: `76dab009047e4e852b204f230fa4eb25ac49e82c`.
- [Round 17](https://github.com/itshak/gigachess/actions/runs/49517543476); [new exact package qualification](https://github.com/itshak/gigachess/actions/runs/49520196952). Snapshot: 17/19 successful, two million jobs outstanding; newer run queued at dispatch. Do not infer success from scheduling.
- This document and evidence-only follow-up commit do not replace the immutable candidate.

## Evidence

Read audit.md and implementation-progress.md for original hypothesis-level data, source commits and findings. Round17 artifact-audit.json records SHA256 and lengths of 197 files in 17 artifact directories and 382 comparable raw/digest lane checks: zero mismatches or unequal sample counts detected. This is a structural audit of available files, not a declaration of universal semantic equivalence. Consumer tarballs are retained in the original public Actions artifacts, not committed here. The two pending artifacts are not represented.

Real 100K: 100,000 games, 6,717,385 plies; normalized corpus ff6a03c8e83a3727babc5064979edbee395502b14347f37922e97dbf62f42e3a. All compared digests match.

| Lane | Linux x64 | Linux ARM64 |
|---|---:|---:|
| Checked words | 1.148x | 1.157x |
| Trusted words | 2.033x | 2.438x |
| Checked odd bytes | 1.139x | 1.196x |
| Trusted odd bytes | 2.053x | 2.453x |

Fallback real-million: 1,000,000 source records, 999,904 nonempty, 67,507,026 plies. Checked endpoint 1.137x / 1.167x (x64/ARM64); trusted 2.216x / 2.410x. Round17 million projection and endpoints pending; no synthetic substitution. Projection controls read logical fields from public complete snapshots; they are not purpose-built projected paths.

## Primitive exception analysis

Focused Round17 samples: paired median A/B, A/A2 shown in parentheses, higher is faster. Mac ARM Node24 binaryRead .912 (.964), binaryWrite .966 (.938), legality .945 (.954), perft .964 (1.031). Mac Node22 legality 1.076 (1.024), Windows Node22 1.111 (1.070), Linux x64 Node22 1.000 (1.041). All are same-process screens, not independent process qualification; do not infer cause or waive gate. Local source-ownership refinement won approximately 6–7% against fallback and passed 720,896 exhaustive words. New harness uses isolated V8 worker per lane/arm, separate A and A2 tarball downloads/extractions, published integrity, fallback source checkout, shuffled Latin-square blocks (32 measured, 12 warmup), 20x sample windows, equal input/output digests and timed sinks, raw CPU/wall/memory and paired bootstrap medians/CIs. A/A2/B/F identical-dist smoke passed; small same-code samples show variance, not a performance acceptance result.

## Correctness and consumers

All eight Node/platform Round17 jobs, three browsers, installed Node/Bun/Deno, and independent pinned Rust oracle completed successfully. Rust oracle: all 960 starts, 2,880 base positions, 67,110 transitions, 3,822 castles, 2,482 additional adversarial positions, 5,362 oracle positions. No observed discrepancies. Extended 68K+ specific oracle requirement not silently equated with 67,110 base transitions.

Primitive tests (640a7ff and inherited): 1,950 events, 18 shared geometry cases, 7,680 independent attacker/occupancy, 8,192 line/between, 1,320 ancestor/descendant nonpruning; SEE 54 shared cases, 2,116 exact move scores, 15,672 threshold checks, 1,658 square scores. Fused SAN: 16,120 moves / 36,776 alternatives. Prepared replay: 1,472 records / 90,530 plies including 960 layouts. Projected replay: 35,368 observations. See implementation-progress for exact scopes and earlier CI evidence. None substitutes for per-primitive performance qualification.

GigaBoard Round17 489/489, ChessCoachPal 460/460; private BlindBase 962/962 only on previous candidate. New package CI replaces only installed dependency from frozen lockfile, not unrelated packages; exact final installed public and private qualifications remain open. Existing consumer migration patches are in public job artifacts; no downstream merges, dependency publications or private uploads.

## Packaging / provenance

0.8.0 metadata and migration guide prepared; no runtime dependencies. Local package build/typecheck and installed Node smoke passed. Precommit package receipt local-0.8.0-pack.json: 207,447 compressed bytes, 658,873 unpacked. Tar includes LICENSE, THIRD_PARTY_NOTICES.md (missing from historical Round17 package), changelog, migration guide and declarations. No historical competitor figures rebranded as 0.8.0. New CI reuses pinned chess.js/chessops/drumevp competitive harness and separate WASM category; native extended perft scheduled. Final package, actual declarations and attribution still require independent review. No restricted research sources accessed during this checkpoint; historical admitted D11 experiment remains rejected and documented.

## OpenSpec disposition ledger

Only tasks with bounded completed implementation and correctness/experimental evidence are checked. Composite tasks stay open if any mandatory item lacks evidence.

| Task | Disposition / evidence or residual |
|---|---|
| 1.1 | Partial: audit pins, local registry receipt and CI integrity; final independently extracted controls pending. |
| 1.2 | Partial: audit maps all 18 GC050 findings, prior round source evidence; final release-by-release closure and reviewer audit pending. |
| 1.3 | Partial: dd6a121, c89d929, f673384, portable fixtures; exact downstream final qualification open. |
| 1.4 | Partial: 24 quick gates, real corpus and output digests, new independent controls pending. |
| 2.1 | Partial: dd6a121/c89d929/f673384, variant import/adapter tests, public consumers; private final coverage pending. |
| 2.2 | Partial: from-check witnesses and Rust 960 oracle passed; verify all requested occupancy/path combinations explicitly. |
| 2.3 | Partial: seven malformed FEN witnesses, noncapturable/pinned EP; complete boundary audit not closed. |
| 2.4 | Partial: native exhaustive word test, Round17 720,896, null and ownership suites; full cross-entry range/cache ledger pending. |
| 2.5 | Complete: 18cefeb/f673384, moves2-boundaries and strict-notation-boundaries, exact errors/offsets, unstable buffer rejection and adapter atomicity. |
| 2.6 | Partial: f673384 strict mainline and tolerant tree separation, attached delimiters/zero castle; full shared grammar/tree corpus reconciliation pending. |
| 2.7 | Partial: audit GC050 inventory; final provenance, ownership and remaining dispositions open. |
| 2.8 | Partial: eight Node jobs and pinned Rust oracle pass; extended perft and explicit 68K+ independent oracle outstanding. |
| 3.1 | Complete: 640a7ff native facts, move-event-v1 fixture and independent event tests. |
| 3.2 | Complete: 640a7ff geometry vectors and independent coordinate/occupancy oracle, pins/x-rays/EP. |
| 3.3 | Complete: 640a7ff native SEE, exact independent unpruned array oracle. |
| 3.4 | Partial: threshold correctness and no-recapture path; dedicated paired capture/promotion/pathological screen outstanding. |
| 3.5 | Complete: 640a7ff conservative reach signature, 1,320 ancestor/descendant checks and impossible cases. |
| 3.6 | Partial: exported root/core/fast vectors pass; per-primitive performance and final installed package open. |
| 4.1 | Complete: 11a0143 direct LE reader, framing tests, Round17 real aligned/odd timing and equal digest. |
| 4.2 | Complete: 11a0143/6c17344 prepared and owned replay, alias/cancel/reentrancy tests, admission-inclusive and retained memory measurements (including adverse). |
| 4.3 | Complete: Round4–8 known-role, position kernel, facts and role-directory experiments, rejected fused transition and D11 preserved. |
| 4.4 | Complete: bb17479 projection and certified facts, complete/early/endpoint checks and equivalent logical output controls. |
| 4.5 | Complete: 22b9b93/3f0344d private checker/hash demand, trusted-endpoint and table-readiness tests. |
| 4.6 | Complete: d754917 checked scope/tail/cancellation, checked-replay tests and matching prefix/full scope screens. |
| 4.7 | Complete: D11/direct role experiments rejected; raw and negative controls in earlier rounds, not repeated. |
| 4.8 | Partial: 25K/100K and previous million endpoint, Round17 million projection pending. |
| 5.1 | Partial: existing scanner and prepared starts, binary/SAN refinements; calibrated cold/arbitrary-start and isolated FEN still open. |
| 5.2 | Complete: 22b9b93 fused SAN, exact 16,120 moves/36,776 alternatives, paired raw data. |
| 5.3 | Partial: adapter/tree fixes and public downstream parity, representative end-to-end performance/metadata review pending. |
| 5.4 | Partial: 1,911 tests previous candidate, 949 public Round17; exact package and private final, isolated consumer patch branches pending. |
| 5.5 | Complete: native Board96 core and zero runtime dependencies; planner stays downstream. |
| 6.1 | Partial: Round17 correctness matrix green, 0.8.0 package CI dispatched. |
| 6.2 | Partial: old screens same process; isolated four-arm qualification and final perf exceptions pending. |
| 6.3 | Partial: pinned competitor CI scheduled, final package and private consumer pending. |
| 6.4 | Open: independent reviewer must review complete evidence and residual performance exceptions. |
| 6.5 | Partial: version/changelog/README/migration/package prepared; final benchmark graphics, fixtures, repo metadata, coordinated patches and owner acceptance outstanding. |

## Reviewer reproduction and release control

Check out immutable candidate 16a8686d4862ebd94ee4b47ee7670b8588cf943b. Review diff from Round17; verify src/ identical. Use npm ci, npm run typecheck, npm run build, npm test, npm run test:board96, existing CI workflows and attached run artifacts. Compare raw samples and digests rather than green status. See the registered final-isolated-primitives job for exact control preparation and command. Review benchmark output scope and every significant loss; repeat reproducible adverse lanes before any source remediation. Preserve fallback. If a runtime fix is needed, qualify a new exact revision and repeat consumers as appropriate.

No merge, production tag or npm publish before owner accepts independent engineering recommendation. On rejection preserve both candidate and fallback; keep 0.7.1 as published release. Before approved publication verify npm pack inventory, digest, install smoke, final source tree and migration patches; after owner approval follow repo release procedure and verify registry integrity/gitHead. If an approved future release needs rollback, pin consumers back to published 0.7.1 and issue a corrective version (do not overwrite published package).

**HOLD — REMEDIATION REQUIRED.** Outstanding: real million projection, isolated primitive exceptions, exact package/competitors, private retest and coordinated patches, full GC050/extended correctness/per-primitive performance, final documentation and independent acceptance.

