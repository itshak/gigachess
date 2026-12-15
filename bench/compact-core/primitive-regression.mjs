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
assert(variants.length>=2||process.env.PRIMITIVE_WORKER==="1");
const fens=[],words=[];
for(const g of games){const b=variants[0].api.Board96.fromFen();for(let i=0;i<g.length;i++){if(i%11===0){fens.push(b.toFen());words.push(g[i]);}b.playTrusted(g[i]);}}
for(const v of variants){
 v.boards=fens.map(f=>v.api.Board96.fromFen(f));
 v.scratch=v.boards.map(b=>b.clone());v.out=new Uint16Array(256);
 v.bytes=v.boards.map(b=>b.toBinary());
}
const lanes={
 legality:{run:(v,i)=>v.boards[i].isLegal(words[i])?1:0,verify:(v,i)=>[words[i],0,65535,words[i]^0x8000,words[i]^0x4000,words[i]^63,words[i]^4032].map(w=>v.boards[i].isLegal(w)),reps:40},
 legalMoves:{run:(v,i)=>{const n=v.boards[i].legalMovesInto(v.out);let s=n;for(let j=0;j<n;j++)s=(s*31+v.out[j])|0;return s;},verify:(v,i)=>[...v.boards[i].legalMoves()].sort((a,b)=>a-b),reps:12},
 makeUndo:{run:(v,i)=>{const b=v.boards[i],u=v.scratch[i];b.makeMove(words[i],u);const s=b.zobristLo;b.unmakeMove(u);return s;},verify:(v,i)=>{const b=v.boards[i].clone(),u=b.clone();b.makeMove(words[i],u);const after=Buffer.from(b.toBinary()).toString("hex");b.unmakeMove(u);return [after,Buffer.from(b.toBinary()).toString("hex")];},reps:20},
 fenParse:{run:(v,i)=>v.api.Board96.fromFen(fens[i]).zobristLo,verify:(v,i)=>Buffer.from(v.api.Board96.fromFen(fens[i]).toBinary()).toString("hex"),reps:8},
 fenWrite:{run:(v,i)=>v.boards[i].toFen().length,verify:(v,i)=>v.boards[i].toFen(),reps:12},
 sanWrite:{run:(v,i)=>v.boards[i].toSan(words[i]).length,verify:(v,i)=>v.boards[i].toSan(words[i]),reps:15},
 sanParse:{run:(v,i)=>v.boards[i].parseSan(v.sans[i]),reps:12},
 binaryRead:{run:(v,i)=>v.api.Board96.fromBinary(v.bytes[i]).zobristLo,verify:(v,i)=>Buffer.from(v.api.Board96.fromBinary(v.bytes[i]).toBinary()).toString("hex"),reps:8},
 binaryWrite:{run:(v,i)=>{v.boards[i].encodeInto(v.bytes[i]);return v.bytes[i][80];},verify:(v,i)=>{const out=new Uint8Array(96);v.boards[i].encodeInto(out);return Buffer.from(out).toString("hex");},reps:20},
 perft:{run:(v,i)=>v.boards[i*64].perft(3),count:Math.floor(fens.length/64),reps:1}
};
const sans=variants[0].boards.map((b,i)=>b.toSan(words[i]));for(const v of variants)v.sans=sans;
const blocks=Number(process.env.REPLAY_BLOCKS??20),median=a=>[...a].sort((a,b)=>a-b)[a.length>>1],results={};let sink=0;
const multiplier=Number(process.env.PRIMITIVE_REPS_MULTIPLIER??1);
assert(Number.isSafeInteger(multiplier)&&multiplier>=1);
if(process.env.PRIMITIVE_WORKER==="1"){
 assert.equal(variants.length,1);
 const v=variants[0],name=process.env.PRIMITIVE_LANES,lane=lanes[name];
 assert(lane);
 const n=lane.count??fens.length,reps=lane.reps*multiplier;
 const h=createHash("sha256");
 for(let i=0;i<n;i++)h.update(JSON.stringify((lane.verify??lane.run)(v,i))+"\n");
 const input=createHash("sha256").update(JSON.stringify([fens,words,sans])).digest("hex");
 process.on("message",message=>{
  if(message==="stop"){process.disconnect();return;}
  assert.equal(message,"sample");
  const cpu=process.cpuUsage(),t=performance.now();let sum=0;
  for(let r=0;r<reps;r++)for(let i=0;i<n;i++)sum=(Math.imul(sum,31)+(lane.run(v,i)??-1))|0;
  const wallMs=performance.now()-t,c=process.cpuUsage(cpu);
  process.send({wallMs,cpuMs:(c.user+c.system)/1000,sink:sum,memory:process.memoryUsage()});
 });
 process.send({ready:true,pid:process.pid,node:process.version,platform:process.platform,arch:process.arch,corpus:digest,input,digest:h.digest("hex"),count:n,reps});
}else{
for(const [name,lane] of Object.entries(lanes)){
 if(process.env.PRIMITIVE_LANES&&!process.env.PRIMITIVE_LANES.split(",").includes(name))continue;
 const n=lane.count??fens.length, digests={},reps=lane.reps*multiplier;
 for(const v of variants){const h=createHash("sha256");for(let i=0;i<n;i++)h.update(JSON.stringify((lane.verify??lane.run)(v,i))+"\n");digests[v.name]=h.digest("hex");}
 assert.equal(new Set(Object.values(digests)).size,1,name+JSON.stringify(digests));
 const raw=Object.fromEntries(variants.map(v=>[v.name,[]]));
 for(let k=-3;k<blocks;k++){
  const order=variants.map((_,i)=>(i+Math.max(0,k))%variants.length);if(k%2)order.reverse();
  for(const index of order){const v=variants[index],t=performance.now();let sum=0;
   for(let r=0;r<reps;r++)for(let i=0;i<n;i++)sum^=lane.run(v,i);
   sink^=sum;if(k>=0)raw[v.name].push(performance.now()-t);
  }
 }
 const ms=Object.fromEntries(variants.map(v=>[v.name,median(raw[v.name])]));
 const paired=Object.fromEntries(variants.map(v=>[v.name,raw[v.name].map((t,i)=>raw[variants[0].name][i]/t)]));
 results[name]={count:n,reps,raw,paired,medianMs:ms,speedup:Object.fromEntries(variants.map(v=>[v.name,ms[variants[0].name]/ms[v.name]])),digests};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,positions:fens.length,corpus:digest,results,sink},null,2));

}
