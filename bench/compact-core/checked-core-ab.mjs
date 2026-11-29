import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded,packMove} from '../../dist/reference/legacy.js';
import {variants} from './direct-variants.mjs';
import {realCorpus} from './real-corpus.mjs';
await ensureMagicTablesLoaded();await ensureZobristLoaded();
const fens=[
  undefined,
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '4k3/P7/8/3pP3/8/8/8/4K3 w - d6 17 42',
  '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1',
  'k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
  'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1',
  '4k3/8/8/8/1b6/8/4r3/4K3 w - - 0 1',
  '4k3/8/8/8/8/8/7p/4K3 b - - 0 1',
];
function snapshot(b){const p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
for(const fen of fens){
  const b=new Board(fen);
  const expected=Array.from({length:65536},(_,w)=>b._isLegalReplayWord(w));
  for(const {name,api} of variants){
    const s=api.encodeStandard(b);assert(s);
    for(let w=0;w<65536;w++)for(const fast of [false,true])assert.equal(api.legalStandard(s,w,fast),expected[w],name+' '+b.toFen()+' '+w.toString(16));
  }
}
const real=await realCorpus(), games=real.games;
let seed=0x89167345,seeded=[];
for(let g=0;g<64;g++){
  const b=new Board(),words=[];
  for(let i=0;i<100;i++){const ms=b.legalMoves();if(!ms.length)break;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=ms[seed%ms.length];words.push(w);b.makeMove(w);}
  seeded.push(Uint16Array.from(words));
}
let stateChecks=0;
for(const words of [...games,...seeded]){
  const b=new Board(),states=variants.map(({api})=>({api,w:api.encodeStandard(b)}));
  for(const word of words){
    for(const {api,w} of states){assert(api.legalStandard(w,word));assert(api.legalStandard(w,word,true));assert(api.playStandard(w,word,true));}
    b.makeMove(word);
    const expected=snapshot(b);
    for(const {api,w} of states)assert.deepEqual(snapshot(api.decodeStandard(w)),expected);
    stateChecks++;
  }
  for(const {api} of variants)for(const fast of [true,false])assert.deepEqual(snapshot(api.replayChecked(words,undefined,fast)),snapshot(b));
}
for(const {api} of variants){
  assert.throws(()=>api.replayChecked(Uint16Array.of(packMove(12,28),packMove(52,36,5))),/ply 2/);
  assert.deepEqual(snapshot(api.replayChecked(Uint16Array.of(0xffff,0xffff))),snapshot(Board.fromMoves2Checked(Uint16Array.of(0xffff,0xffff))));
}
const configs=[{name:'control',fn:w=>Board.fromMoves2Checked(w)}];
for(const {name,api} of variants)for(const fast of [false,true])configs.push({name:name+(fast?'-fast':''),fn:w=>api.replayChecked(w,undefined,fast)});
let sink=0;const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
function bench(games){
  const plies=games.reduce((n,g)=>n+g.length,0);
  function run(i){const t=performance.now();for(let r=0;r<4;r++)for(const w of games)sink^=configs[i].fn(w).zobristLo;return (performance.now()-t)*1e6/(4*plies);}
  const raw=configs.map(()=>[]);for(let i=0;i<configs.length;i++)run(i);
  for(let j=0;j<configs.length*2;j++){const o=configs.map((_,i)=>(i+(j>>>1))%configs.length);if(j&1)o.reverse();for(const i of o)raw[i].push(run(i));}
  return Object.fromEntries(configs.map(({name},i)=>[name,{speedup:med(raw[0])/med(raw[i]),raw:raw[i]}]));
}
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,words:fens.length*65536,stateChecks,real:bench(games),seeded:bench(seeded),sink},null,2));
