import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../../dist/reference/legacy.js';
import {variants} from './direct-variants.mjs';
import {makeWorkspace} from './reversible-core.mjs';
import {realCorpus} from './real-corpus.mjs';
await ensureMagicTablesLoaded();await ensureZobristLoaded();
const corpus=await realCorpus(),games=corpus.games,modes=['copy-view','copy-loop','delta'];
const plies=games.reduce((n,w)=>n+w.length,0),max=Math.max(...games.map(w=>w.length));
function snap(b){let p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
const fixtures=readFileSync(new URL('../../tests/data/replay-state-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'));
for(const {api} of variants)for(const mode of modes){
  for(const row of fixtures){
    const [kind,fen,,hex]=row.split('\t');if(kind==='960')continue;
    const b=new Board(fen),w=api.encodeStandard(b);assert(w);
    const old=w.slice(),ws=makeWorkspace(api,w,2,mode),word=parseInt(hex,16);
    assert(ws.make(w,word,0));b.makeMove(word);assert.deepEqual(snap(api.decodeStandard(w)),snap(b));
    ws.unmake(w,0);assert.deepEqual(w,old);
  }
  const b=new Board(),w=api.encodeStandard(b),start=w.slice(),ws=makeWorkspace(api,w,max,mode);
  for(const words of games){
    const ref=new Board(),undos=[],states=[];
    for(let i=0;i<words.length;i++){
      states.push(w.slice());undos.push(ref.makeMove(words[i]));assert(ws.make(w,words[i],i));
      assert.deepEqual(snap(api.decodeStandard(w)),snap(ref));
    }
    for(let i=words.length-1;i>=0;i--){ws.unmake(w,i);ref.unmakeMove(undos[i]);assert.deepEqual(w,states[i]);assert.deepEqual(snap(api.decodeStandard(w)),snap(ref));}
    assert.deepEqual(w,start);
  }
  // Separate workspaces and null transitions.
  const x=api.encodeStandard(b),y=api.encodeStandard(b),other=makeWorkspace(api,y,2,mode);
  assert(ws.make(x,65535,0));assert(other.make(y,65535,0));ws.unmake(x,0);
  assert.deepEqual(x,start);assert.notDeepEqual(x,y);other.unmake(y,0);assert.deepEqual(y,start);
}
const configs=[{name:'object',stride:null,fn:()=>{
  let sum=0;
  for(const words of games){const b=new Board(),undo=[];for(const w of words)undo.push(b.makeMove(w));sum^=b.zobristLo;for(let i=undo.length-1;i>=0;i--)b.unmakeMove(undo[i]);sum^=b.zobristLo;}
  return sum;
}}];
for(const {name,api} of variants)for(const mode of modes){
  const root=api.encodeStandard(new Board()),ws=makeWorkspace(api,root,max,mode);
  configs.push({name:name+'-'+mode,stride:ws.strideBytes,fn:()=>{
    let sum=0;
    for(const words of games){const w=root.slice();for(let i=0;i<words.length;i++)ws.make(w,words[i],i);sum^=api.decodeStandard(w).zobristLo;for(let i=words.length-1;i>=0;i--)ws.unmake(w,i);sum^=api.decodeStandard(w).zobristLo;}
    return sum;
  }});
}
const raw=configs.map(()=>[]),med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
let sink=0;function run(i){let t=performance.now();for(let r=0;r<3;r++)sink^=configs[i].fn();return (performance.now()-t)*1e6/(plies*3);}
for(let i=0;i<configs.length;i++)run(i);
for(let j=0;j<configs.length*2;j++){const o=configs.map((_,i)=>(i+(j>>>1))%configs.length);if(j&1)o.reverse();for(const i of o)raw[i].push(run(i));}
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,plies,max,variants:configs.length,sink,results:Object.fromEntries(configs.map(({name,stride},i)=>[name,{strideBytes:stride,speedup:med(raw[0])/med(raw[i]),raw:raw[i]}]))},null,2));
