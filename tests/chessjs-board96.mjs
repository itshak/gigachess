import assert from 'node:assert/strict';
import {Chess as Oracle} from 'chess.js';
import {Chess} from '../dist/chessjs.js';
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded} from '../dist/native96.js';
import {realCorpus} from '../bench/compact-core/real-corpus.mjs';
const cold=new Chess();assert(cold.boardInstance instanceof Board96);assert.equal(cold.moves().length,20);
assert.equal(cold.zobristHex(),'0000000000000000');
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
const {games}=await realCorpus();let plies=0;
for(const g of games){
 const p=new Chess(),o=new Oracle(),initial=p.fen();
 for(const word of g){
  const b=p.boardInstance;assert(b instanceof Board96);
  const san=b.toSan(word),actual=p.move(san),expected=o.move(san);
  assert.equal(actual.san,expected.san);assert.equal(actual.lan,expected.lan);
  assert.equal(p.fen(),o.fen());assert.equal(actual.before,expected.before);assert.equal(actual.after,expected.after);
  assert.equal(p.isCheck(),o.isCheck());assert.equal(p.isThreefoldRepetition(),o.isThreefoldRepetition());
  plies++;
 }
 assert.deepEqual(p.toMoves2(),g);
 for(let j=g.length;j>0;j--){assert(p.undo());o.undo();assert.equal(p.fen(),o.fen());}
 assert.equal(p.fen(),initial);
}
const game=new Chess();game.move('e2e4');game.move('e7e5');const words=game.toMoves2();
const raw=new Uint8Array(1+words.length*2),view=new DataView(raw.buffer);
for(let i=0;i<words.length;i++)view.setUint16(1+2*i,words[i],true);
const copy=Chess.fromMoves2(raw.subarray(1));assert.equal(copy.fen(),game.fen());
const pos=copy.historyEntries[0].before;pos.loadFen("4k3/8/8/8/8/8/8/4K3 w - - 0 1");assert.equal(copy.fen(),game.fen());
console.log({plies,adapter:'chess.js Board96',undo:true});
