// Real corpus public-API comparison, correctness checked outside timed loops.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../dist/index.js';
import {Chess as Ref} from 'chess.js';
import {Chess as Ultra,init} from 'ultrachess';
import {realCorpus} from './compact-core/real-corpus.mjs';
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded(),init()]);
const {games,digest}=await realCorpus(Number(process.env.WASM_REAL_GAMES??64));
const fens=[],lines=[];let plies=0;
for(const words of games){const b=Board.fromFen(),sans=[];for(let i=0;i<words.length;i++){
 if(i%11===0)fens.push(b.toFen());sans.push(b.toSan(words[i]));b.playTrusted(words[i]);plies++;
}lines.push(sans);}
const norm=f=>new Ref(f).fen();
const gb=fens.map(f=>Board.fromFen(f)),ub=fens.map(f=>Ultra.createSync(f));
const asans=b=>Array.from(b.legalMoves(),w=>b.toSan(w));
const hash=()=>createHash('sha256');
for(let i=0;i<fens.length;i++){
 assert.equal(norm(gb[i].toFen()),norm(ub[i].fen()),'FEN '+i);
 assert.deepEqual(asans(gb[i]).sort(),ub[i].moves().sort(),'SAN '+i);
 assert.equal(gb[i].inCheck(),ub[i].inCheck(),'check '+i);
 if(i%8===0)assert.equal(gb[i].perft(3),Number(ub[i].perft(3)),'perft '+i);
}
function replayG(line){const b=Board.fromFen();for(const s of line){const w=b.parseSan(s);assert.notEqual(w,null);b.playTrusted(w);}return b;}
function replayU(line){const b=Ultra.createSync();try{for(const s of line)b.move(s);return b.fen();}finally{b.dispose();}}
const endpoints=hash();
for(const line of lines){const g=norm(replayG(line).toFen()),u=norm(replayU(line));assert.equal(g,u);endpoints.update(g+'\n');}
let sink=0;
const lanes={
 'native-move-list':{n:fens.length,g:()=>{let n=0;for(const b of gb)n+=b.legalMoves().length;return n;},u:()=>{let n=0;for(const b of ub)n+=b.legalMoves().length;return n;},reps:30},
 'SAN-move-list':{n:fens.length,g:()=>{let n=0;for(const b of gb)for(const s of asans(b))n+=s.length;return n;},u:()=>{let n=0;for(const b of ub)for(const s of b.moves())n+=s.length;return n;},reps:3},
 'FEN-construct-write-dispose':{n:fens.length,g:()=>{let n=0;for(const f of fens)n+=Board.fromFen(f).toFen().split(' ').slice(0,3).join(' ').length;return n;},u:()=>{let n=0;for(const f of fens){const b=Ultra.createSync(f);try{n+=b.fen().split(' ').slice(0,3).join(' ').length;}finally{b.dispose();}}return n;},reps:10},
 'validated-SAN-replay-end-FEN':{n:plies,g:()=>{let n=0;for(const l of lines)n+=replayG(l).toFen().split(' ').slice(0,3).join(' ').length;return n;},u:()=>{let n=0;for(const l of lines)n+=replayU(l).split(' ').slice(0,3).join(' ').length;return n;},reps:2},
 'mixed-perft-d3':{n:Math.ceil(fens.length/8),g:()=>{let n=0;for(let i=0;i<gb.length;i+=8)n+=gb[i].perft(3);return n;},u:()=>{let n=0;for(let i=0;i<ub.length;i+=8)n+=Number(ub[i].perft(3));return n;},reps:1}
};
const blocks=Number(process.env.WASM_REAL_BLOCKS??12),med=a=>{const x=[...a].sort((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2;};
const results={};
for(const [name,l] of Object.entries(lanes)){assert.equal(l.g(),l.u(),name+' timed sink');const raw={g:[],u:[]};
 for(let i=-3;i<blocks;i++)for(const arm of i%2?['g','u']:['u','g']){
  const t=performance.now();let s=0;for(let j=0;j<l.reps;j++)s+=l[arm]();const elapsed=performance.now()-t;sink+=s;if(i>=0)raw[arm].push(elapsed);
 }
 results[name]={count:l.n,reps:l.reps,raw,medianMs:{g:med(raw.g),u:med(raw.u)},throughputGigaOverUltra:med(raw.u.map((v,i)=>v/raw.g[i]))};
}
for(const b of ub)b.dispose();
const result={node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0].model,ultrachess:'1.4.0',games:games.length,plies,positions:fens.length,corpus:digest,endpointDigest:endpoints.digest('hex'),blocks,results,sink,scope:'preconstructed real positions, exact SAN lists; FEN normalized only in correctness phase; replay uses checked SAN public APIs; full endpoint FEN serialized; no startup included'};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
