// Independent root builds; identical input/output and owned public state.
// Accept baseline and optional intermediate paths, always compare current.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import * as current from '../../dist/reference/legacy.js';
import {realCorpus} from './real-corpus.mjs';
const paths=process.argv.slice(2),apis=[...await Promise.all(paths.map(p=>import(pathToFileURL(resolve(p)).href))),current];
const names=[...paths.map((_,i)=>'baseline'+i),'candidate'];
await Promise.all(apis.flatMap(a=>[a.ensureMagicTablesLoaded(),a.ensureZobristLoaded()]));
const {games,digest}=await realCorpus();
const fens=[],moveWords=[];
for(const words of games){const b=new current.Board();for(let i=0;i<words.length;i++){
 if(i%7===0&&fens.length<1600){fens.push(b.toFen());moveWords.push(words[i]);}b.makeMove(words[i]);
}}
const boards=apis.map(a=>fens.map(f=>new a.Board(f))),legal=boards[0].map(b=>[...b.legalMoves()]);
let sanChecks=0,attackChecks=0;
for(let i=0;i<fens.length;i++){
 const base=boards[0][i];
 for(let j=1;j<apis.length;j++){
  const b=boards[j][i];assert.deepEqual([...b.legalMoves()],legal[i]);assert.equal(b.toFen(),base.toFen());
  for(const w of legal[i]){assert.equal(b.toSan(w),base.toSan(w),fens[i]+' '+w);sanChecks++;}
  if(i%7===0)for(let s=0;s<64;s++)for(const c of [0,1]){
    assert.equal(apis[j].isAttacked(b,s,c),apis[0].isAttacked(base,s,c));attackChecks++;
  }
 }
}
let sink=0;
const lanes={
  'trusted-single':j=>{let n=0;for(let i=0;i<fens.length;i++)n^=apis[j].Board.fromMoves2(Uint16Array.of(moveWords[i]),fens[i]).zobristLo;return n;},
  'legal-list':j=>{let n=0;for(const b of boards[j])n+=b.legalMoves().length;return n;},
  'caller-buffer':j=>{let n=0,out=new Uint16Array(256);for(const b of boards[j])n+=b.legalMoves(out).length;return n;},
  'count':j=>{let n=0;for(const b of boards[j])n+=apis[j].countLegalMoves(b);return n;},
  'make-undo':j=>{let n=0;for(let i=0;i<fens.length;i++){const b=boards[j][i],u=b.makeMove(moveWords[i]);n^=b.zobristLo;b.unmakeMove(u);}return n;},
  'clone-apply':j=>{let n=0;for(let i=0;i<fens.length;i++){const b=boards[j][i].clone();b.makeMove(moveWords[i]);n^=b.zobristLo;}return n;},
  'san-single':j=>{let n=0;for(let i=0;i<fens.length;i++)n+=boards[j][i].toSan(moveWords[i]).length;return n;},
  'san-list':j=>{let n=0;for(let i=0;i<fens.length;i++)for(const w of legal[i])n+=boards[j][i].toSan(w).length;return n;},
  'fen-roundtrip':j=>{let n=0;for(const f of fens)n+=new apis[j].Board(f).toFen().length;return n;},
  'uci-parse':j=>{let n=0;for(let i=0;i<fens.length;i++){const u=boards[0][i].toUci(moveWords[i]);const r=apis[j].parseUci(u);assert(r.ok);n+=r.value.from+r.value.to;}return n;},
  'trusted-full':j=>{let n=0;for(const w of games)n^=apis[j].Board.fromMoves2(w).zobristLo;return n;},
  'checked-full':j=>{let n=0;for(const w of games)n^=apis[j].Board.fromMoves2Checked(w).zobristLo;return n;},
  'perft-mixed':j=>{let n=0;for(let i=0;i<fens.length;i+=64)n+=boards[j][i].perft(3);return n;},
};
const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)],results={};
for(const [name,work] of Object.entries(lanes)){
 const expected=work(0);for(let i=1;i<apis.length;i++)assert.equal(work(i),expected,name);
 // fixed, identical repetitions per variant, enough to amortize clock
 // granularity. Include setup where specified.
 const reps=name==='san-list'||name==='perft-mixed'?2:name==='legal-list'||name==='caller-buffer'||name==='count'||name==='uci-parse'?40:12;
 const samples=apis.map(()=>[]);
 function run(i){const t=performance.now();let n=0;for(let k=0;k<reps;k++)n^=work(i);sink^=n;return performance.now()-t;}
 for(let i=0;i<apis.length;i++)run(i);
 for(let round=0;round<apis.length*2;round++){
   const order=apis.map((_,i)=>(i+(round>>>1))%apis.length);if(round&1)order.reverse();for(const i of order)samples[i].push(run(i));
 }
 results[name]=Object.fromEntries(names.map((n,i)=>[n,{speedup:med(samples[0])/med(samples[i]),ms:med(samples[i]),raw:samples[i]}]));
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,positions:fens.length,sanChecks,attackChecks,digest,baselinePaths:paths,results,sink},null,2));
