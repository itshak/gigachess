// Same-scope final position and full hash/checker observer screens.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import * as g from "../../dist/index.js";
import {realCorpus} from "./real-corpus.mjs";
await Promise.all([g.ensureMagicTablesLoaded(),g.ensureZobristLoaded()]);
const {games,digest}=await realCorpus(),records=games.map(w=>g.Board96.admitReplay(w));
const endpoint={
 checked:i=>g.Board96.fromMoves2Checked(games[i]),
 trusted:i=>g.Board96.fromMoves2Trusted(games[i]),
 admitted:i=>records[i].endPosition(),
 admitAndEnd:i=>g.Board96.admitReplay(games[i]).endPosition()
};
const keyLanes={
 manual:(i,observe)=>{const b=g.Board96.fromFen();let ply=0;const emit=w=>{const c=b.checkersMask();observe(ply,w,b.zobristLo,b.zobristHi,c.lo,c.hi);};emit(undefined);for(const w of games[i]){b.playTrusted(w);ply++;emit(w);}return b;},
 admitted:(i,observe)=>records[i].scanKeys(observe).board
};
const hash=createHash("sha256"),kh=createHash("sha256");
for(let i=0;i<games.length;i++){
 const expected=endpoint.checked(i).toBinary();
 for(const f of Object.values(endpoint))assert.deepEqual(f(i).toBinary(),expected);
 hash.update(expected);
 const expectedKeys=[];keyLanes.manual(i,(...v)=>expectedKeys.push(v));
 let j=0;const b=keyLanes.admitted(i,(...v)=>assert.deepEqual(v,expectedKeys[j++]));
 assert.equal(j,expectedKeys.length);assert.deepEqual(b.toBinary(),expected);
 kh.update(JSON.stringify(expectedKeys));
}
const blocks=Number(process.env.REPLAY_BLOCKS??30),median=a=>[...a].sort((a,b)=>a-b)[a.length>>1];
let sink=0;
function screen(lanes,reps){
 const names=Object.keys(lanes),raw=Object.fromEntries(names.map(n=>[n,[]]));
 for(let block=-3;block<blocks;block++){
  const order=names.map((_,i)=>names[(i+Math.max(0,block))%names.length]);if(block%2)order.reverse();
  for(const name of order){
   let sum=0;const start=performance.now();
   for(let r=0;r<reps;r++)for(let i=0;i<games.length;i++){
    const b=lanes[name](i,(ply,w,l,h,cl,ch)=>{sum^=ply^(w??0)^l^h^cl^ch;});sum^=b.zobristLo;
   }
   if(block>=0)raw[name].push(performance.now()-start);sink^=sum;
  }
 }
 const ms=Object.fromEntries(names.map(n=>[n,median(raw[n])]));
 return {raw,medianMs:ms,speedup:Object.fromEntries(names.map(n=>[n,ms[names[0]]/ms[n]]))};
}
const end=screen(endpoint,5),keys=screen(keyLanes,3);
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,corpus:digest,games:games.length,plies:games.reduce((n,g)=>n+g.length,0),endpointDigest:hash.digest("hex"),keysDigest:kh.digest("hex"),end,keys,sink},null,2));
