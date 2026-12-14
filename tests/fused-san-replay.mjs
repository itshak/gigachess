import assert from "node:assert/strict";
import {Board96,ensureZobristLoaded,ensureMagicTablesLoaded,INITIAL_FEN,moves2ToSanMovetext} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
let plies=0,alternatives=0;
function verify(fen,variant,words){
 const b=variant?Board96.fromFenWithVariant(fen,variant):Board96.fromFen(fen),reference=b.clone();
 for(const word of words){
  if(plies%13===0)for(const alternative of b.legalMoves()){
   const child=b.clone(),expected=b.clone(),san=expected.toSan(alternative);
   expected.playTrusted(alternative);
   assert.equal(child.playWithSan(alternative),san);
   assert.deepEqual(child.toBinary(),expected.toBinary());alternatives++;
  }
  const san=reference.toSan(word);reference.playTrusted(word);
  assert.equal(b.playWithSan(word),san);
  assert.deepEqual(b.toBinary(),reference.toBinary());
  plies++;
 }
 assert.deepEqual(b.toBinary(),reference.toBinary());
}
const {games}=await realCorpus();
for(const words of games)verify(INITIAL_FEN,undefined,words);
for(const [fen,variant,move] of [
 ["7k/8/8/8/8/8/8/2RKR3 w Q - 0 1","chess960","O-O-O"],
 ["k7/8/8/8/8/8/8/6KR w K - 0 1","chess960","O-O"],
 ["k7/8/8/8/8/8/8/4KR2 w K - 0 1","chess960","O-O"],
 ["k7/8/8/5pP1/8/8/8/7K w - f6 0 1","standard","gxf6"],
 ["1r5k/P7/8/8/8/8/8/7K w - - 0 1","standard","axb8=N"],
 ["4k3/8/8/8/8/8/8/4K3 b - - 65535 65535","chess960","--"],
 ["7k/5Q2/6K1/8/8/8/8/8 w - - 0 1","standard","Qg7#"]
]){
 const b=Board96.fromFenWithVariant(fen,variant),word=b.parseSan(move);assert.notEqual(word,null);
 verify(fen,variant,Uint16Array.of(word));
 assert.equal(moves2ToSanMovetext(fen,Uint16Array.of(word),"*",variant),(b.turn?b.fullmove+". ":b.fullmove+"... ")+b.toSan(word)+" *");
}
const b=Board96.fromFen(),before=b.toBinary();
for(const word of [0,-1,65536,0x5000,NaN,1.5]){assert.equal(b.playWithSan(word),null);assert.deepEqual(b.toBinary(),before);}
console.log({plies,alternatives,illegalAtomic:true});
