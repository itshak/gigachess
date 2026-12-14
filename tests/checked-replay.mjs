import assert from "node:assert/strict";
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded,moveEvent,INITIAL_FEN} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
const {games}=await realCorpus();
let observations=0,prefixes=0;
for(const words of games){
 const expected=Board96.fromFen(),states=[expected.toBinary()],events=[undefined];
 for(const w of words){events.push(moveEvent(expected,w));assert(expected.play(w));states.push(expected.toBinary());}
 const input=words.slice();
 const full=Board96.scanChecked(input,(b,e,ply)=>{
  assert.deepEqual(b.toBinary(),states[ply]);assert.deepEqual(e,events[ply]);observations++;
  b.loadFen(INITIAL_FEN);input.fill(65535);if(e)e.encoded=0;
 });
 assert(full.completed);assert.equal(full.validatedPlies,words.length);assert.equal(full.visitedPlies,words.length);assert.deepEqual(full.board.toBinary(),states.at(-1));
 for(const scope of ["prefix","full"]){
  const stop=Math.min(3,words.length),r=Board96.scanChecked(words,(_,__,ply)=>ply<stop,{scope});
  assert.equal(r.visitedPlies,stop);assert.equal(r.validatedPlies,scope==="full"?words.length:stop);
  assert.deepEqual(r.board.toBinary(),states[stop]);prefixes++;
 }
 // Independently refresh each sampled prefix through FEN, including cache checks.
 for(const n of [0,1,7,24,words.length].filter(n=>n<=words.length)){
  const r=Board96.admitReplay(words.subarray(0,n)).endPosition();
  assert.deepEqual(r.toBinary(),states[n]);
 }
}
const b=Board96.fromFen(),w=b.parseSan("e4"),bad=Uint16Array.of(w,0);
assert.equal(Board96.scanChecked(bad,(_,__,ply)=>ply<1,{scope:"prefix"}).validatedPlies,1);
assert.throws(()=>Board96.scanChecked(bad,(_,__,ply)=>ply<1),/ply 2/);
assert.throws(()=>Board96.scanChecked(bad,()=>false),/ply 2/);
let called=0;
assert.throws(()=>Board96.scanChecked(Uint8Array.of(1),()=>{called++;}),/truncated/);assert.equal(called,0);
const signal=new AbortController();
assert.throws(()=>Board96.scanChecked(bad,(_,__,ply)=>{if(ply===1)signal.abort(Error("stop now"));},{signal:signal.signal}),/stop now/);
assert.throws(()=>Board96.scanChecked(bad,()=>{throw Error("observer");}),/observer/);
const empty=Board96.scanChecked(new Uint16Array(),()=>false,{variant:"chess960"});
assert(empty.completed);assert.equal(empty.board.variant,"chess960");
const unaligned=new Uint8Array(3);new DataView(unaligned.buffer).setUint16(1,w,true);
assert.equal(Board96.scanChecked(unaligned.subarray(1),()=>{}).board.toFen(),Board96.fromMoves2Checked(Uint16Array.of(w)).toFen());
assert.throws(()=>Board96.scanChecked(new Uint8Array(new SharedArrayBuffer(2)),()=>{}),/unstable/);
for(const [fen,variant,san] of [
 ["7k/8/8/8/8/8/8/2RKR3 w Q - 0 1","chess960","O-O-O"],
 ["k7/8/8/8/8/8/8/6KR w K - 0 1","chess960","O-O"],
 ["k7/8/8/8/8/8/8/4KR2 w K - 0 1","chess960","O-O"],
 ["k7/8/8/5pP1/8/8/8/7K w - f6 0 1","standard","gxf6"],
 ["1r5k/P7/8/8/8/8/8/7K w - - 0 1","standard","axb8=N"],
 ["4k3/8/8/8/8/8/8/4K3 b - - 65535 65535","chess960","--"]
]){
 const p=Board96.fromFenWithVariant(fen,variant),word=p.parseSan(san),event=moveEvent(p,word);p.playTrusted(word);
 const r=Board96.scanChecked(Uint16Array.of(word),(q,e,n)=>{if(n)assert.deepEqual(e,event);},{fen,variant});
 assert.deepEqual(r.board.toBinary(),p.toBinary());
}
console.log({observations,prefixes,malformedSuffix:true,cancellation:true,ownership:true});
