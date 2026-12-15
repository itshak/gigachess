# GigaChess 0.8.0 candidate benchmark evidence

Runtime: `b920b2668fb219b14b1195a42637ce3ea7ef49c2` (identical to Round 17 and independently accepted candidate `6a23ed96f9474bdc15de1d080b259032fb268883`). Engineering accepted; owner-requested fresh competitor refresh completed successfully (6/6 jobs, 120/120 official gates).

## Million-game replay

1,000,000 real source records; 999,904 nonempty games, 67,507,026 plies. All compared endpoint and logical observation digests matched. Final qualification, paired endpoint blocks and three certified projection blocks.

| Workload | Linux x64 | Linux ARM64 |
|---|---:|---:|
| Checked endpoint vs npm 0.7.1 | 1.200× | 1.180× |
| Trusted endpoint vs npm 0.7.1 | 1.946× | 2.310× |
| Certified logical observation vs full snapshots, admission excluded | 19.02× | 14.54× |

![Round 17 million-game certified logical observation timings](../assets/benchmark-080-projection.svg)

The graphic depicts the earlier Round 17 repetition; the table above is the final repetition.

The projection comparison is within the candidate, not against 0.7.1. The control reads the same logical fields from complete snapshots, and both return coherent endpoints. Three measured blocks; admission excluded.

## Pure-JavaScript competitor results

Five Node 24 configurations (Linux x64/ARM64, Windows x64/ARM64, macOS ARM64), five samples each. Fresh exact-runtime run [49594738645](https://github.com/itshak/gigachess/actions/runs/49594738645). Each peer job passed all 24 official gates plus the native comparison correctness checks. GigaChess throughput divided by peer throughput; all five configurations included.

| Workload | Peer | Range |
|---|---|---:|
| legal-movegen-positions | drumevp-raw-movegen | 2.334–2.708× |
| legal-movegen-positions | drumevp-published-fresh-engine | 6.505–11.367× |
| legal-movegen-positions | chessops-dests | 2.214–2.554× |
| legal-movegen-positions | chess.js-SAN | 91.857–208.914× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-source | 2.617–2.877× |
| fresh-preconstructed-legal-movegen-positions | drumevp-no-cache-published | 2.659–3.252× |
| cached-move-list-positions | drumevp-cached | 0.047–0.104× |
| fen-parse-and-write-positions | drumevp | 2.828–5.420× |
| fen-parse-and-write-positions | drumevp-published | 2.758–6.420× |
| fen-parse-and-write-positions | chess.js | 4.359–18.334× |
| uci-game-replay-plies | drumevp-validated | 4.514–8.588× |
| uci-game-replay-plies | drumevp-published-validated | 8.180–9.740× |
| uci-game-replay-plies | chess.js-validated | 343.089–469.958× |
| mixed-perft-nodes | drumevp-no-hash | 1.677–3.482× |
| mixed-perft-nodes | drumevp-full-hash | 1.939–4.687× |
| mixed-perft-nodes | drumevp-published | 1.763–3.690× |
| mixed-perft-nodes | chessops | 5.541–13.161× |
| deep-perft-start-d4-nodes | drumevp-no-hash | 1.683–2.235× |
| deep-perft-start-d4-nodes | drumevp-full-hash | 2.374–2.912× |
| deep-perft-start-d4-nodes | drumevp-published | 1.889–2.182× |
| deep-perft-start-d4-nodes | chessops | 10.226–13.874× |
| deep-perft-kiwipete-d4-nodes | drumevp-no-hash | 1.977–2.571× |
| deep-perft-kiwipete-d4-nodes | drumevp-full-hash | 1.854–2.942× |
| deep-perft-kiwipete-d4-nodes | drumevp-published | 1.535–2.430× |
| deep-perft-kiwipete-d4-nodes | chessops | 10.993–12.415× |
| deep-perft-pos3-d4-nodes | drumevp-no-hash | 0.751–1.758× |
| deep-perft-pos3-d4-nodes | drumevp-full-hash | 1.290–2.292× |
| deep-perft-pos3-d4-nodes | drumevp-published | 1.117–1.718× |
| deep-perft-pos3-d4-nodes | chessops | 4.874–8.509× |
| deep-perft-pos5-d4-nodes | drumevp-no-hash | 1.068–1.493× |
| deep-perft-pos5-d4-nodes | drumevp-full-hash | 1.101–1.807× |
| deep-perft-pos5-d4-nodes | drumevp-published | 0.945–1.386× |
| deep-perft-pos5-d4-nodes | chessops | 5.620–8.366× |

Cached drumevp list retrieval is intentionally distinct from fresh generation; macOS endgame perft loses to its no-hash path and promotion perft loses to its published path. Move-list output APIs differ: chess.js produces SAN, chessops destination bitsets (promotion expansion differs), GigaChess and drumevp packed moves. Do not treat those as equivalent raw move-generation rates. FEN EP serialization differences are separately checked; drumevp has no equivalent SAN/PGN/Chess960 API. WASM UltraChess is a separate category, raw results retained in the same run.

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
[prepublication refresh](../openspec/changes/archive/2026-12-15-port-rust-native-replay-performance/evidence/final-peer-refresh-local/).
The requested five-platform refresh completed: [run 49594738645](https://github.com/itshak/gigachess/actions/runs/49594738645).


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
Raw receipt: [wasm-real.json](../openspec/changes/archive/2026-12-15-port-rust-native-replay-performance/evidence/final-peer-refresh-local/wasm-real.json).

### Hosted prepublication refresh — all five peer configurations

Run [49594738645](https://github.com/itshak/gigachess/actions/runs/49594738645): 6/6 successful jobs, including extended perft; 120/120 official gates across the five peer jobs.

| Platform | GigaChess /fast cold (ms) | /fast loaded (ms) | UltraChess default (ms) | UltraChess inline (ms) |
|---|---:|---:|---:|---:|
| macos-15 | 8.50 | 38.68 | 507.99 | 491.84 |
| ubuntu-24.04-arm | 8.40 | 40.94 | 304.11 | 304.75 |
| ubuntu-latest | 7.55 | 35.34 | 341.89 | 336.13 |
| windows-11-arm | 7.15 | 51.17 | 304.53 | 304.50 |
| windows-latest | 7.90 | 34.51 | 224.83 | 223.90 |

GigaChess /fast cold first-list advantage over both UltraChess entries: 28.36–59.79×; optional tables loaded: 5.95–13.13×. Local files, no process launch/network time.

| Warm workload | GigaChess / UltraChess throughput |
|---|---:|
| FEN construct / in-place load | 2.207–3.835× |
| FEN serialization | 0.548–0.982× |
| Start move list | 0.474–0.773× |
| Kiwipete move list | 0.199–1.094× |
| Check detection | 3.115–9.470× |
| Start perft d4 | 0.209–0.403× |

Perft node parity on all five platforms. FEN lifecycle and list output differences remain as described above.
