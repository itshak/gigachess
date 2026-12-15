import assert from "node:assert/strict";
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded,moveEvent} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
const {games}=await realCorpus(256);
const start=Board96.prepareReplayStart();
let records=0,plies=0,checks=0;
function verify(prepared,words){
 const b=prepared.startPosition(),states=[b.toBinary()],events=[undefined];
 for(const w of words){events.push(moveEvent(b,w));assert(b.play(w));states.push(b.toBinary());}
 const record=prepared.admit(words),out=new Uint32Array(20);
 for(const limit of [0,Math.min(3,words.length),words.length]){
  const a=record.scan({kind:"events",observer:(event,i)=>{assert.deepEqual(event,events[i]);checks++;if(event)event.encoded=0;return i<limit;}});
  assert.equal(a.visitedPlies,limit);assert.equal(a.completed,limit===words.length);assert.deepEqual(a.board.toBinary(),states[limit]);
  const c=record.scan({kind:"positions",out,observer:(i,w)=>{
   const view=new DataView(states[i].buffer,states[i].byteOffset);
   for(let j=0;j<20;j++)assert.equal(out[j],view.getUint32(j*4,true));
   assert.equal(w,i?words[i-1]:undefined);
   out.fill(0xffffffff);checks++;return i<limit;
  }});
  assert.equal(c.visitedPlies,limit);assert.equal(c.completed,limit===words.length);assert.deepEqual(c.board.toBinary(),states[limit]);
 }
 records++;plies+=words.length;
}
for(const g of games)verify(start,g);
for(const [fen,variant,sans] of [
 ["7k/8/8/8/8/8/8/2RKR3 w Q - 0 1","chess960",["O-O-O"]],
 ["k7/8/8/8/8/8/8/6KR w K - 0 1","chess960",["O-O"]],
 ["k7/8/8/8/8/8/8/4KR2 w K - 0 1","chess960",["O-O"]],
 ["k7/8/8/5pP1/8/8/8/7K w - f6 0 1","standard",["gxf6"]],
 ["1r5k/P7/8/8/8/8/8/7K w - - 0 1","standard",["axb8=N"]],
 ["4k3/8/8/8/8/8/8/4K3 b - - 65535 65535","chess960",["--","--"]]
]){
 const p=Board96.prepareReplayStart(fen,variant),b=p.startPosition(),words=[];
 for(const san of sans){const w=b.parseSan(san);assert.notEqual(w,null);words.push(w);assert(b.play(w));}
 verify(p,Uint16Array.from(words));
}
verify(start,new Uint16Array());
const r=start.admit(games[0]);
assert.throws(()=>r.scan({kind:"positions",out:new Uint32Array(19),observer:()=>{}}),/workspace/);
for(const kind of ["events","positions"]){
 const ctrl=new AbortController(),cb=()=>ctrl.abort(Error("stop"));
 assert.throws(()=>r.scan({kind,out:new Uint32Array(20),observer:cb},ctrl.signal),/stop/);
 assert.throws(()=>r.scan({kind,out:new Uint32Array(20),observer:()=>{throw Error("observer")}}),/observer/);
}
const detached=new Uint32Array(20);
assert.throws(()=>r.scan({kind:"positions",out:detached,observer:()=>{structuredClone(detached.buffer,{transfer:[detached.buffer]});}}),/workspace detached/);
console.log({records,plies,checks});
