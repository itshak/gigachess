# Board96 round 2

Prior c6fdaed matrix: Node 22/24 on Linux x64/ARM64, Windows x64/ARM64, macOS ARM64. 6/10 correctness jobs green, four Windows fixture failures; Rust Windows failure directly confirmed CRLF checkout, Linux/macOS tests green. Browser 3/3 and release evidence 8/8 green. Benchmark artifacts produced on all ten runners but failed correctness jobs are provisional until rerun.

| Lane | Geomean vs npm 0.6 | Geomean vs prior optimized root |
|---|---:|---:|
| Clone | 0.759 | 0.757 |
| Make/undo | 1.256 | 1.155 |
| Caller-buffer generation | 1.065 | 1.051 |
| Owned generation | 0.991 | 0.969 |
| SAN | 2.024 | 1.017 |
| FEN rendering | 1.038 | 1.030 |
| FEN parsing | 0.713 | 0.681 |
| Trusted replay | 1.457 | 0.944 |
| Checked replay | 1.745 | 0.939 |
| Perft | 1.001 | 0.955 |
| Parse boundary (encode + decode) | 0.802 | 0.768 |

Round 2: scalar split32 placement scanner accumulates Polyglot during parsing; skips only disjointness validation already proved by construction. Clone copies typed payload in a single constructor. Direct role decoding, reused checked role, standard rights mask, fused metadata writes and skip unchanged rights. Local real corpus/960/oracle tests pass, and local paired RC replay 1.046 trusted / 0.988 checked, FEN parse 0.781 (parser-only sample 0.842). This is not yet a cross-platform performance acceptance. Preserve fixture bytes with LF checkout, and accept line separators in text fixture parser. Rerun matrices before final selection. No release.

## Corrected CI run 46287736792 (a35a200)

All 10 jobs passed, including Windows x64 and ARM64. Geomeans over ten matched runners:
| Lane | vs v0.6.0 | vs optimized RC |
|---|---:|---:|
| Clone | 0.918 | 0.793 |
| Make/undo | 1.300 | 1.199 |
| Caller-buffer generation | 1.069 | 1.054 |
| Owned generation | 0.981 | 0.976 |
| SAN | 2.201 | 1.104 |
| FEN rendering | 1.036 | 1.034 |
| FEN parsing | 0.815 | 0.796 |
| Trusted replay | 1.703 | 1.076 |
| Checked replay | 1.968 | 1.037 |
| Perft | 0.997 | 0.966 |
| Parse boundary | 0.805 | 0.776 |

Trusted replay wins all ten against RC; checked wins eight, minimum 0.965.
Median retained total memory 335.5 B vs 1084.5 B (v0.6 comparison).
Native export fix 5eeb642 introduced actual runtime Color/Role values for
isolated-module consumers. Exact final export revision CI rerun is pending.

CBVault direct importer branch fce5ba4 passed 5/5 complete workspace CI.
BlindBase local staging branch bd264a3e: 12/12 isolated compressed codec
tests; all three Rust lockfiles pin same 0.3.0 source; full app API migration
not yet accepted. GigaBoard native adapter branch 5e0ff7b is in candidate
package CI after fixing Bun invocation and ambient const enum export.
