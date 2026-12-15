// Exact-output A/A2/B comparisons of existing native API primitives.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {realCorpus} from "./real-corpus.mjs";
const {games,digest}=await realCorpus(256);
const variants=await Promise.all(process.argv.slice(2).map(async arg=>{
 const [name,dir]=arg.split("="),api=await import(pathToFileURL(resolve(dir,"index.js")).href);
 await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);return {name,api};
}));
assert(variants.length>=2);
const fens=[],words=[];
for(const g of games){const b=variants[0].api.Board96.fromFen();for(let i=0;i<g.length;i++){if(i%11===0){fens.push(b.toFen());words.push(g[i]);}b.playTrusted(g[i]);}}
for(const v of variants){
 v.boards=fens.map(f=>v.api.Board96.fromFen(f));
 v.scratch=v.boards.map(b=>b.clone());v.out=new Uint16Array(256);
 v.bytes=v.boards.map(b=>b.toBinary());
}
const lanes={
 legality:{run:(v,i)=>v.boards[i].isLegal(words[i])?1:0,reps:40},
 legalMoves:{run:(v,i)=>{const n=v.boards[i].legalMovesInto(v.out);let s=n;for(let j=0;j<n;j++)s=(s*31+v.out[j])|0;return s;},verify:(v,i)=>[...v.boards[i].legalMoves()].sort((a,b)=>a-b),reps:12},
 makeUndo:{run:(v,i)=>{const b=v.boards[i],u=v.scratch[i];b.makeMove(words[i],u);const s=b.zobristLo;b.unmakeMove(u);return s;},verify:(v,i)=>{const b=v.boards[i].clone();b.playTrusted(words[i]);return Buffer.from(b.toBinary()).toString("hex");},reps:20},
 fenParse:{run:(v,i)=>v.api.Board96.fromFen(fens[i]).zobristLo,reps:8},
 fenWrite:{run:(v,i)=>v.boards[i].toFen().length,verify:(v,i)=>v.boards[i].toFen(),reps:12},
 sanWrite:{run:(v,i)=>v.boards[i].toSan(words[i]).length,verify:(v,i)=>v.boards[i].toSan(words[i]),reps:15},
 sanParse:{run:(v,i)=>v.boards[i].parseSan(v.sans[i]),reps:12},
 binaryRead:{run:(v,i)=>v.api.Board96.fromBinary(v.bytes[i]).zobristLo,reps:8},
 binaryWrite:{run:(v,i)=>{v.boards[i].encodeInto(v.bytes[i]);return v.bytes[i][80];},reps:20},
 perft:{run:(v,i)=>v.boards[i*64].perft(3),count:Math.floor(fens.length/64),reps:1}
};
const sans=variants[0].boards.map((b,i)=>b.toSan(words[i]));for(const v of variants)v.sans=sans;
const blocks=Number(process.env.REPLAY_BLOCKS??20),median=a=>[...a].sort((a,b)=>a-b)[a.length>>1],results={};let sink=0;
for(const [name,lane] of Object.entries(lanes)){
 const n=lane.count??fens.length, digests={};
 for(const v of variants){const h=createHash("sha256");for(let i=0;i<n;i++)h.update(JSON.stringify((lane.verify??lane.run)(v,i))+"\n");digests[v.name]=h.digest("hex");}
 assert.equal(new Set(Object.values(digests)).size,1,name+JSON.stringify(digests));
 const raw=Object.fromEntries(variants.map(v=>[v.name,[]]));
 for(let k=-3;k<blocks;k++){
  const order=variants.map((_,i)=>(i+Math.max(0,k))%variants.length);if(k%2)order.reverse();
  for(const index of order){const v=variants[index],t=performance.now();let sum=0;
   for(let r=0;r<lane.reps;r++)for(let i=0;i<n;i++)sum^=lane.run(v,i);
   sink^=sum;if(k>=0)raw[v.name].push(performance.now()-t);
  }
 }
 const ms=Object.fromEntries(variants.map(v=>[v.name,median(raw[v.name])]));
 results[name]={count:n,reps:lane.reps,raw,medianMs:ms,speedup:Object.fromEntries(variants.map(v=>[v.name,ms[variants[0].name]/ms[v.name]])),digests};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,positions:fens.length,corpus:digest,results,sink},null,2));
