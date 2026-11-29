# Rust v0.2.0 / JS v0.6.0 port inventory and release decisions

Pinned sources:
- JS published 0.6.0 npm integrity sha512-0cBWvsB9/KbwP7YRewxcZ8POVCtrUQF4iOZD8J+3/l3/qpm6gmPsgWkStxECls01Qmgh665wx/mJSSFkrPT+tQ==;
  source tag object 0f31de417be01b0764f8f2bd9478c20d24983609, proposal base 1985c99.
- Rust v0.2.0 tag resolves to e95637db2fa7981a3e094c806b36b954278705a1;
  final measured kernel e18007e2. See Rust docs/research/release-0.2.0-
  candidate.md and release-0.2.0-acceptance.md, optimization-bakeoff and
  final 522-row matrix. Native aligned Board size 96B, not 88B JS ABI.
- drumevp MIT source 0bfd032c197dde4dddfcf0810f036cdf78bb8b45,
  npm @drumevp/chess-engine 1.3.2 integrity
  sha512-jPV79hx+LEX4t34Sw1IQf0P1AbpK8D/NpnOOwc6Hn3fGUftXtv5CS9VMB0lnhi3EM77cGn1nDCFwawLXRo/Xhw==.
  chessops 0.15.1, chess.js 1.4.0, UltraChess 1.4.0 (WASM separate).
  Lockfile pins dev dependencies; actual runner Node versions in raw JSON.
- JS Phase15 TargetFlat / Phase22 EarlySAN and canonical template:
  historical raw evidence in bench/results/js-phase15-final and
  js-phase22-final. Do not reopen rejected global caches, JIT flags,
  arbitrary-FEN cache or weak-root benchmark artifacts.

## Source-level transfer inventory
| Rust group / hypothesis | JS symbols and decision |
|---|---|
| Rounds 1–15 compact board, king cache, grouped checker geometry, 80/88B layouts | compactReplay.ts 88B split32 full-state; layout-snapshot, mutable-layout, direct-variants compare 104/96/88 and flat/arena. Reject accessors for hot mutation. Public Board live refs stay authoritative. |
| Rounds 16–20 pawn count masks, implicit pawns, leaf transitions, exact checker filters | perftCompact.ts batched count and separate materialization, direct standardMovegen, preserve EP and promotions. New 64B shared masks and hoisted attackers, see round5 ablation. |
| Rounds 21–28 cache-free batch, rights delta, side/role index, sparse pawn keys, grouped quiet transitions | _makeMoveCore undo-free and compactReplay XOR/guarded checkers, incremental Polyglot. No hash-free public move path. Larger key tables and role compression remain open independent experiments, not assumed wins. |
| Rounds 29–34 exact compact replay, promotion stores, nearest ray/HQ, role decoding | 88B/96B checked/trusted and copy/delta workspace benchmarked. Public bitboards signedness preserved. HQ and native SIMD not ported as a claim of performance; nearest-ray JS retest remains open. |
| Rounds 35–43 role/fused hash/capture, paired stores, sparse hash | shared-mask XOR, capture-before-place, paired private u32 perft emission, exact copy child. Ordinary role-known object XOR had public regressions so not selected. Existing Polyglot piece-key indices and lazy tables remain unchanged; no speculative full displacement table. |
| Rust SAN split/direct disambiguation | san.ts negative check proof for ordinary moves, reference for check/mate/EP/promotion/castles; targeted known-role validation and direct UCI decode. |
| Rust native PEXT, BMI2, AVX/NEON, Rayon, compiler PGO, implicit ABI details | Skip in zero-WASM split32 JS; JS engines own JIT and threading, native comparisons not JS release evidence. |
| JS phases 9–22 standard packed generation, perft, template and SAN | Retain previous selected kernels and cold fallback; new candidates assessed against npm 0.6.0 and exact Round 4. Prior negative results preserved in historical reports; no blanket 100% wins claim. |
| PGN incremental state | Actual old PgnParser is chunk-buffered, not incremental. Tested compatible incremental prototype, rejected due 4–5x regression. Preserve patch and parity tests. |
| Public API, adapters | All package subpaths and exported names retained, actual GigaBoard adapter and BlindBase wrapper typecheck/runtime smoke. Raw mutable masks, copyFrom/loadFen, subclassing, castling sets, clocks, public Undo ownership and cold paths remain supported. No new public API required. |

This is a grouped source/history inventory, not a claim every individual
Rust round was rerun in JS. Outstanding hypotheses remain marked in the
OpenSpec checklist rather than being counted as completed.

## Round 3 update
Direct setup/projection and playable-state adapters implemented; legacy
setup/lexical fallbacks and root control remain. Select count-only pawn
batching for cross-platform CI (1.217x local); retain negative boolean
attack, castling-parser and clone experiments. Native competitor lane
and paired ablation wired into CI. See round3 report; do not equate local
candidate results with final release acceptance.
