# GigaChess 0.8.0 candidate benchmark evidence

Runtime: `b920b2668fb219b14b1195a42637ce3ea7ef49c2` (identical to Round 17 and independently accepted candidate `6a23ed96f9474bdc15de1d080b259032fb268883`). Engineering accepted; publication awaits the owner-requested fresh competitor refresh.

## Million-game replay

1,000,000 real source records; 999,904 nonempty games, 67,507,026 plies. All compared endpoint and logical observation digests matched. Round 17, six endpoint blocks and three certified projection blocks.

| Workload | Linux x64 | Linux ARM64 |
|---|---:|---:|
| Checked endpoint vs npm 0.7.1 | 1.163× | 1.162× |
| Trusted endpoint vs npm 0.7.1 | 2.204× | 2.343× |
| Certified logical observation vs full snapshots, admission excluded | 17.31× | 14.33× |

![Million-game certified logical observation timings](../assets/benchmark-080-projection.svg)

The projection comparison is within the candidate, not against 0.7.1. The control reads the same logical fields from complete snapshots, and both return coherent endpoints. Three measured blocks; admission excluded.

## Pure-JavaScript competitor results

Five Node 24 configurations (Linux x64/ARM64, Windows x64/ARM64, macOS ARM64), five samples each. Exact runtime from run [49520196952](https://github.com/itshak/gigachess/actions/runs/49520196952). Each job passed 821 sampled positions and 120 corpus perft counts, along with additional correctness checks. GigaChess throughput divided by peer throughput. All observed range minima/maxima are included.

| Workload | Peer | Range |
|---|---|---:|
| legal-movegen-positions | drumevp-raw-movegen | 2.358–2.972× |
| legal-movegen-positions | drumevp-published-fresh-engine | 6.758–8.547× |
| legal-movegen-positions | chessops-dests | 2.342–3.242× |
| legal-movegen-positions | chess.js-SAN | 88.141–150.826× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-source | 2.293–2.872× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-published | 1.252–2.876× |
| cached-move-list-positions | drumevp-cached | 0.062–0.096× |
| fen-parse-and-write-positions | drumevp | 1.635–3.705× |
| fen-parse-and-write-positions | drumevp-published | 1.598–3.607× |
| fen-parse-and-write-positions | chess.js | 2.164–6.689× |
| uci-game-replay-plies | drumevp-validated | 7.051–19.941× |
| uci-game-replay-plies | drumevp-published-validated | 8.525–11.066× |
| uci-game-replay-plies | chess.js-validated | 294.493–767.345× |
| mixed-perft-nodes | drumevp-no-hash | 0.936–1.984× |
| mixed-perft-nodes | drumevp-full-hash | 1.693–2.643× |
| mixed-perft-nodes | drumevp-published | 1.554–1.956× |
| mixed-perft-nodes | chessops | 4.005–7.238× |
| deep-perft-start-d4-nodes | drumevp-no-hash | 1.624–2.783× |
| deep-perft-start-d4-nodes | drumevp-full-hash | 1.848–3.439× |
| deep-perft-start-d4-nodes | drumevp-published | 1.484–2.592× |
| deep-perft-start-d4-nodes | chessops | 7.889–13.281× |
| deep-perft-kiwipete-d4-nodes | drumevp-no-hash | 2.106–2.886× |
| deep-perft-kiwipete-d4-nodes | drumevp-full-hash | 2.357–3.271× |
| deep-perft-kiwipete-d4-nodes | drumevp-published | 2.019–2.927× |
| deep-perft-kiwipete-d4-nodes | chessops | 11.392–12.525× |
| deep-perft-pos3-d4-nodes | drumevp-no-hash | 1.342–1.790× |
| deep-perft-pos3-d4-nodes | drumevp-full-hash | 1.923–2.482× |
| deep-perft-pos3-d4-nodes | drumevp-published | 1.291–1.906× |
| deep-perft-pos3-d4-nodes | chessops | 5.996–11.673× |
| deep-perft-pos5-d4-nodes | drumevp-no-hash | 1.293–1.409× |
| deep-perft-pos5-d4-nodes | drumevp-full-hash | 1.551–1.683× |
| deep-perft-pos5-d4-nodes | drumevp-published | 1.276–1.438× |
| deep-perft-pos5-d4-nodes | chessops | 5.300–8.167× |

Cached drumevp list retrieval is intentionally distinct from fresh generation; macOS mixed perft also loses to its no-hash path. Move-list output APIs differ: chess.js produces SAN, chessops destination bitsets (promotion expansion differs), GigaChess and drumevp packed moves. Do not treat those as equivalent raw move-generation rates. FEN EP serialization differences are separately checked; drumevp has no equivalent SAN/PGN/Chess960 API. WASM UltraChess is a separate category, raw results retained in the same run.

## Primitive exceptions

Separate-process comparisons (32 paired blocks) still identify statistically supported adverse signals in some configurations. See the independent review issue for exact A/A2/F comparisons and bounded remediation. Do not infer universal superiority from these workloads.

[Round 17 raw artifacts](https://github.com/itshak/gigachess/actions/runs/49517543476) · [0.8.0 raw artifacts](https://github.com/itshak/gigachess/actions/runs/49520196952) · [Independent review](https://github.com/itshak/gigachess/issues/4)


## Rust/WebAssembly comparison

Fresh Linux x64 Node 24.13.0 local measurements, accepted runtime source;
UltraChess 1.4.0, locked chess.js 1.4.0 and chessops 0.15.1. Startup uses
24 independent fresh processes per entry, counterbalanced order; excludes
process launch and network. Every arm returned 20 legal moves. Native move
list representations differ. Import time and time to usable output are
distinct (UltraChess's asynchronous initialization is after its import).
The GigaChess root and fast entries are measured both with synchronous
fallback and with attack/hash tables loaded.

| Entry | Import median (ms) | First legal list median (ms) |
|---|---:|---:|
| GigaChess root, cold | 24.75 | 26.20 |
| GigaChess root, loaded | 25.43 | 71.29 |
| GigaChess /fast, cold | 10.74 | 12.04 |
| GigaChess /fast, loaded | 10.90 | 56.95 |
| UltraChess default | 4.59 | 591.67 |
| UltraChess inline | 7.98 | 587.74 |
| chess.js | 19.46 | 28.02 |
| chessops | 16.46 | 20.65 |

Warm diagnostics use loaded GigaChess tables and initialized UltraChess,
20,000 iterations (movegen 10,000) and seven samples. Perft depth 4
returned 197,281 nodes in both implementations. Higher throughput ratio
favors GigaChess. FEN construction versus in-place load is not an
identical state-creation contract; check detection uses an already
constructed board, and raw move-list representations differ.

| Workload | GigaChess | UltraChess | GigaChess/UltraChess throughput |
|---|---:|---:|---:|
| FEN construct/load | 593.8 ns | 2,321.2 ns | 3.91× |
| FEN write | 730.5 ns | 610.0 ns | 0.83× |
| Start position movegen | 608.9 ns | 310.7 ns | 0.51× |
| Kiwipete movegen | 1,768.6 ns | 418.0 ns | 0.24× |
| Check detection | 4.5 ns | 21.3 ns | 4.77× |
| Start perft d4 | 24.74 Mn/s | 141.02 Mn/s | 0.175× |

UltraChess leads warmed move generation and perft in these measurements.
The GigaChess first-use advantage is a single-host measurement, not a
universal latency guarantee. Raw local receipts:
[prepublication refresh](../openspec/changes/port-rust-native-replay-performance/evidence/final-peer-refresh-local/).
The requested five-platform refresh, including startup and official gates,
is [run 49594738645](https://github.com/itshak/gigachess/actions/runs/49594738645).
Do not represent queued or running jobs as completed.


### Real-game warm WASM comparison (local)

A separate correctness-gated diagnostic uses 64 real games (4,075 plies),
398 sampled positions and 50 mixed perft roots; twelve paired measurement
blocks. All compared normalized FENs, SAN lists, check states, sampled
perft counts and replay endpoints matched. Native move-list output types
differ. Ratios are median paired throughput, GigaChess / UltraChess.

| Workload | Ratio |
|---|---:|
| Native move lists | 0.346× |
| SAN move lists | 0.666× |
| FEN construct/write/dispose | 0.980× |
| Validated SAN replay with endpoint FEN | 1.239× |
| Mixed perft d3 | 0.196× |

Local diagnostics use warmed engines; FEN construction includes WASM
handle disposal, and replay uses the public checked SAN paths. Not a
claim about all real-game corpora, browser performance or raw WASM ABI.
Raw receipt: [wasm-real.json](../openspec/changes/port-rust-native-replay-performance/evidence/final-peer-refresh-local/wasm-real.json).

### Hosted prepublication refresh — four completed peer configurations

Run [49594738645](https://github.com/itshak/gigachess/actions/runs/49594738645)
has completed the four Linux/Windows peer jobs and extended perft; macOS
is still queued at this checkpoint. Each completed peer job passed all
24 official quick gates. The earlier complete five-platform table above
remains qualified; the following is the *fresh partial matrix*, not a
replacement for the full matrix until macOS completes.

| Platform | GigaChess /fast first list (ms) | UltraChess default (ms) | UltraChess inline (ms) |
|---|---:|---:|---:|
| Linux x64 | 7.55 | 341.89 | 336.13 |
| Linux ARM64 | 8.40 | 304.11 | 304.75 |
| Windows x64 | 7.90 | 224.83 | 223.90 |
| Windows ARM64 | 7.15 | 304.53 | 304.50 |

For these four hosts, first usable list is roughly 28–45× sooner with
GigaChess /fast cold (comparing matched host and each WASM entry).
Loaded /fast first-list times are 34.51–51.17 ms, still lower than WASM.
No process-launch or network latency included. Warm start-position perft
d4 GigaChess/UltraChess throughput spans 0.209–0.291×; all node counts
match. The raw warm FEN construction/in-place load diagnostic favors
GigaChess (2.21–3.35×), FEN write is near parity (0.93–0.98×), start
movegen is 0.47–0.77×, Kiwipete 0.20–0.47×, and cached check detection
3.11–9.47×. These are not identical FEN lifecycle contracts; the local
real-position lifecycle comparison above is near parity.
