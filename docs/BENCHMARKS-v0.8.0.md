# GigaChess 0.8.0 candidate benchmark evidence

Candidate runtime: `16a8686d4862ebd94ee4b47ee7670b8588cf943b` (identical src tree to Round 17). Unpublished; engineering acceptance pending.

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
