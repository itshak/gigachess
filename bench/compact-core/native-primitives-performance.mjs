// Native primitive qualification: real sampled positions plus shared adversarial fixtures.
// No published 0.7.1 comparison is claimed for APIs it did not expose.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import * as g from '../../dist/index.js';
import {realCorpus} from './real-corpus.mjs';
await Promise.all([g.ensureMagicTablesLoaded(),g.ensureZobristLoaded()]);
const {games,digest}=await realCorpus(256),positions=[],moves=[],captures=[],pairs=[];
for(const game of games){
 const b=g.Board.fromFen(),start=b.clone();
 for(let i=0;i<game.length;i++){
  if(i%11===0){const p=b.clone(),w=game[i],target=(w>>>6)&63;
   positions.push({p,t:target,c:p.turn,occ:p.occupiedMask()});moves.push({p,w});
   for(const x of p.legalMoves()){const t=(x>>>6)&63,role=p.roleAt(x&63);if(p.colorAt(t)===1-p.turn||(role===0&&t===p.epSquare))captures.push({p,w:x,t});}
   pairs.push({p,start});
  }
  b.playTrusted(game[i]);
 }
}
for(const row of readFileSync(new URL('../../tests/data/native-geometry-see-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'))){
 const [fen,word]=row.split('\t'),p=g.Board.fromFen(fen),w=+word;captures.push({p,w,t:(w>>>6)&63});
}
const seeCases=captures.flatMap(x=>['legal','geometric'].map(mode=>({...x,mode,n:100})));
const reachCases=pairs.map(({p,start})=>({p,start,sig:g.ReachSignature.fromBoard(p)}));
const mask=x=>(x.lo^x.hi)|0, bool=x=>x===undefined?-1:+x;
const exact=(x)=>g.evaluateSee(x.p,x.w,undefined,x.mode);
const sq=(x)=>g.evaluateSquareSee(x.p,x.t,undefined,x.mode);
const pred=(x,n)=>n===undefined?-1:+(n>=x.n);
const lanes=[
 ['checkedFacts',moves,x=>g.moveEvent(x.p,x.w)?.encoded??-1],
 ['trustedFacts',moves,x=>g.moveEventTrusted(x.p,x.w)?.encoded??-1],
 ['geometry',positions,x=>mask(g.geometricAttackers(x.p,x.t,x.c))],
 ['hypotheticalOccupancy',positions,x=>mask(g.attackersWithOccupancy(x.p,x.t,x.c,{lo:x.occ.lo&0xf7ffffff,hi:x.occ.hi&0xffffffef}))],
 ['pins',positions,x=>{const p=g.absolutePins(x.p,x.c);return mask(p.orthogonal)^mask(p.diagonal);}],
 ['defenders',positions,x=>mask(g.defenders(x.p,x.t))],
 ['legalCaptureOrigins',positions,x=>mask(g.legalCaptureOrigins(x.p,x.t))],
 ['xray',positions,x=>mask(g.xrayAttackers(x.p,x.t,x.c,{lo:0x10000,hi:0x10000}))],
 ['legalEP',positions,x=>+x.p.hasLegalEp()],
 ['reachPrepared',reachCases,x=>+x.sig.unreachableFrom(x.start)],
 ['reachBuildAndCheck',reachCases,x=>+g.ReachSignature.fromBoard(x.p).unreachableFrom(x.start)],
 ['moveExactPredicate',seeCases,x=>pred(x,exact(x))],
 ['moveThreshold',seeCases,x=>bool(g.evaluateSeeAtLeast(x.p,x.w,x.n,undefined,x.mode))],
 ['squareExactPredicate',seeCases,x=>pred(x,sq(x))],
 ['squareThreshold',seeCases,x=>bool(g.evaluateSquareSeeAtLeast(x.p,x.t,x.n,undefined,x.mode))]
];
for(const x of moves)assert.deepEqual(g.moveEvent(x.p,x.w),g.moveEventTrusted(x.p,x.w));
for(const x of reachCases)assert.equal(x.sig.unreachableFrom(x.start),false);
for(const x of seeCases){assert.equal(pred(x,exact(x)),bool(g.evaluateSeeAtLeast(x.p,x.w,x.n,undefined,x.mode)));assert.equal(pred(x,sq(x)),bool(g.evaluateSquareSeeAtLeast(x.p,x.t,x.n,undefined,x.mode)));}
const blocks=12,results={},med=a=>[...a].sort((a,b)=>a-b)[a.length>>1];
for(const [n,data,fn] of lanes){
 const h=createHash('sha256');for(const x of data)h.update(String(fn(x))+'\n');
 results[n]={count:data.length,digest:h.digest('hex'),wall:[],cpu:[]};
}
const reps=Number(process.env.NATIVE_PRIMITIVE_REPS??5);
let sink=0;
for(let k=-4;k<blocks;k++){
 const order=lanes.map((_,i)=>(i+Math.max(0,k))%lanes.length);if(k%2)order.reverse();
 for(const i of order){const [n,data,fn]=lanes[i],cpu=process.cpuUsage(),t=performance.now();let s=0;
 for(let r=0;r<reps;r++)for(const x of data)s=(Math.imul(s,31)+fn(x))|0;
 const ms=performance.now()-t,c=process.cpuUsage(cpu);sink^=s;if(k>=0){results[n].wall.push(ms);results[n].cpu.push((c.user+c.system)/1000);}
 }
}
for(const r of Object.values(results)){r.medianMs=med(r.wall);r.opsPerSecond=r.count*reps/r.medianMs*1000;}
for(const [a,b] of [['moveExactPredicate','moveThreshold'],['squareExactPredicate','squareThreshold'],['reachBuildAndCheck','reachPrepared']])assert.equal(results[a].digest,results[b].digest);
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,corpus:digest,positions:positions.length,captures:captures.length,blocks,reps,method:'one-process counterbalanced absolute throughput and equivalent-output predicates; not strict cross-platform nonregression',results,sink},null,2));

