import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Board,ensureZobristLoaded} from '../../dist/reference/legacy.js';
import {encode,decode} from './layout-snapshot.mjs';
await ensureZobristLoaded();
const initial=new Board(), boards=[initial];
let seed=0x1d8f7a2b;
let b=initial.clone();
for(let i=0;i<512;i++){
  const m=b.legalMoves();
  if(!m.length){b=new Board();continue;}
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  b.makeMove(m[seed%m.length]);boards.push(b.clone());
}
const normalCount=boards.length;
boards.push(Board.fromFen('3k4/8/8/8/8/8/8/R1K4R w KQ - 7 19',{chess960:true}));
boards.push(new Board('4k3/8/8/8/8/8/8/4K3 w - - 100000 4294967297'));
const promoted=new Board();promoted.promoted.lo=1;boards.push(promoted);
const noncanonical=new Board();noncanonical.occupied.hi=0;boards.push(noncanonical);
function snapshot(b){const p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
const configs=['object',...([104,96,88].flatMap(n=>['u','i'].map(k=>n+k)))];
const make=(b,c)=>c==='object'?b.clone():encode(b,parseInt(c),c.endsWith('i')?Int32Array:Uint32Array);
if(process.argv[2]==='memory'){
  const c=process.argv[3],n=32768;
  global.gc?.();const before=process.memoryUsage();
  const retained=Array.from({length:n},(_,i)=>make(boards[i%normalCount],c));
  global.gc?.();const after=process.memoryUsage();
  console.log(JSON.stringify({count:n,sidecars:retained.filter(x=>x.side).length,heapPer:(after.heapUsed-before.heapUsed)/n,externalPer:(after.external-before.external)/n,arrayBufferPer:(after.arrayBuffers-before.arrayBuffers)/n,sink:retained.length}));process.exit(0);
}
const report={ordinary:normalCount,edge:boards.length-normalCount,configs:{}};
for(const c of configs){
  for(const b of boards)assert.deepEqual(c==='object'?snapshot(make(b,c)):decode(make(b,c)),snapshot(b),c);
  const a=[];let sink=0;
  for(let round=0;round<6;round++){
    const start=performance.now();
    for(let i=0;i<40;i++)for(const b of boards){
      const result=make(b,c);sink^=c==='object'?result.zobristLo:result.w[18];
    }
    a.push((performance.now()-start)*1e6/(40*boards.length));
  }
  const child=spawnSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'memory',c],{encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
  report.configs[c]={ns:a,ordinarySidecars:boards.slice(0,normalCount).filter(b=>make(b,c).side).length,edgeSidecars:boards.slice(normalCount).filter(b=>make(b,c).side).length,memory:JSON.parse(child.stdout),sink};
}
console.log(JSON.stringify(report,null,2));
