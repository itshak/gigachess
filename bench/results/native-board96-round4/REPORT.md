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
