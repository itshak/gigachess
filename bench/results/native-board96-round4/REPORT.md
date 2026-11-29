# Board96 native-only cutover — candidate
Round 3 exact commit 979a9bc passed 10/10 Node configurations (46291254143),
all browser jobs (46291254130) and peer/Rust/runtime jobs (46291254186).
Raw artifacts are retained under round3. Across ten runners pawn counting
was 1.226x median (min 1.159x, max 1.306x) against the unbatched candidate.
Native Board96 vs npm 0.6: trusted 1.705x, checked 1.906x, make/undo
1.256x, SAN 2.220x, movegen 1.047x, FEN write 1.017x, full perft 1.003x,
FEN parse 0.786x, clone 0.891x. These are previous-source medians, not
the final cutover result. Native peer correctness passed on all five
platforms. No claim of universal superiority; WASM lanes separate.
Round 4 canonical FEN scanner: local speedup 1.167x and 1.086x in two
independent Node24 Linux x64 ablations on 1,600 real positions. Other
unchanged lanes show noise. Correctness tests include whitespace and EPD,
all shared fixtures; cross-platform confirmation required. Clone unchanged.
Root/core/fast/chess960 use Board96. No legacy exports or packaged native
object engine; reference-only modules moved under src/reference for
historical differential comparisons, excluded from npm package. All three
adapters use Board96 exclusively for play. Invalid setup cannot be played,
and odd byte streams rejected. Editor value masks remain separate.
The official suite now measures the real root Board96 API through a
benchmark-only output shape adapter. Local pilot: 8,689/8,689 SAN make,
parse and UCI, 1,200 positions/34,143 destinations and terminal predicates
identical, 804/804 perft parity. One deliberately malformed Chess960 FEN
with a nonexistent rook right is rejected strictly (1201/1202 agreement).
Release gates, complete downstream app acceptance and performance review
remain outstanding.

## Completed Node matrix — 8af790a, run 46294458362
10/10 jobs passed, including npm test, Board96, extended perft/movegen,
official quick gates, clean package installation and benchmarks.
Randomized chess.js differential: 118,380 plies, zero mismatches.
All ratios below are candidate/baseline throughput; higher is better.

| Workload | npm 0.6 median | min–max | previous optimized control median |
|---|---:|---:|---:|
| Checked replay | 1.835 | 1.727–2.327 | 1.041 |
| Trusted replay | 1.674 | 1.494–1.928 | 1.079 |
| SAN | 2.077 | 1.850–2.454 | 1.136 |
| Make/undo | 1.294 | 1.176–1.433 | 1.197 |
| Movegen | 1.055 | 1.000–1.102 | 1.034 |
| FEN output | 1.037 | 0.994–1.184 | 1.027 |
| Perft | 1.008 | 0.846–1.063 | 0.958 |
| Owned list | 0.982 | 0.848–1.033 | 0.979 |
| Clone | 0.957 | 0.317–1.098 | 0.909 |
| FEN parse | 0.865 | 0.840–1.150 | 0.843 |
| Parse boundary | 0.753 | 0.686–1.092 | 0.735 |

The scanner improved the median parse lane relative to round 3, but these
are different CI runs, not an isolated scanner ablation. The regressions
are release exceptions requiring explicit disposition, not correctness waivers.
Browser and release evidence jobs on e83d169 passed; 8af790a changed only
regression tests. GigaBoard c360e5c integration passed on Linux, macOS and Windows.

## 0.7.0 competitor matrix (run 46294090629)

Five Node 24 OS/architecture configurations; all correctness gates passed. Ratios are peer/candidate elapsed time for the named workload (higher favors GigaChess). Cached retrieval is a distinct workload, not fresh generation. WASM measurements are stored separately.

| Workload | Peer | Min–max |
|---|---|---:|
| legal-movegen-positions | drumevp-raw-movegen | 2.19–3.17× |
| legal-movegen-positions | drumevp-published-fresh-engine | 6.06–11.96× |
| legal-movegen-positions | chessops-dests | 2.30–5.74× |
| legal-movegen-positions | chess.js-SAN | 82.44–168.89× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-source | 2.42–3.96× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-published | 2.45–3.06× |
| cached-move-list-positions | drumevp-cached | 0.05–0.09× |
| fen-parse-and-write-positions | drumevp | 2.83–6.55× |
| fen-parse-and-write-positions | drumevp-published | 2.50–5.04× |
| fen-parse-and-write-positions | chess.js | 4.00–11.58× |
| uci-game-replay-plies | drumevp-validated | 7.48–9.75× |
| uci-game-replay-plies | drumevp-published-validated | 8.35–12.56× |
| uci-game-replay-plies | chess.js-validated | 321.02–811.78× |
| mixed-perft-nodes | drumevp-no-hash | 0.81–1.93× |
| mixed-perft-nodes | drumevp-full-hash | 1.52–2.37× |
| mixed-perft-nodes | drumevp-published | 1.47–1.92× |
| mixed-perft-nodes | chessops | 5.06–7.24× |
| deep-perft-start-d4-nodes | drumevp-no-hash | 1.44–2.10× |
| deep-perft-start-d4-nodes | drumevp-full-hash | 2.24–2.94× |
| deep-perft-start-d4-nodes | drumevp-published | 2.01–2.15× |
| deep-perft-start-d4-nodes | chessops | 8.25–13.34× |
| deep-perft-kiwipete-d4-nodes | drumevp-no-hash | 2.01–2.61× |
| deep-perft-kiwipete-d4-nodes | drumevp-full-hash | 2.38–3.01× |
| deep-perft-kiwipete-d4-nodes | drumevp-published | 1.84–2.50× |
| deep-perft-kiwipete-d4-nodes | chessops | 10.24–12.42× |
| deep-perft-pos3-d4-nodes | drumevp-no-hash | 1.59–2.79× |
| deep-perft-pos3-d4-nodes | drumevp-full-hash | 1.93–3.03× |
| deep-perft-pos3-d4-nodes | drumevp-published | 1.70–4.19× |
| deep-perft-pos3-d4-nodes | chessops | 5.98–10.79× |
| deep-perft-pos5-d4-nodes | drumevp-no-hash | 1.23–1.47× |
| deep-perft-pos5-d4-nodes | drumevp-full-hash | 1.43–1.66× |
| deep-perft-pos5-d4-nodes | drumevp-published | 1.16–1.27× |
| deep-perft-pos5-d4-nodes | chessops | 5.69–7.53× |
