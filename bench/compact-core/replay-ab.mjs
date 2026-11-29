// Compare the same full-state replay contract against the actual npm release.
// Run with a path to the extracted gigachess@0.6.0 package's dist/index.js.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import os from 'node:os';
import * as candidate from '../../dist/reference/legacy.js';
const reference = await import(pathToFileURL(resolve(process.argv[2])).href);
await Promise.all([reference.ensureZobristLoaded(), candidate.ensureZobristLoaded()]);
let seed = 0x8d163e42;
const games = [];
for (let i = 0; i < 96; i++) {
  const board = new reference.Board(), words = [];
  for (let ply = 0; ply < 100; ply++) {
    const legal = board.legalMoves();
    if (!legal.length) break;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const word = legal[seed % legal.length];
    words.push(word);
    board.makeMove(word);
  }
  games.push({words:Uint16Array.from(words), fen:board.toFen(), key:board.zobristHex()});
}
const digest = createHash('sha256');
for (const game of games) {
  for (const w of game.words) digest.update(Uint8Array.of(w & 255, w >>> 8));
  digest.update(game.fen).update(game.key);
}
for (const api of [reference, candidate]) for (const g of games) for (const method of ['fromMoves2','fromMoves2Checked']) {
  const b = api.Board[method](g.words);
  assert.equal(b.toFen(), g.fen);
  assert.equal(b.zobristHex(), g.key);
}
const lanes = ['fromMoves2','fromMoves2Checked','makeMove'];
const plies = games.reduce((n,g)=>n+g.words.length,0);
let sink = 0;
function measure(api, lane, repeats) {
  const Board = api.Board;
  const start = performance.now();
  for (let r=0;r<repeats;r++) for (const g of games) {
    let b;
    if (lane === 'makeMove') {
      b = new Board();
      for (const w of g.words) b.makeMove(w);
    } else b = Board[lane](g.words);
    sink ^= b.zobristLo;
  }
  return (performance.now()-start)*1e6/(plies*repeats);
}
const median = a => [...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const results = {};
for (const lane of lanes) {
  measure(reference,lane,4); measure(candidate,lane,4);
  const a=[], b=[];
  for (let round=0;round<8;round++) {
    if (round%2===0) { a.push(measure(reference,lane,5)); b.push(measure(candidate,lane,5)); }
    else { b.push(measure(candidate,lane,5)); a.push(measure(reference,lane,5)); }
  }
  results[lane]={referenceNs:median(a),candidateNs:median(b),speedup:median(a)/median(b),rawReference:a,rawCandidate:b};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,games:games.length,plies,digest:digest.digest('hex'),sink,results},null,2));
