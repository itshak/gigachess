// Equal-scope certified endpoint, admission and primitive scan comparison.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {realCorpus} from "./real-corpus.mjs";
const {games,digest}=await realCorpus();
const variants=await Promise.all(process.argv.slice(2).map(async arg=>{
 const [name,dir]=arg.split("="),api=await import(pathToFileURL(resolve(dir,"index.js")).href);
 await Promise.all([api.ensureZobristLoaded(),api.ensureMagicTablesLoaded()]);
 return {name,api,records:games.map(w=>api.Board96.admitReplay(w))};
}));
assert(variants.length>=2);
const lanes={
 endpoint:(v,i)=>v.records[i].endPosition(),
 admitAndEnd:(v,i)=>v.api.Board96.admitReplay(games[i]).endPosition(),
 keys:(v,i,emit)=>v.records[i].scanKeys(emit).board,
 events:(v,i,emit)=>v.records[i].scan((b,e,ply)=>{const c=b.checkersMask();emit(ply,e?.encoded,b.zobristLo,b.zobristHi,c.lo,c.hi,e);}).board,
};
const blocks=Number(process.env.REPLAY_BLOCKS??30),reps=Number(process.env.REPLAY_REPS??5),median=a=>[...a].sort((a,b)=>a-b)[a.length>>1],results={};let sink=0;
for(const [name,lane] of Object.entries(lanes)){
 const digests={};
 for(const v of variants){
  const h=createHash("sha256");
  for(let i=0;i<games.length;i++){const b=lane(v,i,(...values)=>h.update(JSON.stringify(values)));h.update(b.toBinary());}
  digests[v.name]=h.digest("hex");
 }
 assert.equal(new Set(Object.values(digests)).size,1,name);
 const raw=Object.fromEntries(variants.map(v=>[v.name,[]]));
 for(let k=-3;k<blocks;k++){
  const order=variants.map((_,i)=>(i+Math.max(0,k))%variants.length);if(k%2)order.reverse();
  for(const index of order){
   const v=variants[index],t=performance.now();let sum=0;
   for(let r=0;r<reps;r++)for(let i=0;i<games.length;i++){const b=lane(v,i,(ply,w,l,h,cl,ch)=>{sum^=ply^(w??0)^l^h^cl^ch;});sum^=b.zobristLo;}
   sink^=sum;if(k>=0)raw[v.name].push(performance.now()-t);
  }
 }
 const ms=Object.fromEntries(variants.map(v=>[v.name,median(raw[v.name])]));
 results[name]={raw,medianMs:ms,speedup:Object.fromEntries(variants.map(v=>[v.name,ms[variants[0].name]/ms[v.name]])),digests};
}
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,corpus:digest,blocks,reps,games:games.length,plies:games.reduce((n,g)=>n+g.length,0),results,sink},null,2));
