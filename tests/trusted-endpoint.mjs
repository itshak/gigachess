import assert from "node:assert/strict";
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded,INITIAL_FEN} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
function encode(words,offset){
 const a=new Uint8Array(words.length*2+offset+1),v=new DataView(a.buffer,offset,words.length*2);
 words.forEach((w,i)=>v.setUint16(i*2,w,true));return a.subarray(offset,offset+words.length*2);
}
const coldWords=new Uint16Array(32).fill(65535),cold=Board96.fromMoves2Trusted(coldWords),ref=Board96.fromFen();
for(const w of coldWords)ref.playTrusted(w);
assert.equal(cold.toFen(),ref.toFen());assert.deepEqual(cold.checkersMask(),ref.checkersMask());
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
assert.deepEqual(cold.toBinary(),ref.toBinary());
const {games}=await realCorpus(256);let comparisons=0;
function verify(fen,v,words){
 const b=Board96.fromFen(fen,v);
 for(const w of words){assert(b.isLegal(w));b.playTrusted(w);}
 for(const input of [words,encode(words,0),encode(words,1)]){
  const t=Board96.fromMoves2Trusted(input,fen,v);
  assert.deepEqual(t.toBinary(),b.toBinary());
  assert.deepEqual(t.legalMoves(),b.legalMoves());comparisons++;
 }
}
for(const g of games)for(const n of new Set([0,1,8,16,23,24,25,32,g.length]))if(n<=g.length)verify(INITIAL_FEN,false,g.subarray(0,n));
for(const [fen,v,sans] of [
 ["7k/8/8/8/8/8/8/2RKR3 w Q - 0 1",true,["O-O-O"]],
 ["k7/8/8/8/8/8/8/6KR w K - 0 1",true,["O-O"]],
 ["k7/8/8/8/8/8/8/4KR2 w K - 0 1",true,["O-O"]],
 ["k7/8/8/5pP1/8/8/8/7K w - f6 0 1",false,["gxf6"]],
 ["1r5k/P7/8/8/8/8/8/7K w - - 0 1",false,["axb8=N"]],
 ["4k3/8/8/8/8/8/8/4K3 b - - 65535 65535",true,["--","--"]]
]){
 const b=Board96.fromFen(fen,v),words=[];
 for(const san of sans){const w=b.parseSan(san);assert.notEqual(w,null);words.push(w);b.playTrusted(w);}
 // Extend special prefix without assuming null is legal in check.
 for(let i=0;i<32;i++){const w=b.isLegal(65535)?65535:b.legalMoves()[0];if(w===undefined)break;words.push(w);b.playTrusted(w);}
 verify(fen,v,Uint16Array.from(words));
}
console.log({comparisons,cold:true,threshold:24});
