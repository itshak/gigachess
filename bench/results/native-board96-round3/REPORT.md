# Round 3 — direct fields, adapter migration and pawn-count ablation

Development candidate, not release acceptance. Round 2 independent Node matrix
46288527794 (10/10), browser 46288527818 and release-evidence 46288527793
succeeded; GigaBoard candidate adapter 46288530893 succeeded on three platforms.
These are previous-source results, not certification of this round.

## Local evidence

Node 24 Linux x64, 1,600 real positions, identical legal lists/counts.
Raw counterbalanced samples: kernel-local.json. Relative to round 2:
pawn batching count 1.217x, emit 1.056x, make/undo 1.064x, parse 1.029x,
clone 1.010x, checked replay 1.018x, trusted replay 0.996x.
Boolean early-exit attack probe alone count 0.930x, checked replay 1.036x;
combined count 1.160x. Select pawn batching for independent CI, not the
boolean probe. Both patches and the reproducible ablation runner are retained.
The castling-parser change was approximately 1.010x on the same corpus and
was discarded as inconclusive. Clone micro-screen (100k copies, ms):
constructor 50.38, slice 54.95, set 53.18, buffer 89.53, manual 51.79,
of 70.80; retain constructor. Neither clone nor FEN regression is resolved.

Direct fields validated against 19 shared vectors, ownership, malformed
inputs, 16,113 replay plies and 262,144 packed words. Independent Rust
oracle previously checked 5,362 roots including Chess960. New chess.js
adapter differential covers 16,113 plies, SAN/LAN/FEN, repetition and undo.
New chessops adapter differential covers 16,113 plies and 1,833 positions
including special moves and detached ownership. Existing compatibility
suites passed locally during development: chessops 51, chess.js 22,
chesstree 59, glyphs 11, null 95. PGN chunk suite also passed.
Exact-source full suite and independent CI remain required.

## Scope

Playable positions now use Board96 in chess.js, chessops and chesstree;
legacy permissive setup, lexical and compatibility fallbacks remain.
The root/core/fast native object API remains the independent control.
Direct Board96 peer matrix and pawn ablation added to CI. No publication.
BlindBase full GUI/MCP/frontend migration, Rust macOS regressions,
root removal and final coordinated release remain open.
