import assert from 'node:assert/strict';
import {Chess as Oracle} from 'chessops/chess';
import {parseFen as oracleFen,makeFen as oracleMakeFen} from 'chessops/fen';
import {makeSan as oracleSan,parseSan as oracleParseSan} from 'chessops/san';
import {Chess,parseFen,makeFen,makeSan,parseSan,SquareSet} from '../dist/chessops/index.js';
import {ensureZobristLoaded,ensureMagicTablesLoaded} from '../dist/native96.js';
import {nativePosition} from '../dist/chessops/nativeBridge.js';
import {realCorpus} from '../bench/compact-core/real-corpus.mjs';

// Cold playable setup must work without either table family.
const cold=Chess.default();
assert(cold[nativePosition]());
assert.equal(cold.allDests().get(12).size(),2);
await Promise.all([ensureZobristLoaded(),ensureMagicTablesLoaded()]);
const {games}=await realCorpus();
let plies=0,positions=0;
function check(pos,peer){
 assert(pos[nativePosition](),'valid playable setup did not use Board96');
 assert.equal(makeFen(pos.toSetup()),oracleMakeFen(peer.toSetup()));
 const a=pos.allDests(),b=peer.allDests();
 assert.equal(a.size,b.size);
 for(const [sq,d] of b){assert.equal(a.get(sq).lo,d.lo);assert.equal(a.get(sq).hi,d.hi);}
 assert.equal(pos.isCheck(),peer.isCheck());
 assert.equal(pos.isCheckmate(),peer.isCheckmate());
 assert.equal(pos.isStalemate(),peer.isStalemate());
 assert.equal(pos.isInsufficientMaterial(),peer.isInsufficientMaterial());
 positions++;
}
for(const g of games){
 const pos=Chess.default(),peer=Oracle.default();
 for(const word of g){
  const move={from:word&63,to:(word>>>6)&63};
  if(word>>>12)move.promotion=['','knight','bishop','rook','queen'][word>>>12];
  assert(pos.isLegal(move));assert(peer.isLegal(move));
  if(plies%11===0){
   check(pos,peer);const san=oracleSan(peer,move);
   assert.equal(makeSan(pos,move),san);
   const actual=parseSan(pos,san),expected=oracleParseSan(peer,san);assert.deepEqual([actual?.from,actual?.to,actual?.promotion],[expected?.from,expected?.to,expected?.promotion]);
  }
  pos.play(move);peer.play(move);plies++;
 }
 check(pos,peer);
}
// Explicit 960 rook origins, en passant, underpromotion and editor ownership.
for(const fen of [
 '4k3/8/8/8/8/8/8/RK5R w AH - 0 1',
 '4k3/8/8/8/8/8/8/5KR1 w G - 0 1',
 '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
 '4k3/P7/8/8/8/8/8/4K3 w - - 0 1'
]){
 const p=Chess.fromSetup(parseFen(fen).unwrap()).unwrap(),o=Oracle.fromSetup(oracleFen(fen).unwrap()).unwrap();
 check(p,o);
 for(const [f,d] of o.allDests())for(const t of d){
  const promotion=o.board.get(f).role==='pawn'&&(t<8||t>=56)?['knight','bishop','rook','queen']:[undefined];
  for(const r of promotion){const m={from:f,to:t,...(r?{promotion:r}:{})},c=p.clone(),q=o.clone();assert.equal(makeSan(c,m),oracleSan(q,m));c.play(m);q.play(m);check(c,q);check(p,o);}
 }
}
const p=Chess.default(),old=p[nativePosition]();
p.board.take(12);
assert.notEqual(p[nativePosition](),old);
p.board.set(12,{role:'pawn',color:'white'});
assert(p[nativePosition]());
p.turn='black';assert.equal(p[nativePosition]().turn,0);
p.turn='white';p.castles.castlingRights=SquareSet.empty();assert.equal(p[nativePosition]().castlingRights,0);
console.log({plies,positions,adapter:'chessops Board96'});
