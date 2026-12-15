// Isolated cold start package comparison. Parent startup cost excluded;
// no table initialization before the cold measurements.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const args=process.argv.slice(2);
if(args[0]==='--worker'){
 const start=performance.now(),api=await import(pathToFileURL(resolve(args[1],'index.js')).href),importMs=performance.now()-start;
 const t=performance.now(),b=api.Board.fromFen(),startMs=performance.now()-t;
 const fens=['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'];
 const p=performance.now(),arbitrary=fens.map(f=>api.Board.fromFen(f)),arbitraryMs=performance.now()-p;
 const c=performance.now(),cloned=arbitrary.map(x=>x.clone()),cloneMs=performance.now()-c;
 const m=performance.now(),legal=arbitrary.map(x=>[...x.legalMoves()].sort((a,b)=>a-b)),movegenMs=performance.now()-m;
 const z=performance.now();await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);const warmTablesMs=performance.now()-z;
 const digest=JSON.stringify([b.zobristHex(),...cloned.map(x=>x.zobristHex()),legal]);
 let sink=0;const w=performance.now();
 for(let k=0;k<1000;k++)for(const f of fens)sink^=api.Board.fromFen(f).zobristLo;
 const warmFenMs=performance.now()-w;
 console.log(JSON.stringify({importMs,startMs,arbitraryMs,cloneMs,movegenMs,warmTablesMs,warmFenMs,memory:process.memoryUsage(),digest,sink}));
}else{
 const entries=Object.fromEntries(args.map(x=>x.split('=')));assert.deepEqual(Object.keys(entries),['A','A2','B']);
 const raw=Object.fromEntries(Object.keys(entries).map(k=>[k,[]]));const blocks=33;
 for(let i=0;i<blocks;i++){
  const keys=Object.keys(entries);const order=keys.map((_,j)=>keys[(i+j)%3]);if(i%2)order.reverse();
  for(const k of order){
   const p=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'--worker',entries[k]],{encoding:'utf8'});
   assert.equal(p.status,0,p.stderr);raw[k].push(JSON.parse(p.stdout));
  }
 }
 assert.equal(new Set(Object.values(raw).flat().map(x=>x.digest)).size,1);
 assert.equal(new Set(Object.values(raw).flat().map(x=>x.sink)).size,1);
 const median=a=>[...a].sort((a,b)=>a-b)[a.length>>1];
 const p95=a=>[...a].sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1];
 const stats={};
 for(const lane of ['importMs','startMs','arbitraryMs','cloneMs','movegenMs','warmTablesMs','warmFenMs']){
  stats[lane]=Object.fromEntries(Object.entries(raw).map(([k,a])=>[k,{median:median(a.map(x=>x[lane])),p95:p95(a.map(x=>x[lane]))}]));
  stats[lane].BA=median(raw.A.map((x,i)=>x[lane]/raw.B[i][lane]));
  stats[lane].A2A=median(raw.A.map((x,i)=>x[lane]/raw.A2[i][lane]));
 }
 console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,blocks,method:'fresh process per arm, counterbalanced order, diagnostic wall clock; extremely short cold microtimings noisy',stats,raw},null,2));
}
