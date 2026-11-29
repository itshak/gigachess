import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../../dist/reference/legacy.js';
import {variants} from './direct-variants.mjs';
import {realCorpus} from './real-corpus.mjs';
await ensureMagicTablesLoaded();await ensureZobristLoaded();
function snap(b){const p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
const fixtures=readFileSync(new URL('../../tests/data/replay-state-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'));
let fixed=0;
for(const row of fixtures){
  const [kind,fen,,hex]=row.split('\t'),chess960=kind==='960';
  const words=Uint16Array.of(parseInt(hex,16)),b=Board.fromMoves2(words,fen,chess960);
  for(const {api} of variants)for(const guard of [false,true])assert.deepEqual(snap(api.replayStandard(words,fen,guard,chess960)),snap(b),row);
  fixed++;
}
let seed=0x8d163e42;
const games=[];let plies=0;
for(let g=0;g<96;g++){
  const b=new Board(),words=[];
  const states=variants.flatMap(({api,bytes})=>[false,true].map(guard=>{const w=api.encodeStandard(b);assert(w);assert.equal(w.byteLength,bytes);return {api,w,guard};}));
  for(let i=0;i<120;i++){
    const legal=b.legalMoves();if(!legal.length)break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const word=legal[seed%legal.length];
    words.push(word);b.makeMove(word);const expected=snap(b);
    for(const {api,w,guard} of states){assert(api.playStandard(w,word,guard));assert.deepEqual(snap(api.decodeStandard(w)),expected);}
    plies++;
  }
  games.push(Uint16Array.from(words));
}
const real=await realCorpus();
let realPlies=0;
for(const words of real.games){
  const b=new Board();
  const states=variants.map(({api})=>({api,w:api.encodeStandard(b)}));
  for(const word of words){
    b.makeMove(word);const expected=snap(b);
    for(const {api,w} of states){assert(api.playStandard(w,word,true));assert.deepEqual(snap(api.decodeStandard(w)),expected);}
    realPlies++;
  }
}
const cases=[
  [undefined,Uint16Array.of(0xffff,0xffff)],
  ['4k3/8/8/8/8/8/4P3/4K3 w - - 100000 4294967297',Uint16Array.of(0xffff)],
  ['4k3/8/8/8/8/8/4P3/4K3 w - - 65534 65534',Uint16Array.of(0xffff,0xffff,0xffff)],
  ['4k3/8/8/8/8/8/4P3/4K3 w - - 4294967294 4294967294',Uint16Array.of(0xffff,0xffff)],
];
for(const [fen,words] of cases)for(const {api} of variants)assert.deepEqual(snap(api.replayStandard(words,fen,true)),snap(Board.fromMoves2(words,fen)));
const promoted=new Board();promoted.promoted.lo=1;
assert(variants[0].api.encodeStandard(promoted));
for(const {api} of variants.slice(1))assert.equal(api.encodeStandard(promoted),null);
const configs=[{name:'control',fn:w=>Board.fromMoves2(w)}];
for(const {name,api} of variants)for(const guard of [false,true])configs.push({name:name+(guard?'-guard':''),fn:w=>api.replayStandard(w,undefined,guard)});
let sink=0;
const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
function measureCorpus(games,plies){
  function run(i){const start=performance.now();for(let r=0;r<6;r++)for(const w of games)sink^=configs[i].fn(w).zobristLo;return (performance.now()-start)*1e6/(plies*6);}
  for(let i=0;i<configs.length;i++)run(i);
  const raw=configs.map(()=>[]);for(let round=0;round<configs.length*2;round++){const order=configs.map((_,i)=>(i+(round>>>1))%configs.length);if(round&1)order.reverse();for(const i of order)raw[i].push(run(i));}
  return Object.fromEntries(configs.map(({name},i)=>[name,{speedup:med(raw[0])/med(raw[i]),raw:raw[i]}]));
}
const results=measureCorpus(games,plies),realResults=measureCorpus(real.games,realPlies);
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,plies,fixed,edgeCases:cases.length,realGames:real.seen,realPlies,realDigest:real.digest,sink,results,realResults},null,2));
