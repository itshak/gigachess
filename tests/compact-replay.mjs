import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Board, ensureZobristLoaded, calculateZobrist, packMove} from '../dist/reference/legacy.js';
await ensureZobristLoaded();
const rows = readFileSync(new URL('./data/replay-state-v1.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).filter(x => !x.startsWith('#'));
function snapshot(board) {
  const p = board.toPosition();
  p.castling = {...p.castling, white: [...p.castling.white], black: [...p.castling.black]};
  return p;
}
for (const row of rows) {
  const [kind, fen, san, hex, after, key] = row.split('\t');
  const word = Number.parseInt(hex, 16), chess960 = kind === '960';
  const board = Board.fromFen(fen, chess960 ? {chess960:true} : undefined);
  assert.equal(board.toSan(word), san, row);
  const start = snapshot(board);
  const undo = board.makeMove(word);
  assert.equal(board.toFen(), after, row);
  assert.equal(board.zobristHex(), key, row);
  const bytes = Uint8Array.of(0, word & 255, word >>> 8);
  for (const replay of [Board.fromMoves2(Uint16Array.of(word), fen, chess960), Board.fromMoves2Checked(bytes.subarray(1), fen, chess960)]) {
    assert.deepEqual(snapshot(replay), snapshot(board), row);
    assert.deepEqual(replay.zobrist(), calculateZobrist(replay));
  }
  board.unmakeMove(undo);
  assert.deepEqual(snapshot(board), start, row);
}
const fens = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '4k3/P7/8/3pP3/8/8/8/4K3 w - d6 17 42',
  '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1',
];
for (const fen of fens) {
  const b = new Board(fen);
  const expected = new Set(b.legalMoves());
  if (!b.inCheck()) expected.add(0xffff);
  // Both rook-square and normalized king-destination castle words are accepted.
  if (expected.has(packMove(4,7))) expected.add(packMove(4,6));
  if (expected.has(packMove(4,0))) expected.add(packMove(4,2));
  if (expected.has(packMove(4,6))) expected.add(packMove(4,7));
  if (expected.has(packMove(4,2))) expected.add(packMove(4,0));
  for (let w = 0; w < 65536; w++) {
    assert.equal(b._isLegalReplayWord(w), expected.has(w), fen + ' word ' + w.toString(16));
  }
}
assert.throws(() => Board.fromMoves2Checked(Uint16Array.of(packMove(12,28), packMove(52,36,5))), /ply 2/);
assert.throws(() => Board.fromMoves2Checked(Uint8Array.of(12)), /truncated/);
assert.throws(() => Board.fromMoves2(Uint8Array.of(12)), /truncated/);
const passBoard = new Board();
const passStart = snapshot(passBoard);
const passUndo = passBoard.makeMove(0xffff);
for (const replay of [Board.fromMoves2(Uint16Array.of(0xffff)), Board.fromMoves2Checked(Uint16Array.of(0xffff))]) {
  assert.deepEqual(snapshot(replay), snapshot(passBoard));
}
passBoard.unmakeMove(passUndo);
assert.deepEqual(snapshot(passBoard), passStart);
console.log('Compact replay: ' + rows.length + ' Rust vectors; ' + fens.length * 65536 + ' packed words');
