# 0.8.0 owner-side prepublication preflight — 2026-12-15

## Scope and decision

Engineering complete; ready for independent acceptance and owner decision. This is an additional maintainer-side verification, not the independent reviewer sign-off: the maintainer participated in the earlier implementation rounds. Do not self-certify task 6.4. No runtime or package changes recommended.

- Selected immutable package source: 6a23ed96f9474bdc15de1d080b259032fb268883.
- Engineering evidence revision inspected: 4f05dda8999899184882bb12fef8f440a462a24e.
- Both src trees: b920b2668fb219b14b1195a42637ce3ea7ef49c2.
- Fallback: 738eeb654ce64f302858006dd8e8486e76a5c2a0.
- Main observed at 1f64ce135d4e8940bd5fb7b2aeb4de4cbe8dab7c, ancestor of evidence revision. Remote implementation branch matched 4f05dda. No remote v0.8.0 tag. npm latest remains 0.7.1; 0.8.0 registry lookup returned E404.
- Final qualification 49520196952: 31/31 successful. Round17 49517543476: 19/19 successful. Prior bounded alternatives remain rejected.

## Fresh archive and installation

At 4f05dda rebuilt with Node 24.13.0 / npm 11.6.2 and packed. The independently regenerated archive matches the consolidated receipt exactly:

- gigachess@0.8.0; 209,984 compressed bytes, 666,472 unpacked bytes (previous consolidated receipt); 147 files.
- SHA-256: 86a521782f15fed9f9d2b22ec6022bf11ddfda70996af4b83c284d0b3c28d85b.
- npm integrity: sha512-bckrnEcf2g6+FuBecJ5vWyHRLdqt+idv5B6uk11Wnekd0QJfev/+pwRdqKAYMwMWy9if3w3Ogb3gLhmQt2HC0A==.
- THIRD_PARTY_NOTICES.md present. Package files exclude reference implementation. No runtime dependency.
- Fresh local tarball install: Node and Bun smoke pass. Deno unavailable on this server; consolidated Deno 2.6.0 receipt and successful hosted installed-runtime job verified, not a new local Deno execution.
- Current final-shared-boundaries rerun: 112 king/rook pairs, 3,472 roots, 832 allowed/2,640 refused, zero skips, five invalid EP and twelve rights checks; all assertions pass.
- Repository description/topics already updated. Release workflow exists, validates version/test/official gates and verifies public registry and installed smoke; NPM_TOKEN secret name exists (credential validity not tested; no secret value read). Tag push triggers actual publication. Do not create or push a production tag before authorization.

## Numerical disposition recommendation

Rechecked all 48 final independent-process cells in archived raw artifacts: 32 samples per A/A2/B/F arm, identical input/output digests and counts/reps, no structural discrepancy. Eight deficits significant against both published controls and twelve other control-relative signals, matching the 20-entry ledger. This check verifies reported classifications and raw structure; it does not re-estimate bootstrap intervals independently.

Recommend accepting the eight dual-control exceptions with explicit disclosure: Linux22 FEN parse .993/.991 and perft .971/.969; Linux24 FEN write .979/.988 and perft .991/.986; Windows22 FEN write .992/.994 and perft .979/.992; Windows24 binary write .947/.939 and perft .986/.976 (B/A and B/A2 respectively). The bounded hash-only patch improved encoding but significantly worsened other workloads, so retain the qualified source.

Also disclose twelve one-control/fallback signals, particularly Mac24 legality and Mac22 decoding. They are not proven against both published controls, not proven absent. Accept the cold-root import diagnostic and full-export bundle increase only as explicitly documented functionality/performance tradeoffs, not universal nonregression. Do not claim physical UI frame latency equivalence from six controlled application blocks.

Final 0.8.0 actual million-corpus repetition: 999,904 nonempty of 1,000,000 source records, 67,507,026 plies; every compared digest matched. Checked x64 1.200x, ARM64 1.180x; trusted x64 1.946x, ARM64 2.310x versus 0.7.1. Certified logical projection vs equivalent full snapshots: x64 19.021x (59.796s to 3.144s), ARM64 14.536x (61.942s to 4.261s). Projection excludes admission and is a three-block scale screen, not a published-package speedup.

Private immutable full frontend suite: 3,235/3,236 tests passed in both arms, 406/411 files passed, identical five failing identifiers, zero candidate-only failures, both typechecks pass. Recommend not blocking library publication on established application baseline failures, but preserve separate application remediation and owner approval; no assertion that the private suite is green. Public migrated suites passed. Do not merge downstream pins before the actual registry version exists.

## Final release sequence (not executed)

1. Independent reviewer confirms the definitive dossier and explicitly recommends dispositions on all 20 performance signals, cold/bundle diagnostics, private baseline failures and application timing scope. Owner separately accepts residual exceptions and authorizes publication.
2. Mark task 6.4 and archive the OpenSpec, recording reviewer and owner decision. Keep selected package/runtime unchanged. Confirm main has not diverged; merge only accepted branch, preserving all source and review evidence. Rebuild and verify exact SHA-256/integrity above at the intended main revision before release.
3. Verify npm 0.8.0 absent and tag absent. Confirm package version 0.8.0. Only after approval create/push v0.8.0 at accepted main commit; this triggers existing Release workflow. Observe workflow result and confirm npm version/latest, registry tarball integrity and gitHead matching actual tagged commit. Do not push tag on a failed preflight.
4. Verify fresh registry install and published exports. Then update all three downstream migration branches to exact registry 0.8.0, regenerate only necessary lock entries, and rerun consumer checks before separate merges/releases.
5. If publication fails, diagnose without overwriting existing versions or moving a public tag casually. If package is already published and a defect is found, use corrective version and consumer rollback pin; preserve 0.7.1.

**READY FOR INDEPENDENT ACCEPTANCE — publication HOLD.** No remaining implementation task identified. Only independent and owner disposition/authorization outstanding.
