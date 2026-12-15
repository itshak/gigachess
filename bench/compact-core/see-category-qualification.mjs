import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import * as g from '../../dist/index.js';
import {realCorpus} from './real-corpus.mjs';
const {games,digest}=await realCorpus(256);
const groups={ordinary:[],ep:[],promotion:[],branching:[],terminal:[]};
const material=[g.DEFAULT_MATERIAL_VALUES,{pawn:0,knight:600,bishop:50,rook:100,queen:300},{pawn:65535,knight:0,bishop:65535,rook:1,queen:65535}];
function push(group,b,w){const t=(w>>>6)&63;groups[group].push({b,w,t});}
for(const words of games){const b=g.Board.fromFen();for(let i=0;i<words.length;i++){
 if(i%13===0){const p=b.clone();for(const w of p.legalMoves()){
  const t=(w>>>6)&63,e=g.moveEventTrusted(p,w);if(!e?.action?.captured)continue;
  push(e.action.captured.square!==t?'ep':w>>>12?'promotion':'ordinary',p,w);
  const child=p.clone();child.playTrusted(w);
  if(!child.attackersTo(t,child.turn).lo&&!child.attackersTo(t,child.turn).hi)push('terminal',p,w);
 }}
 b.playTrusted(words[i]);
}}
for(const l of readFileSync(new URL('../../tests/data/native-geometry-see-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'))){
 const [fen,w]=l.split('\t'),b=g.Board.fromFen(fen),word=+w,t=(word>>>6)&63;
 const ev=g.moveEventTrusted(b,word);if(!ev?.action?.captured)continue;
 push(ev.action.captured.square!==t?'ep':word>>>12?'promotion':'ordinary',b,word);
}
for(const fen of [
 "4k3/8/3q4/2p1p3/3R4/2N1B3/8/4K3 w - - 0 1",
 "4k3/8/8/8/3r4/2P1P3/3Q4/4K3 b - - 0 1",
 "2r4k/1P1P4/2n5/8/8/8/8/4K3 w - - 0 1",
 "7k/3q4/2p1p3/2nPn3/2rbr3/2NBN3/3Q4/K7 w - - 0 1"
]){
 const b=g.Board.fromFen(fen);
 for(const w of b.legalMoves())if(g.moveEventTrusted(b,w)?.action?.captured)push('branching',b,w);
}
const asNumber=x=>x===undefined?-1:+x;
const score=(x,square)=>square?g.evaluateSquareSee(x.b,x.t,x.v,x.mode):g.evaluateSee(x.b,x.w,x.v,x.mode);
const pred=(x,square)=>{const v=score(x,square);return v===undefined?-1:+(v>=x.n);};
const threshold=(x,square)=>asNumber(square?g.evaluateSquareSeeAtLeast(x.b,x.t,x.n,x.v,x.mode):g.evaluateSeeAtLeast(x.b,x.w,x.n,x.v,x.mode));
const median=a=>{const s=[...a].sort((a,b)=>a-b);return (s[(s.length-1)>>1]+s[s.length>>1])/2;};
let seed=0x98fb7612;const rand=n=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)%n;};
function interval(a){const v=[];for(let i=0;i<3000;i++)v.push(median(a.map(()=>a[rand(a.length)])));v.sort((a,b)=>a-b);return [v[75],v[2924]];}
const results={};const blocks=32;
for(const mode of ['cold-ray','warm-magic']){
 if(mode==='warm-magic')await g.ensureMagicTablesLoaded();
 for(const [name,data] of Object.entries(groups)){
  assert(data.length>0,name);
  for(const square of [false,true]){
   const cases=[];
   for(const x of data)for(const exchange of ['legal','geometric'])for(const v of name==='ordinary'||name==='terminal'?[material[0]]:material){
    const y={...x,mode:exchange,v};
    const n=score(y,square);
    for(const t of n===undefined?[0]:[n-1,n,n+1])cases.push({...y,n:t});
   }
   const h=createHash('sha256');
   for(const x of cases){const expected=pred(x,square);assert.equal(threshold(x,square),expected);h.update(String(expected)+'\n');}
   const reps=Math.max(1,Math.ceil(3000/cases.length)),raw={exact:[],threshold:[]},cpu={exact:[],threshold:[]};
   let sink=0;
   for(let i=-4;i<blocks;i++){
    const order=i%2?[0,1]:[1,0],sinks=[];
    for(const k of order){const label=k?'threshold':'exact',fn=k?threshold:pred,c=process.cpuUsage(),t=performance.now();let s=0;
     for(let r=0;r<reps;r++)for(const x of cases)s=(Math.imul(s,31)+fn(x,square))|0;
     const ms=performance.now()-t,u=process.cpuUsage(c);sinks.push(s);sink^=s;
     if(i>=0){raw[label].push(ms);cpu[label].push((u.user+u.system)/1000);}
    }
    assert.equal(sinks[0],sinks[1]);
   }
   const ratios=raw.exact.map((x,i)=>x/raw.threshold[i]);
   results[mode+'/'+name+'/'+(square?'square':'move')]={captures:data.length,cases:cases.length,reps,blocks,digest:h.digest('hex'),wallMs:raw,cpuMs:cpu,ratio:median(ratios),ci95:interval(ratios),sink};
  }
 }
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,corpus:digest,method:'paired alternating order, 32 blocks, equivalent predicate outputs, one process; diagnostic no old API comparator',results},null,2));
