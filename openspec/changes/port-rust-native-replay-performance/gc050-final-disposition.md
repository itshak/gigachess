# GC050-001–018 disposition — 0.8.0 preferred runtime

Runtime source tree b920b2668fb219b14b1195a42637ce3ea7ef49c2 at 16a8686d4862ebd94ee4b47ee7670b8588cf943b. Published Rust reference 76dab009047e4e852b204f230fa4eb25ac49e82c. Only approved public sources and admitted evidence used in this checkpoint. Existing audit.md records the original inventory; this ledger distinguishes implementation evidence from independent acceptance.

| Finding | Engineering disposition and evidence |
|---|---|
| GC050-001 | Present/correct native castling-from-check guard; white/black exact witnesses, chessops comparison, 960 layouts and 2,482 adversarial positions with pinned Rust oracle. All 125,585 independently checked legal-word/resulting-Board96 transitions match. Full path-combination audit remains reviewable. |
| GC050-002 | Present/correct phantom EP and victim/target/rank validation in Board96; invalid FEN witnesses, legal noncapturable/pinned EP and repetition/hash tests. |
| GC050-003 | Present/correct active rights home-rank enforcement; explicit variant integration dd6a121, validated fields/binary/setup and castling-free variant tests. |
| GC050-004 | Fixed 18cefeb; LE decoding of exact views, offsets 0–3, odd lengths, checked stable-buffer policy, no silent truncation. moves2-boundaries and strict-notation-boundaries. |
| GC050-005 | Fixed checked strict export f673384; validate before trusted SAN rendering; invalid word precedes malformed tail; atomic adapter rejection. Fused SAN 22b9b93 exact 16,120 moves/36,776 alternatives. |
| GC050-006 | Fixed zero castle token parsing f673384; strict conversion and full tree preserve variant. |
| GC050-007 | Fixed/reconciled attached delimiters, comments/NAGs/variations and malformed boundaries f673384; tolerant tree parser remains distinct. Full grammar parity review still open. |
| GC050-008 | Performance HOLD. Official quick gates 24/24 in each of eight exact-candidate jobs. Two successful million-game runs, six isolated matrices and five peer configurations. Residual exceptions and one bounded experiment pending independent disposition. |
| GC050-009 | Corrected missing archive notice in 16a8686. Verified LICENSE and THIRD_PARTY_NOTICES included in byte-identical 0.8.0 archives; runtime deps zero and no reference/legacy-fast included. Independent provenance acceptance pending. |
| GC050-010 | JS safe-number/typed-array boundary rather than Rust usize port. 720,896 exhaustive move words, checked range and stable-buffer tests, exact stream errors. Broader public resource limits audit still reviewable. |
| GC050-011 | Rust ISA-specific dispatch not applicable. Native split32 lazy table initialization and cold ray fallback retained. Root/core/fast and browser/runtime smoke, cold/warm tests; no persistent duplicate playable engine shipped. |
| GC050-012 | Implemented prepared starts and owned admission 6c17344; shared immutable start, copied words, safe reuse, memory and admission-inclusive measurements. |
| GC050-013 | Implemented native exact move/square SEE and threshold evaluation 640a7ff, no second persistent board. Shared vectors, independent unpruned array oracle and sampled local native performance evidence; cross-platform pathological performance review still open. |
| GC050-014 | 0.8.0 package, exports/declarations, migration, changelog, exact Node/Bun/Deno smoke, browsers and public consumers; final documentation-only package receipt separately recorded. |
| GC050-015 | Rejected D11 role-directory and shared-prototype closure experiments preserved as evidence. Test-only legacy excluded from npm. No planner/storage dependency. |
| GC050-016 | Exact endpoint and equivalent observation digests, separately identified corpus and input hashes, structural audit of raw timing arrays. Old same-process screens explicitly distinguished from independent controls. The bounded experiment replay supplementary A2 is fallback, not identical baseline; only its preferred/experiment comparison is interpretable, not an A/A2 noise estimate. |
| GC050-017 | Direct unaligned LE replay and certified facts/position projection; million-game endpoint and equivalent logical output parity. No textual or per-ply Board conversion required for projection. |
| GC050-018 | Full 96-byte result/undo comparison, cache fields, cold/late tables, cancellation and ownership isolation; extended oracle 125,585 transitions including 719 positions in real-game sequences, native FEN/SAN/UCI/undo and differential tests. |

No finding is declared independently accepted by the implementation agent. Remaining exceptions are explicit, not silently waived. In particular the private application baseline is red and final dependency-resolution patches are deferred until a published version exists; no compatibility aliases were introduced.
