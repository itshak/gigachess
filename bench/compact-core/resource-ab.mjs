import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const here=fileURLToPath(import.meta.url);
if(process.argv[2]==='child'){
 const path=process.argv[3],mode=process.argv[4],t=performance.now();
 const api=await import(path==='ultrachess'||path==='ultrachess/inline'?path:pathToFileURL(resolve(path)).href);
 const importMs=performance.now()-t;
 if(path.startsWith('ultrachess')){
   const b=path.endsWith('/inline')?api.Chess.createSync():await api.Chess.create();
   assert.equal(b.moves({raw:true}).length,20);const firstMs=performance.now()-t;b.dispose();
   console.log(JSON.stringify({importMs,firstMs}));process.exit(0);
 }
 const native=typeof api.Board.fromMoves2Trusted==="function",b=native?api.Board.fromFen():new api.Board();assert.equal(b.legalMoves().length,20);
 const firstMs=performance.now()-t;
 await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);
 const readyMs=performance.now()-t;
 if(mode==='cold'){console.log(JSON.stringify({importMs,firstMs,readyMs}));process.exit(0);}
 let seed=0x391b87,words=[];
 for(let i=0;i<80;i++){const m=b.legalMoves();if(!m.length)break;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=m[seed%m.length];words.push(w);if(native)b.playTrusted(w);else b.makeMove(w);}
 const packed=Uint16Array.from(words),count=8192;
 for(let i=0;i<16;i++)(native?api.Board.fromMoves2Trusted(packed):api.Board.fromMoves2(packed));
 global.gc();global.gc();const before=process.memoryUsage(),start=performance.now();
 const boards=Array.from({length:count},()=>(native?api.Board.fromMoves2Trusted(packed):api.Board.fromMoves2(packed)));
 const elapsed=performance.now()-start,tg=performance.now();global.gc();global.gc();const gcMs=performance.now()-tg;
 const after=process.memoryUsage();
 assert.equal(boards.at(-1).zobristHex(),b.zobristHex());
 console.log(JSON.stringify({importMs,firstMs,readyMs,count,plies:words.length,elapsed,gcMs,heapPer:(after.heapUsed-before.heapUsed)/count,arrayBuffersPer:(after.arrayBuffers-before.arrayBuffers)/count,externalPer:(after.external-before.external)/count}));process.exit(0);
}
const baseline=resolve(process.argv[2]),candidate=resolve('dist/fast/index.js');
const paths={baseline,candidate,ultra:'ultrachess',ultraInline:'ultrachess/inline'},results={};
for(const mode of ['cold','retained']){
 const keys=mode==='cold'?Object.keys(paths):['baseline','candidate'];
 const all=Object.fromEntries(keys.map(k=>[k,[]]));
 const rounds=mode==='cold'?8:4;
 for(let i=0;i<rounds;i++)for(const k of (i%2?[...keys].reverse():keys)){
   const p=spawnSync(process.execPath,['--expose-gc',here,'child',paths[k],mode],{encoding:'utf8'});
   assert.equal(p.status,0,p.stderr);all[k].push(JSON.parse(p.stdout.trim()));
 }
 results[mode]=all;
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,results},null,2));
