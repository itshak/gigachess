// Mutable storage feasibility experiments using the real Board transition and
// movegen, not snapshot-only codecs. All metadata and public Undo stay intact.
// Role/color payload is 64B; occupied/promoted remain compatibility objects,
// or are backed by a further 16B in typed80. Caches/clocks are scalar/object.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Board,ensureZobristLoaded,ensureMagicTablesLoaded} from '../../dist/reference/legacy.js';
const fields=['pawn','knight','bishop','rook','queen','king','white','black','occupied','promoted'];
const configs=['object','typed64-i','typed64-u','typed80-u','flat64','arena64-u'];
class View {
  #bank; #offset;
  constructor(bank,offset){this.#bank=bank;this.#offset=offset;}
  get lo(){return this.#bank[this.#offset];}
  set lo(v){this.#bank[this.#offset]=v;}
  get hi(){return this.#bank[this.#offset+1];}
  set hi(v){this.#bank[this.#offset+1]=v;}
}
class ScalarBank {
  w0=0;w1=0;w2=0;w3=0;w4=0;w5=0;w6=0;w7=0;
  w8=0;w9=0;w10=0;w11=0;w12=0;w13=0;w14=0;w15=0;
}
const scalarViews=Array.from({length:8},(_,i)=>{
  const lo='w'+(i*2),hi='w'+(i*2+1);
  return class { #bank; constructor(bank){this.#bank=bank;} get lo(){return this.#bank[lo];}set lo(v){this.#bank[lo]=v;}get hi(){return this.#bank[hi];}set hi(v){this.#bank[hi]=v;} };
});
const SLAB_SLOTS=1024;
class Arena {
  bank=new Uint32Array(SLAB_SLOTS*16);next=0;
  alloc(){if(this.next===SLAB_SLOTS){this.bank=new Uint32Array(SLAB_SLOTS*16);this.next=0;}return [this.bank,16*this.next++];}
}
function makeFactory(config){
  const arena=config==='arena64-u'?new Arena():null;
  return function create(input){
    const b=new Board(input);
    if(config==='object')return b;
    const count=config==='typed80-u'?10:8;
    const [bank,offset]=arena?arena.alloc():[config==='flat64'?new ScalarBank():config==='typed64-i'?new Int32Array(count*2):new Uint32Array(count*2),0];
    for(let i=0;i<count;i++){
      const original=b[fields[i]];
      const view=config==='flat64'?new scalarViews[i](bank):new View(bank,offset+i*2);
      view.lo=original.lo;view.hi=original.hi;
      b[fields[i]]=view;
    }
    return b;
  };
}
await ensureMagicTablesLoaded();await ensureZobristLoaded();
function snap(b){const p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
let seed=0x729b9c0e;
const games=[];
for(let g=0;g<24;g++){
  const b=new Board(), words=[];
  for(let i=0;i<96;i++){const m=b.legalMoves();if(!m.length)break;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=m[seed%m.length];words.push(w);b.makeMove(w);}
  games.push({words:Uint16Array.from(words),final:snap(b)});
}
const plies=games.reduce((n,g)=>n+g.words.length,0);
const sources=[new Board()];
for(const game of games){const b=new Board();for(const w of game.words){b.makeMove(w);if(sources.length<2048&&w%7===0)sources.push(new Board(b));}}
if(process.argv[2]==='memory'){
  const c=process.argv[3],n=32768,create=makeFactory(c);
  global.gc?.();const before=process.memoryUsage();
  const retained=Array.from({length:n},(_,i)=>create(sources[i%sources.length]));
  global.gc?.();const after=process.memoryUsage();
  console.log(JSON.stringify({count:n,heapPer:(after.heapUsed-before.heapUsed)/n,externalPer:(after.external-before.external)/n,arrayBufferPer:(after.arrayBuffers-before.arrayBuffers)/n,sink:retained.length}));process.exit(0);
}
const report={plies,sources:sources.length,configs:{}};
for(const config of configs){
  const create=makeFactory(config);
  let checks=0, rawSignDifferences=0;
  for(const game of games){
    const b=create(),ref=new Board();
    const undo=[],expected=[];
    for(const word of game.words){
      expected.push(ref.makeMove(word));undo.push(b.makeMove(word));
      assert.deepEqual(snap(b),snap(ref));assert.deepEqual([...b.legalMoves()],[...ref.legalMoves()]);
      for(const f of fields)for(const h of ['lo','hi'])if(b[f][h]!==ref[f][h])rawSignDifferences++;
      checks++;
    }
    for(let i=undo.length-1;i>=0;i--){b.unmakeMove(undo[i]);ref.unmakeMove(expected[i]);assert.deepEqual(snap(b),snap(ref));}
  }
  // Existing references remain live across copyFrom/loadFen; other boards
  // and older arena slabs remain independent. Direct field replacement is
  // not a compact view any longer; report shape differences instead of
  // silently declaring full public compatibility.
  const b=create(),c=create(),pawn=b.pawn,white=b.white;
  b.loadFen('4k3/8/8/8/8/8/4P3/4K3 w - - 100000 4294967297');
  assert.equal(pawn,b.pawn);assert.equal(white,b.white);
  assert.deepEqual(snap(b),snap(new Board(b.toFen())));
  b.copyFrom(c);assert.equal(pawn,b.pawn);assert.deepEqual(snap(b),snap(c));
  pawn.lo=7;assert.notEqual(pawn.lo,c.pawn.lo);
  const first=create(),last=Array.from({length:SLAB_SLOTS+1},()=>create()).at(-1);
  last.pawn.lo=0;assert.notEqual(first.pawn.lo,last.pawn.lo);
  const make=()=>{let sink=0;for(const game of games){const b=create();for(const w of game.words)b.makeMove(w);sink^=b.zobristLo;}return sink;};
  const undoCycle=()=>{let sink=0;for(const game of games){const b=create(),u=[];for(const w of game.words)u.push(b.makeMove(w));for(let i=u.length-1;i>=0;i--)b.unmakeMove(u[i]);sink^=b.zobristLo;}return sink;};
  const clone=()=>{let sink=0;for(const b of sources)sink^=create(b).zobristLo;return sink;};
  const generationBoards=sources.map(b=>create(b));
  const generate=()=>{let sink=0;for(const b of generationBoards)sink+=b.legalMoves().length;return sink;};
  const fen=()=>{let sink=0;for(const b of generationBoards)sink+=b.toFen().length;return sink;};
  const lanes={make:[make,plies],undoCycle:[undoCycle,plies],clone:[clone,sources.length],generate:[generate,sources.length],fen:[fen,sources.length]};
  report.configs[config]={checks,rawSignDifferences,enumerableViewKeys:Object.keys(b.pawn),lanes:{}};
  // Repetitions are per configuration; matrix results are exploratory,
  // not the counterbalanced final release gate.
  for(const [name,[fn,n]] of Object.entries(lanes)){
    let sink=0;for(let i=0;i<8;i++)sink^=fn();
    const raw=[];for(let r=0;r<6;r++){const start=performance.now();for(let i=0;i<15;i++)sink^=fn();raw.push((performance.now()-start)*1e6/(15*n));}
    report.configs[config].lanes[name]={raw,sink};
  }
  const child=spawnSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'memory',config],{encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
  report.configs[config].memory=JSON.parse(child.stdout);
}
const med=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
for(const c of configs)for(const [name,lane] of Object.entries(report.configs[c].lanes))lane.speedup=med(report.configs.object.lanes[name].raw)/med(lane.raw);
console.log(JSON.stringify(report,null,2));
