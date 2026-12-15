# GC050-001–018 disposition — 0.8.0 preferred runtime

Runtime source tree b920b2668fb219b14b1195a42637ce3ea7ef49c2 at 16a8686d4862ebd94ee4b47ee7670b8588cf943b. Published Rust reference 76dab009047e4e852b204f230fa4eb25ac49e82c. Only approved public sources and admitted evidence used in this checkpoint. Existing audit.md records the original inventory; this ledger distinguishes implementation evidence from independent acceptance.

| Finding | Engineering disposition and evidence |
|---|---|
| GC050-001 | Present/correct native castling-from-check guard; white/black exact witnesses, chessops comparison, 960 layouts and 2,482 adversarial positions with pinned Rust oracle. All 125,585 independently checked legal-word/resulting-Board96 transitions match. Additional final-shared-boundaries suite: 112 file pairs, 3,472 valid positions, 832 allowed / 2,640 refused, both colors and all checked replay/adapter routes. |
| GC050-002 | Present/correct phantom EP and victim/target/rank validation in Board96; invalid FEN witnesses, legal noncapturable/pinned EP and repetition/hash tests; five malformed EP witnesses checked at fields and binary boundaries, valid cases retained. |
| GC050-003 | Present/correct active rights home-rank enforcement; explicit variant integration dd6a121, validated fields/binary/setup and castling-free variant tests; twelve active/off-rank and inactive king field/binary boundary checks. |
| GC050-004 | Fixed 18cefeb; LE decoding of exact views, offsets 0–3, odd lengths, checked stable-buffer policy, no silent truncation. moves2-boundaries and strict-notation-boundaries. |
| GC050-005 | Fixed checked strict export f673384; validate before trusted SAN rendering; invalid word precedes malformed tail; atomic adapter rejection. Fused SAN 22b9b93 exact 16,120 moves/36,776 alternatives. |
| GC050-006 | Fixed zero castle token parsing f673384; strict conversion and full tree preserve variant. |
| GC050-007 | Fixed/reconciled attached delimiters, comments/NAGs/variations and malformed boundaries f673384; tolerant tree parser remains distinct. Final independent Rust movetext oracle agrees on 222 accepted/rejected cases, including 100 real games; full annotation-export and adapter history digests agree on 17 public games. |
| GC050-008 | Performance HOLD. Official quick gates 24/24 in each of eight exact-candidate jobs. Two successful million-game runs, six isolated matrices and five peer configurations. Both bounded alternatives rejected; final control-relative exception recommendation submitted for independent disposition. |
| GC050-009 | Corrected missing archive notice in 16a8686. Verified LICENSE and THIRD_PARTY_NOTICES included in byte-identical 0.8.0 archives; runtime deps zero and no reference/legacy-fast included. Independent provenance acceptance pending. |
| GC050-010 | JS safe-number/typed-array boundary rather than Rust usize port. 720,896 exhaustive move words, checked range and stable-buffer tests, exact stream errors. Checked numeric ranges and stable buffer framing; Rust usize-specific index overflow is not a literal JS port. Typed trusted APIs intentionally retain trusted preconditions; no 4 GiB allocation attempted. |
| GC050-011 | Rust ISA-specific dispatch not applicable. Native split32 lazy table initialization and cold ray fallback retained. Root/core/fast and browser/runtime smoke, cold/warm tests; no persistent duplicate playable engine shipped. |
| GC050-012 | Implemented prepared starts and owned admission 6c17344; shared immutable start, copied words, safe reuse, memory and admission-inclusive measurements. |
| GC050-013 | Implemented native exact move/square SEE and threshold evaluation 640a7ff, no second persistent board. Shared vectors, independent unpruned array oracle and sampled local native performance evidence; Dedicated category-specific local 32-block exact/threshold diagnostics cover ordinary, EP, promotion, branching and terminal cases in both cold and warm modes; separate from prior cross-platform correctness. |
| GC050-014 | 0.8.0 package, exports/declarations, migration, changelog, exact Node/Bun/Deno smoke, browsers and public consumers; refreshed package Node/Bun/Deno and external declaration smoke pass. |
| GC050-015 | Rejected D11 role-directory and shared-prototype closure experiments preserved as evidence. Test-only legacy excluded from npm. No planner/storage dependency. |
| GC050-016 | Exact endpoint and equivalent observation digests, separately identified corpus and input hashes, structural audit of raw timing arrays. Old same-process screens explicitly distinguished from independent controls. The bounded experiment replay supplementary A2 is fallback, not identical baseline; only its preferred/experiment comparison is interpretable, not an A/A2 noise estimate. |
| GC050-017 | Direct unaligned LE replay and certified facts/position projection; million-game endpoint and equivalent logical output parity. No textual or per-ply Board conversion required for projection. |
| GC050-018 | Full 96-byte result/undo comparison, cache fields, cold/late tables, cancellation and ownership isolation; extended oracle 125,585 transitions including 719 positions in real-game sequences, native FEN/SAN/UCI/undo and differential tests. |

No finding is declared independently accepted by the implementation agent. Remaining exceptions are explicit, not silently waived. In particular the private application baseline is red and final dependency-resolution patches are deferred until a published version exists; no compatibility aliases were introduced.

## Exact candidate source anchors and reproduction inventory

The runtime tree is unchanged; line references below refer to `6a23ed96f9474bdc15de1d080b259032fb268883`. Use the original audit's release-by-release inventory (0.2.0 through 0.5.1 and admitted research commits) together with this completed source-to-test mapping. The pinned Rust review's 18 qualification requirements were read directly. Rust ISA, cargo publication, and usize-specific mechanisms are not transferred literally to JavaScript.

| Finding | Exact JS source anchors | Direct test/evidence |
|---|---|---|
| 001 | nativeBoard96.ts:91,104,490; nativeMovegen96.ts | rust-review-boundaries, board96-960, final-shared-boundaries |
| 002 | nativeBoard96.ts:358,464 | rust-review-boundaries, final-shared-boundaries, position-keys-v1 |
| 003 | nativeBoard96.ts:300,319,358; chessops/nativeBridge.ts | explicit-variant, variant-chessops, final-shared-boundaries |
| 004 | packedMove.ts:153,164; nativeBoard96.ts:177,697 | moves2-boundaries, strict-notation-boundaries, moves2-v1 |
| 005 | pgn.ts:389; nativeBoard96.ts:839 | strict-notation-boundaries, fused-san-replay |
| 006 | pgn.ts:415; nativeBoard96.ts:903 | final-movetext-oracle, final-shared-boundaries |
| 007 | pgn.ts:81,415; chesstree.ts:194 | final-movetext-oracle, chesstree-glyphs, tree-adapter-qualification |
| 008 | ci.yml and benchmark harnesses | final-isolated raw/percentiles, 24/24 gates × 8, final exception disposition |
| 009 | package.json files, THIRD_PARTY_NOTICES.md | consolidated-pack-receipt, shared-fixture-receipt |
| 010 | nativeBoard96.ts:104,483,761; packedMove.ts:153 | exhaustive word tests, moves2-boundaries, native-primitives, checked-replay |
| 011 | attacks.ts lazy tables; native96.ts exports | cold-package-qualification, split32-exhaustive cold/warm, installed runtimes |
| 012 | nativeBoard96.ts:566,573 | prepared-replay, prepared-start raw data |
| 013 | see.ts:42,65,81,89,105; nativeGeometry.ts | native-see, see-category-qualification |
| 014 | package.json, dist declarations | exact installed receipt and declaration witness; Node/Bun/Deno |
| 015 | production export graph; npm file exclusions | purity and tar inventory; rejected experiments retained only as evidence |
| 016 | primitive-isolated.mjs, replay-port-screen.mjs | A/A2/F raw blocks, digest/sink and independent oracle receipts |
| 017 | nativeBoard96.ts:177,566,665,697 | million replay, owned/prepared/projected/checked tests |
| 018 | nativeBoard96.ts:358,395,761,765 | board96-native, board96-960 extended; binary corrupt-cache rejection |

Public input boundaries were verified under their documented typed/checked contracts; raw numeric packing and explicitly trusted replay are not newly advertised as untrusted-input validators. Independent review of those contracts and performance exceptions remains mandatory.
