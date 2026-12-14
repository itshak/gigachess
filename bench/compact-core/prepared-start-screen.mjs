// D11-inspired exact-start amortization; include and exclude preparation separately.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import {Board96,ensureZobristLoaded,ensureMagicTablesLoaded,INITIAL_FEN} from "../../dist/index.js";
import {realCorpus} from "./real-corpus.mjs";
await Promise.all([ensureZobristLoaded(),ensureMagicTablesLoaded()]);
const {games,digest}=await realCorpus(),blocks=Number(process.env.REPLAY_BLOCKS??30);
const corpora={initial:games.map(g=>[INITIAL_FEN,g]),twoPly:games.filter(g=>g.length>=2).map(g=>{const b=Board96.fromMoves2Checked(g.subarray(0,2));return [b.toFen(),g.subarray(2)];})};
const results={},median=a=>[...a].sort((a,b)=>a-b)[a.length>>1];let sink=0;
for(const [name,records] of Object.entries(corpora)){
 const prepare=()=>new Map([...new Set(records.map(([f])=>f))].map(f=>[f,Board96.prepareReplayStart(f)]));
 const warm=prepare();
 const lanes={
 individual:()=>records.map(([f,g])=>Board96.admitReplay(g,f)),
 preparedCold:()=>{const starts=prepare();return records.map(([f,g])=>starts.get(f).admit(g));},
 preparedWarm:()=>records.map(([f,g])=>warm.get(f).admit(g)),
 };
 const expected=createHash("sha256");for(const [f,g] of records)expected.update(Board96.fromMoves2Checked(g,f).toBinary());
 const expectedDigest=expected.digest("hex");
 for(const [lane,fn] of Object.entries(lanes)){const h=createHash("sha256");for(const r of fn())h.update(r.endPosition().toBinary());assert.equal(h.digest("hex"),expectedDigest,lane);}
 for(const end of [false,true]){
  const names=Object.keys(lanes),raw=Object.fromEntries(names.map(n=>[n,[]]));
  for(let k=-3;k<blocks;k++){
   const order=names.map((_,i)=>names[(i+Math.max(0,k))%names.length]);if(k%2)order.reverse();
   for(const n of order){
    let sum=0;const t=performance.now();for(let r=0;r<5;r++)for(const record of lanes[n]())sum^=end?record.endPosition().zobristLo:record.length;
    sink^=sum;if(k>=0)raw[n].push(performance.now()-t);
   }
  }
  const ms=Object.fromEntries(names.map(n=>[n,median(raw[n])]));
  results[name+(end?"/admitAndEnd":"/admit")]={games:records.length,starts:warm.size,digest:expectedDigest,raw,medianMs:ms,speedup:Object.fromEntries(names.map(n=>[n,ms.individual/ms[n]]))};
 }
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,corpus:digest,results,sink},null,2));
