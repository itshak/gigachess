# GigaChess JavaScript/TypeScript 0.8.0 — independent engineering acceptance

Date: 2026-12-15. Reviewer disposition: **ACCEPTED — READY FOR PUBLICATION**.

## Scope and immutable identity

- Selected package source: 6a23ed96f9474bdc15de1d080b259032fb268883.
- Evidence: 6890c7929a416a77563220ea90909291bd5d4035.
- Runtime src tree: b920b2668fb219b14b1195a42637ce3ea7ef49c2; independently confirmed identical at selected, evidence, final run head 16a8686d4862ebd94ee4b47ee7670b8588cf943b, and Round 17 head 2b2ca3cc4ad281fe4a735900e6e055ee8a778525.
- Fallback 738eeb654ce64f302858006dd8e8486e76a5c2a0 (distinct runtime); published npm baseline 0.7.1 gitHead 7be5db30c367956f2912944097f69100a3b887aa; approved Rust 76dab009047e4e852b204f230fa4eb25ac49e82c.
- Fresh isolated npm ci/build/pack on Node 24.13.0/npm 11.6.2: gigachess@0.8.0, 209984 compressed bytes, 147 entries, SHA-256 86a521782f15fed9f9d2b22ec6022bf11ddfda70996af4b83c284d0b3c28d85b, integrity sha512-bckrnEcf2g6+FuBecJ5vWyHRLdqt+idv5B6uk11Wnekd0QJfev/+pwRdqKAYMwMWy9if3w3Ogb3gLhmQt2HC0A==. Package inputs unchanged between selected and evidence revisions.
- npm baseline live integrity and all twelve archived A/A2 pack receipts agree: sha512-18du0WSMd/ADA6lPM+Of6xsDlkUSIzCy52Y//fpHB9fQVXpHl8r4lRPmAa50YndSXL05rQmoCZpbiUWQGvJpyA==. All six final isolated fallback pins agree. Registry 0.8.0 and production tag absent at review check.

## Correctness

GitHub independently queried: final 49520196952 31/31 successful; Round 17 49517543476 19/19 successful. Archived final quick-gate log has 24/24 in each of eight configurations (192/192). Final matrix includes Linux x64/ARM64, Windows, macOS, browser Chromium/Firefox/WebKit, installed Node/Bun/Deno, Rust oracle, peer and public consumer jobs.

Freshly compiled the approved Rust source (public immutable archive, no restricted research), ran extended oracle and movetext oracle against freshly built JS. All 960 Chess960 backranks, 2880 positions, 67110 transitions, 3822 castles, 2482 adversarial roots; 6081 oracle positions including 719 real-game positions, 125585 independent legal-word/resulting-Board96 transitions, zero discrepancies. Movetext: 222 cases, 211 accepted, 11 rejected, 100 real games, exact outputs and error parity. Independently byte-compared all eight shared fixture files against pinned Rust; all equal. Fresh final boundary suite: 112 king/rook pairs, 3472 roots, 832 accepted, 2640 refused, zero skips, five invalid EP cases and twelve rights checks.

Reviewed GC050-001–018 disposition and source-to-test mapping: 001–003 chess rules, castling/EP/variant validation; 004–007 checked binary and strict notation boundaries; 008 performance accepted as below; 009 archive/provenance accepted; 010 checked numeric/framing contract, not literal Rust usize; 011 JS lazy tables rather than Rust ISA dispatch; 012 prepared admission; 013 native move/square SEE/threshold; 014 installed package; 015 rejected speculative alternatives; 016 numerical evidence; 017 equivalent projected observation; 018 state/undo/cache/isolation. Examined owned certificate admission, private clones, cancellation checks, narrow position transitions and endpoint refresh source. Full final CI and mapped tests establish checked/trusted moves2, explicit variant, null clocks, cancellation, ownership, cache consistency, geometry, reachability, native SEE and strict SAN/PGN/binary coverage. No unresolved correctness finding identified. This is a finite engineering qualification, not proof against every possible input. Full cross-platform matrix was inspected, not rerun locally.

## Performance and exception disposition

Independently processed all 48 final isolated cells (6 configurations × 8 operations × 32 blocks × 4 arms = 6144 timing samples). All 384 wall/CPU paired bootstrap intervals exactly reproduced with zero numerical error; paired medians, distinct worker PIDs, counterbalanced order (including deterministic shuffle), counts, corpus/input/output hashes and timed sink equality checked. All 20 adverse cells match ledger exactly, 8 significant against both published controls. Accepted (owner authorized), B/A and B/A2 throughput:
- Linux22 FEN parse .993/.991, perft .971/.969.
- Linux24 FEN write .979/.988, perft .991/.986.
- Windows22 FEN write .992/.994, perft .979/.992.
- Windows24 binary write .947/.939, perft .986/.976.

Accept remaining 12 control-relative signals with their limitations, not as proof of absence: Mac22 binaryRead/perft; Mac24 legality; Linux22 binaryRead/binaryWrite/SAN parse; Linux24 FEN parse/binaryWrite/SAN write; Windows22 SAN parse; Windows24 legality/FEN parse. Especially Mac24 legality .930 vs A and .945 vs F, Mac22 binaryRead .925 vs A and .904 vs F; A2 inconclusive is not equivalence. No universal nonregression claim.

Independently inspected 56 additional experiment cells, raw pairing, equal metadata/digests/sinks, sample counts, balanced order and medians; separately resampled key experiment intervals with a fresh seed. Combined alternative legality .954/.948/.950/.911 versus selected in four completed contexts; binary write improves 1.091–1.128. Two cancelled Mac jobs not counted as pass. Hash-only binary write 1.101/1.096/1.108 on Win24/Mac24/Linux22, Win24 perft .921 (fresh CI .917–.934), Mac24 FEN write .906 (fresh CI .879–.948). Both alternatives rejected on engineering balance; no more optimization required. Exact RNG replay used for final four-arm matrix; experiment-specific intervals independently resampled rather than asserting exact historical seed replay.

Million-game raw files: 1,000,000 source records, 999,904 nonempty, 67,507,026 plies. All compared digests identical. Final six-block endpoint ratios x64 checked 1.19975, trusted 1.94599; ARM64 checked 1.17978, trusted 2.31039. Harness uses upper-middle sample for even-size median; conventional median produces materially same conclusions. Certified position three-block projection full/projected x64 59.796/3.144s = 19.0208×, ARM64 61.942/4.261s = 14.5361×. Within-candidate logical observation, admission excluded; not a speedup vs 0.7.1.

Accept local cold-root import throughput .750, median import 55.44ms; full root gzip 44967→51612 bytes (+14.8%), core 40397→45822 (+13.4%). Accept limited allocation duration adverse signal (320ms vs 297/301ms, three local samples, no strong significance claim). These are disclosed functionality/resource costs, not universal regressions or universal nonregression.

Recomputed all 33 peer/workload ranges from five raw competitor artifacts, five samples per arm, no reported correctness failures, 821 sampled positions each. Public table agrees including cached move-list .062–.096 and mixed perft vs drumevp no-hash .936–1.984. Different output APIs (SAN, destination sets, packed moves), caching and EP presentation are explicitly qualified. WASM kept separate; warm UltraChess wins move generation/perft in tested cases. Historical 0.6.0 and Round 17 metrics explicitly identified; public projection not misrepresented as baseline comparison. Recommend maintainer update release-status wording and link definitive final evidence at publication without silently altering the approved archive; any package-content change requires explicit new archive receipt, not a blanket source requalification.

## Consumers

Archived public consumer logs independently inspected: GigaBoard 489/489, ChessCoachPal 460/460. Private immutable-source full suite logs checked on authorized infrastructure: both 3235/3236 tests, 406/411 files, five identical failure identifiers, zero candidate-only or baseline-only; both typechecks reported successful. Owner-approved preexisting failure waiver accepted for library release, retain separate application remediation. Privately inspected 18 individual JSON process receipts: 576 passed, all successful, and public aggregate B/A .997640 and A2/A 1.008590 match private aggregate. Six counterbalanced blocks; no physical display/frame equivalence or universal application latency claim. No private identifiers, source or raw logs included here.

## Package and provenance

Fresh tarball install, Node and Bun smoke passed; strict external TypeScript declaration witness passed; all 17 exports imported, all declarations exist, zero runtime dependencies. LICENSE and THIRD_PARTY_NOTICES included; no reference or legacy-fast archive paths. Deno/browser compatibility established by final hosted receipts, not newly executed locally. Reviewed MIT metadata and admitted third-party notice (permissive multiplication idiom attribution; chessops/chess.js/UltraChess comparison references); no evidence of restricted implementation in shipped archive. This is an engineering provenance review of authorized source and admitted handoffs, not a legal opinion or exhaustive historical authorship audit. No restricted research source accessed.

## OpenSpec and authorization

Reviewed all 35 checked tasks and remaining 6.4 with ledger, qualification and migration evidence. No checked task identified as incorrectly complete. Recommend maintainer close 6.4 and archive change after recording this independent acceptance and owner disposition. No additional runtime changes, full qualification rerun or speculative optimization required. No genuine publication blockers found for the exact archive. Owner's explicit exception acceptance recorded in assignment; actual release execution remains with authorized maintainer under normal owner approval procedure. Before publication verify exact archive hash at intended tagged revision, registry/tag availability, and post-publication registry integrity and fresh installed smoke. Update downstream pins only after actual npm availability and rerun downstream checks.

Review report committed on independent documentation-only branch. No production code modified, main merged, release tag created or npm publication performed.

**ACCEPTED — READY FOR PUBLICATION**

