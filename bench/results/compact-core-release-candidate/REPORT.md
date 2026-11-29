# v0.7.0 consolidated release candidate — local and historical evidence

Round 4 integrated replay passed 10 Node and 3 browser jobs, 46 total
successful jobs across the four rounds. See round4/REPORT.md and raw
artifacts. Round 5 combines:
- 88B standard compact checked/trusted replay with inline short fallback.
- Generic empty-ray guarded attacks, shared ray tables and allocation-
  free king selection. Full ordinary Board mutation retains public Undo.
- Direct ordinary SAN negative check proof and direct UCI decode.
- Shared 64B perft masks, hoisted enemy attack masks, capture-before-
  placement XOR, paired private move emission and manual depth child copy.
- PgnParser documentation cleanup, chunk-boundary tests. Compatible
  incremental parser prototype passed parity but was 4–5x slower; rejected,
  preserved in bench/compact-core/patches/pgn-incremental.patch (and test).
- Version metadata 0.7.0 prepared, no tag/publish.

## Local correctness and equivalence
320 games, 5520 raw-state comparisons, 2186 direct long-prefix dispatches,
8192 malformed-tail comparisons, 524288 exhaustive word checks, 36
direct shared Rust vectors, 95 null tests. All 960 backranks, 2880 total
positions, 67110 reversible transitions and 3822 castles against chessops.
571 perft differential positions, 114 frozen standard/960 fixtures,
9933 leaf-random positions passed. Extended standard movegen timed out
locally after these tests; independent CI required. 3678 PGN chunk and
corruption comparisons, 285025-byte long input, repeated finish and
ownership. 1600 real-game positions in local A/B; 139776 ordered SAN and
87936 attack-probe comparisons across baseline/ablations/candidate passed.
No correctness failures in pinned external peer pilot. All package
subpaths/exported names retained, zero runtime dependencies. npm pack
dry-run and clean installed package smoke passed. Actual downstream
GigaBoard ee5b095b1c98bf60b1ac7990ffa769724c8145d2
packages/react/src/core/adapters/gigachess.ts (+types/engine-adapter)
and BlindBase ea54d982aa2c419df6eb64958f45c59637ca430c
src/lib/chess.ts compiled against the installed candidate using strict
NodeNext tsc; move/undo/hash/castle and long replay/null runtime smoke
passed, no downstream repo modifications. Not full desktop app builds.

## Local performance (Node24 Linux x64)
13 equally weighted ordinary-ab lanes, published 0.6.0 root control,
Round4 control and guard-only ablation; exact common work, rotating
counterbalanced order, 8 samples. Combined candidate geometric mean
1.269x; no claim yet that this reproduces on all environments.
| Lane | vs v0.6.0 |
|---|---:|
| Trusted single | 0.970x |
| Legal list | 0.972x |
| Caller-buffer list | 1.124x |
| Count | 1.115x |
| Make/undo | 1.008x |
| Clone/apply | 0.953x |
| SAN single | 1.739x |
| SAN list | 2.183x |
| FEN roundtrip | 0.978x |
| UCI parse | 1.187x |
| Trusted full | 1.622x |
| Checked full | 2.569x |
| Mixed perft | 1.059x |

Perft ablation 276 EPD positions exact parity. Selected shared-mask
masks-xor-pair-manualcopy variant against Round4 perft: mixed 1.072x,
start d5 1.060x, Kiwi d4 1.092x, endgame d5 1.126x, promotion d4 1.088x.
Other variants mixed or slower; raw negative results included.
Peer pilot (same shared server, 3 repetitions, native/fast entry) zero
correctness failures; fresh preconstructed packed generation 2.80x
source and 3.24x npm drumevp; validated UCI replay 6.08x and 6.72x;
mixed perft 1.91x and 1.88x. Cached drumevp lookup is faster but is
not fresh generation; WASM is separate. No universal superiority claim.

Resource pilot: 88B transient replay state does not reduce returned
public Board retained heap (~1119 vs ~1108 bytes in this sample).
Fresh process fast bundle first legal list medians 17.47 vs 14.99 ms,
ready 95.87 vs 91.14 ms; potential >5% cold regression, requires repeat.
Retained replay 174 vs 231ms per 8192 games; GC pause and external
memory observations noisy, raw samples included. Browser Round4
movegen regressions require longer calibrated samples. Neither is waived.
Package pilot compressed ~224275 bytes, unpacked ~754634 bytes,
124 entries. Final package hash to be recorded after exact candidate
CI; local pilot was built before benchmark-only edits.

## Acceptance
The next exact-source matrix covers Node22/24 Linux/Windows/macOS x64/
ARM64 where available, all official gates, fresh-process cold/heap/GC,
like-for-like fast/root replay, 13-lane suite, clean tarball install,
calibrated Chromium/Firefox/WebKit, pinned pure-JS peers and separate
WASM, all deep reference perft, pinned Rust contract, Bun/Deno.
Current source is an RC, NOT an accepted/published release.
Remaining gates: new CI, investigate >5% reproducible cold/UI/other
critical regressions, complete untested hypotheses or explicitly defer
with acceptance, finalize exact measured marketing and merge/tag only
after release acceptance. Odd trusted-byte truncation correction is
a malformed-input behavior change documented in migration.
