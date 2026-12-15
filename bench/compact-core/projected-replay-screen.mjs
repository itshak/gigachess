// Equivalent logical output, full and early stop; preparation excluded and
// admission-inclusive lanes explicitly separate.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import {Board96,ensureZobristLoaded,ensureMagicTablesLoaded} from "../../dist/index.js";
import {realCorpus} from "./real-corpus.mjs";
await Promise.all([ensureZobristLoaded(),ensureMagicTablesLoaded()]);
const {games,digest}=await realCorpus(),start=Board96.prepareReplayStart();
const records=games.map(g=>start.admit(g)),out=new Uint32Array(20);
const masks=out.subarray(0,16);
function logicalProject(b){
 b.readBitboardsInto(masks);
 out[16]=b.kingSquare(0)|(b.kingSquare(1)<<8)|((b.castleRookSquare(0)??0)<<16)|((b.castleRookSquare(1)??0)<<24);
 out[17]=((b.castleRookSquare(2)??0)|((b.castleRookSquare(3)??0)<<8)|(b.turn<<16)|(b.castlingRights<<24))>>>0;
 out[18]=((b.epSquare??255)|(b.halfmove<<16))>>>0;
 out[19]=b.fullmove|(+b.isChess960<<16);
}
const blocks=Number(process.env.REPLAY_BLOCKS??30),reps=Number(process.env.REPLAY_REPS??3),warmups=Number(process.env.REPLAY_WARMUPS??3),median=a=>[...a].sort((a,b)=>a-b)[a.length>>1],results={};let sink=0;
for(const cold of [false,true])for(const early of [false,true])for(const kind of ["events","positions"]){
 const lane=[kind,early?"early8":"complete",cold?"admit":"certified"].join("/");
 if(process.env.PROJECTED_LANES&&!process.env.PROJECTED_LANES.split(",").includes(lane))continue;
 const limit=early?8:Infinity;
 const run=(arm,i,emit)=>{
  const r=cold?start.admit(games[i]):records[i];
  if(kind==="events"){
   const visit=(e,ply)=>{emit(e,ply);return ply<limit;};
   return arm==="full"?r.scan((_,e,ply)=>visit(e,ply)):r.scan({kind:"events",observer:visit});
  }
  const visit=(ply,w)=>{emit(out,ply,w);return ply<limit;};
  return arm==="full"?r.scan((b,e,ply)=>{logicalProject(b);return visit(ply,e?.encoded);}):r.scan({kind:"positions",out,observer:visit});
 };
 const arms=["full","projected"],digests={},raw={full:[],projected:[]};
 for(const arm of arms){
  const h=createHash("sha256");
  for(let i=0;i<games.length;i++){const r=run(arm,i,(x,ply,w)=>h.update(JSON.stringify([kind==="positions"?Array.from(x):x,ply,w])));h.update(r.board.toBinary());h.update(String(r.visitedPlies));}
  digests[arm]=h.digest("hex");
 }
 assert.equal(digests.full,digests.projected);
 for(let k=-warmups;k<blocks;k++)for(const arm of (k%2?arms:[...arms].reverse())){
  let s=0;const t=performance.now();
  for(let j=0;j<reps;j++)for(let i=0;i<games.length;i++){
   const r=run(arm,i,(x,ply,w)=>{if(kind==="events")s^=(x?.encoded??0)^ply;else s^=x[0]^x[8]^x[17]^x[19]^ply^(w??0);});s^=r.board.zobristLo;
  }
  sink^=s;if(k>=0)raw[arm].push(performance.now()-t);
 }
 results[lane]={
  raw,medianMs:{full:median(raw.full),projected:median(raw.projected)},speedup:median(raw.full)/median(raw.projected),digests};
}
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,corpus:digest,games:games.length,plies:games.reduce((n,g)=>n+g.length,0),blocks,reps,results,sink},null,2));
