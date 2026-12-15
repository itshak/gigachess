# GigaChess 0.8.0 — definitive engineering handoff

**Selected candidate:** 6a23ed96f9474bdc15de1d080b259032fb268883.
**Qualified source tree:** b920b2668fb219b14b1195a42637ce3ea7ef49c2 (identical to 16a8686 and Round 17 2b2ca3c).
**Fallback:** 738eeb654ce64f302858006dd8e8486e76a5c2a0.
**Consolidated archive:** 209984 bytes; SHA-512 npm integrity sha512-bckrnEcf2g6+FuBecJ5vWyHRLdqt+idv5B6uk11Wnekd0QJfev/+pwRdqKAYMwMWy9if3w3Ogb3gLhmQt2HC0A==. Every shipped dist file matches 16a8686's fully qualified archive; this archive's Node, Bun, Deno and strict external declaration checks all pass. Test and evidence commits after the candidate do not alter the selected package or source.

## Selection decision

Retain preferred runtime; reject both bounded alternatives. Combined run 49524036653: four completed configurations, two macOS jobs cancelled. The completed data is sufficient to reject combined legality reversal (4.6–8.9% loss in legality vs preferred despite 9.1–12.8% binary encoding gain). Do not count cancelled jobs as passed. Hash-only run 49526251837: 3/3 completed; 24 lanes, 40 paired blocks each, independently verified input/output and timed sink equality; supplementary replay output digests all match.

| Hash-only R/B | Windows Node24 | macOS Node24 | Linux Node22 |
|---|---:|---:|---:|
| Binary write | 1.101 | 1.096 | 1.108 |
| Legality | .988 | 1.085 | .997 |
| Perft | .921 | .962 | .993 |
| FEN write | .966 | .906 | 1.021 |

Windows perft CI [.917,.934] and Mac FEN write [.878,.948] establish adverse signals despite strong encoding gains. Mac checked-word supplementary replay ratio .843, but duplicate same-runtime A2/A .879; do not attribute entirely to hash algorithm. No further runtime alternatives recommended. Rejecting a patch is an engineering conclusion, not a failed correctness gate.

## Candidate exception recommendation for independent acceptance

All 20 previously identified significant control-relative cells are retained in evidence/primitive-exception-ledger.json. Eight deficits are significant against BOTH independent published controls, listed below. Recommend accepting these explicitly, rather than promoting the rejected alternatives. This is not automatic waiver or publication authorization.

| Context | Operation | B/A (CI95) | B/A2 (CI95) |
|---|---|---:|---:|
| Linux22 | FEN parse | .993 [.988,.999] | .991 [.989,.996] |
| Linux22 | Perft | .971 [.969,.973] | .969 [.963,.974] |
| Linux24 | FEN write | .979 [.979,.980] | .988 [.987,.989] |
| Linux24 | Perft | .991 [.989,.993] | .986 [.985,.988] |
| Windows22 | FEN write | .992 [.982,.998] | .994 [.984,1.000] (upper bound unrounded below 1) |
| Windows22 | Perft | .979 [.978,.982] | .992 [.989,.996] |
| Windows24 | Binary write | .947 [.931,.959] | .939 [.924,.964] |
| Windows24 | Perft | .986 [.977,.996] | .976 [.968,.984] |

Twelve other control-relative signals are not established against both published controls: Mac22 binaryRead/perft, Mac24 legality, Linux22 binaryRead/binaryWrite/SAN parse, Linux24 FEN parse/binaryWrite/SAN write, Windows22 SAN parse, Windows24 legality/FEN parse. Full A/A2/B/F ratios and unrounded confidence intervals are in the exception ledger and archived raw samples. In particular Mac24 legality .930 [.877,.993] vs A and .945 [.889,.996] vs fallback but inconclusive vs A2; Mac22 binaryRead .925 [.895,.986] vs A and .904 [.871,.982] vs fallback, but A2/A .941 [.838,.972] and B/A2 inconclusive. Do not declare them nonexistent; request explicit reviewer assessment. Preserve fallback gains where relevant, but do not claim strict universal nonregression.

New local diagnostic trade-offs: root cold import median 55.44 ms, B/A .750, A2/A .984; warm arbitrary FEN parse B/A 1.127, A2/A .985. Full root-export minified+gzipped 44,967 -> 51,612 bytes (+14.8%); core 40,397 -> 45,822 (+13.4%), excluding external assets; these are full-export, not per-consumer tree-shaken sizes. Local 50K allocation/GC diagnostic counts 32 for B vs 33–36 controls; elapsed median 320ms vs 297/301ms. Do not treat three local samples as strict significance. Exact 0.8.0 official bundle and other gates passed 24/24 in each of eight configurations; new functionality accounts for additional API code, and memory/size costs are disclosed. p50/p95 CPU/wall and memory summaries regenerated directly from 48 isolated raw cells. Two real million-game runs with exact digest parity preserve substantial practical replay gains. Certified projection is within-candidate and excludes admission, not published-package speedup.

## Final correctness and supplementary measurements

- 8/8 shared pinned Rust fixtures byte-identical, including newly imported moves2 and position keys. Extended Rust oracle 125,585 legal-word/resulting-Board96 comparisons across 6,081 positions, 719 real positions, all exact.
- Final shared boundary witness suite: 112/112 single-rook file pairs both colors, 3,472 root positions, 832 allowed and 2,640 refused. Independent chessops checked/generator/perft parity, SAN, checked replay, prepared/certified admission, strict export, compatibility adapter, full undo. Five additional invalid EP field/binary cases; twelve castling-rights field/binary checks.
- Pinned independent Rust movetext parser oracle: 222 cases (211 accepted, 11 refused), 100 real games, zero byte/error ply/token mismatches. Existing strict/tolerant parser, annotations, variant and null suites passed. No production code change.
- Native threshold SEE: ordinary/EP/promotion/branching/terminal category diagnostics, 32 paired blocks each, legal/geometric modes and custom material values on specialized cases, exact-score threshold predicates (score−1, score, score+1). All timed outputs equal. Warm move ratio range 1.039–1.340, warm square branching 1.765; promotion move and cold terminal move CIs cross 1. Small specialized groups (3 promotion captures, 5 EP) are witnesses, not population estimates. Dedicated benchmark in evidence/see-category-qualification.json.
- Tree/adapter representative public outputs: 17 games including nested variations/comments/NAGs, 33 paired independent-process blocks, full exported tree and adapter history/endpoint digests exact. B/A 1.018 tree, 1.066 adapter; A2/A .946/.989, shared-server diagnostic not causal UI guarantee. Existing full consumer tests and UI performance assertions pass where baseline permits.
- All source-to-test anchors and historical applicability in gc050-final-disposition.md and audit.md. New tests registered in future ordinary CI; no expensive requalification of unchanged source.

## Consumer migration

Public exact-package tests GigaBoard 489/489 and ChessCoachPal 460/460, original qualification and isolated branches retained. Fresh private immutable-source export and frozen lockfile install of current authorized source, using published 0.7.1 vs only the replaced consolidated 0.8.0 dependency: both typechecks pass; both 406/411 files pass, 3235/3236 tests pass, five identical failing file/test identifiers, zero candidate-only and baseline-only identifiers. Both manifests unchanged; baseline restored. Two performance-related test-file results pass in both arms. Full suite wall clocks 202.48s and 188.62s respectively, not controlled latency proof. Earlier unpinned private snapshot had 22 baseline failures; superseded for exact-source release handoff. A private migration branch based on the immutable tested source exists; private pin and full test logs retained only in authorized private repository/infrastructure. The private baseline remains red; reviewer/app owner must decide whether it blocks adoption. No dependency lockfile change before the actual registry release; all three downstream integration branches exist, no production merges.

### Final controlled application timing receipt

The last engineering evidence supplement is complete. At the same immutable
private source with frozen dependencies, 18 fresh Vitest processes (six
counterbalanced A/A2/B blocks) exercised actual board stepping, move navigation,
native adapter and move-input tests. Each process passed all 32 tests; total
576/576 test executions, identical outcomes. Median paired B/A throughput
0.997640, duplicate control A2/A 1.008590, B/A2 0.995471. Median summed test
durations A 1807.43 ms, A2 1794.12 ms, B 1808.10 ms. No meaningful adverse
signal in this bounded screen; six blocks do not prove strict statistical
nonregression or hardware/browser frame latency. All substituted dist files
were checked against the respective package extractions; the original installed
0.7.1 was restored and both manifest checksums verified. Raw aggregate without
private test identifiers in evidence/private-consumer-ui-aggregate-080.json.
Private logs remain on authorized infrastructure.

Task 5.4 is engineering-complete for representative native/adapter/application
UI work. Physical desktop frame timing remains outside this measurement scope.
The pre-existing private failures in the full suite still require disposition.

## Independent reproduction

1. Check out selected immutable candidate, build with npm ci and npm run build, npm pack --json; compare integrity above. For code identity verify git rev-parse HEAD:src. Inspect evidence/consolidated-pack-receipt.json and exact run 49520196952, plus Round17 49517543476. npm 0.7.1 integrity remains sha512-18du0WSMd/ADA6lPM+Of6xsDlkUSIzCy52Y//fpHB9fQVXpHl8r4lRPmAa50YndSXL05rQmoCZpbiUWQGvJpyA==. The published gitHead/tag tree is identical (see previous dossier).
2. Use the latest evidence revision for new test harnesses only, verify src tree and package inputs match selected candidate. npm test, npm run test:board96, node tests/final-shared-boundaries.mjs. Build approved Rust 76dab009047e4e852b204f230fa4eb25ac49e82c examples/board96_oracle; BOARD96_ORACLE_EXTENDED=1 BOARD96_ORACLE=/path/to/oracle node tests/board96-960.mjs. Copy tests/movetext-oracle.rs to approved Rust src/bin/movetext_oracle.rs; cargo build --locked --release --bin movetext_oracle; GIGACHESS_MOVETEXT_ORACLE=/path/to/bin node tests/final-movetext-oracle.mjs. No restricted research source is necessary.
3. Inspect raw final-isolated and bounded-hash-only directories, compare A/A2 controls, CI intervals and exact digests. Reproduce the three local diagnostics using pinned package dist paths, as shown in the scripts. SEE category benchmark uses repo-built dist and CC0 real corpus. Cold import and GC diagnostics are limited to one host; repeat only if reviewer considers the observed costs unacceptable.
4. Verify migration branches and private aggregate in authorized environment. No private sources/logs in public artifacts. Rerun application checks after actual registry lockfile update.
5. Review residual task 6.4 (independent numerical, baseline and owner disposition). Assess the scope and limitations of the now-completed representative UI timing receipt alongside the consumer correctness results. All 35 implementation-agent tasks are checked; independent acceptance is deliberately not self-certified.

## Release control

No publication, production tag, main merge or OpenSpec archive. Do not resume speculative optimization. Independently review the selected candidate and explicit exceptions; owner must approve before publication. If rejected, retain 0.7.1 and preserved fallback. If approved, validate the exact selected archive, use normal repository publication procedure and verify npm integrity/gitHead. Resolve downstream dependency-only updates after registry availability. Do not overwrite existing published versions.

**READY FOR INDEPENDENT ACCEPTANCE.** Engineering implementation and qualification complete. Independent disposition of the explicit performance exceptions and existing private baseline failures remains mandatory. Production release remains on HOLD pending independent acceptance and separate owner authorization. No additional speculative source change recommended.
