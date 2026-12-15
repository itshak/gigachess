// Counterbalanced exploratory screen, full-state output parity outside timing.
// Usage: node --expose-gc bench/compact-core/replay-port-screen.mjs name=dist-dir ...
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {realCorpus} from "./real-corpus.mjs";
const variants=await Promise.all(process.argv.slice(2).map(async arg=>{
 const [name,dir]=arg.split("="),url=p=>pathToFileURL(resolve(dir,p)).href;
 const api=await import(url("index.js")),adapter=await import(url("chessjs.js"));
 await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);
 return {name,Board:api.Board96,Chess:adapter.Chess,exportSan:api.moves2ToSanMovetext,initialFen:api.INITIAL_FEN};
}));
assert(variants.length>=2);
const corpus=await realCorpus(),digest=corpus.digest;
const prefix=process.env.REPLAY_PREFIX===undefined?undefined:Number(process.env.REPLAY_PREFIX);
assert(prefix===undefined||(Number.isSafeInteger(prefix)&&prefix>=0));
const games=prefix===undefined?corpus.games:corpus.games.filter(g=>g.length>=prefix).map(g=>g.subarray(0,prefix)),plies=games.reduce((n,g)=>n+g.length,0);
const bytes=games.map(g=>{const a=new Uint8Array(g.length*2);const v=new DataView(a.buffer);g.forEach((w,i)=>v.setUint16(i*2,w,true));return a;});
const odd=bytes.map(a=>{const b=new Uint8Array(a.length+3);b.set(a,1);return b.subarray(1,1+a.length);});
const lanes={
 checkedWords:{input:games,run:(v,g)=>v.Board.fromMoves2Checked(g),reps:4},
 trustedWords:{input:games,run:(v,g)=>v.Board.fromMoves2Trusted(g),reps:4},
 checkedAligned:{input:bytes,run:(v,g)=>v.Board.fromMoves2Checked(g),reps:4},
 checkedOdd:{input:odd,run:(v,g)=>v.Board.fromMoves2Checked(g),reps:4},
 trustedOdd:{input:odd,run:(v,g)=>v.Board.fromMoves2Trusted(g),reps:4},
 adapterOdd:{input:odd,run:(v,g)=>v.Chess.fromMoves2(g),reps:1,adapter:true},
 adapterWords:{input:games,run:(v,g)=>v.Chess.fromMoves2(g),reps:1,adapter:true},
};
if(variants.every(v=>v.exportSan))lanes.sanExport={input:games,run:(v,g)=>v.exportSan(v.initialFen,g),reps:3,notation:true};
const results={},median=a=>[...a].sort((a,b)=>a-b)[a.length>>1],blocks=Number(process.env.REPLAY_BLOCKS??8);
let sink=0;
for(const [name,lane] of Object.entries(lanes)){
 if(process.env.REPLAY_LANES&&!process.env.REPLAY_LANES.split(",").includes(name))continue;
 const digests={};
 for(const v of variants){
  const h=createHash("sha256");
  for(const g of lane.input){const b=lane.run(v,g);if(lane.notation)h.update(b);else if(lane.adapter){h.update(b.fen());h.update(b.zobristHex());h.update(Buffer.from(b.toMoves2().buffer));}else h.update(b.toBinary());}
  digests[v.name]=h.digest("hex");
 }
 assert.equal(new Set(Object.values(digests)).size,1,name+JSON.stringify(digests));
 const raw=Object.fromEntries(variants.map(v=>[v.name,[]]));
 for(let k=-3;k<blocks;k++){
  const order=variants.map((_,i)=>(i+Math.max(0,k))%variants.length);if(k%2)order.reverse();
  for(const i of order){
   const v=variants[i];let sum=0;const start=performance.now();
   for(let r=0;r<Number(process.env.REPLAY_REPS??lane.reps);r++)for(const g of lane.input){
    const b=lane.run(v,g);
    sum^=lane.notation?b.length:lane.adapter?b.zobrist().lo:b.zobristLo;
   }
   sink^=sum;if(k>=0)raw[v.name].push(performance.now()-start);
  }
 }
 const base=median(raw[variants[0].name]);
 results[name]={reps:Number(process.env.REPLAY_REPS??lane.reps),raw,medianMs:Object.fromEntries(variants.map(v=>[v.name,median(raw[v.name])])),speedup:Object.fromEntries(variants.map(v=>[v.name,base/median(raw[v.name])])),digests};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,games:games.length,sourceRecords:corpus.seen,emptyRecords:corpus.empty,prefix,plies,corpus:digest,results,sink},null,2));
