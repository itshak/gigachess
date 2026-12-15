// Fresh process, local installed modules, no network or process-launch time.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {cpus} from 'node:os';
const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const modes=['giga-core-cold','giga-core-ready','giga-fast-cold','giga-fast-ready','ultra-default','ultra-inline','chessjs','chessops'];
const mode=process.argv[2];
if(modes.includes(mode)){
 const t=performance.now();let imported,ready,count;
 if(mode.startsWith('giga-')){
  const m=await import(mode.includes('-fast-')?'../dist/fast/index.js':'../dist/index.js');imported=performance.now();
  if(mode.endsWith('-ready'))await Promise.all([m.ensureMagicTablesLoaded(),m.ensureZobristLoaded()]);
  ready=performance.now();count=m.Board.fromFen(start).legalMoves().length;
 }else if(mode.startsWith('ultra-')){
  const m=await import(mode==='ultra-inline'?'ultrachess/inline':'ultrachess');imported=performance.now();
  const b=mode==='ultra-inline'?m.Chess.createSync(start):await m.Chess.create(start);ready=performance.now();count=b.legalMoves().length;b.dispose();
 }else if(mode==='chessjs'){
  const m=await import('chess.js');imported=performance.now();ready=imported;count=new m.Chess(start).moves({verbose:true}).length;
 }else{
  const m=await import('chessops/chess');const f=await import('chessops/fen');imported=performance.now();ready=imported;
  const b=m.Chess.fromSetup(f.parseFen(start).unwrap()).unwrap();count=[...b.allDests().values()].reduce((n,s)=>n+s.size(),0);
 }
 assert.equal(count,20);console.log(JSON.stringify({importMs:imported-t,readyMs:ready-t,firstListMs:performance.now()-t,count})); 
}else{
 const n=Number(process.env.STARTUP_BLOCKS??24),samples=Object.fromEntries(modes.map(m=>[m,[]]));
 for(let i=0;i<n;i++){const order=modes.map((_,j)=>modes[(i+j)%modes.length]);if(i%2)order.reverse();for(const m of order){
  const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),m],{encoding:'utf8',timeout:30000});
  if(r.status!==0)throw Error(m+' '+r.stderr);samples[m].push(JSON.parse(r.stdout.trim()));
 }}
 const med=a=>{const x=[...a].sort((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2;};
 const summary=Object.fromEntries(modes.map(m=>[m,Object.fromEntries(['importMs','readyMs','firstListMs'].map(k=>[k,med(samples[m].map(s=>s[k]))]))]));
 const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url)));
 const versions=Object.fromEntries(['chess.js','chessops','ultrachess'].map(k=>[k,lock.packages['node_modules/'+k].version]));
 const result={node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0].model,versions,blocks:n,excludesProcessLaunch:true,scope:'fresh process local import plus first legal list; no network; output representations differ',samples,summary};
 if(mode)writeFileSync(mode,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(summary));
}
