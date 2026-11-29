// Compare public production entry points with exact reference transition
// and actual published npm v0.6.0, including root construction and conversion.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as cur from '../../dist/reference/legacy.js';
import * as fast from '../../dist/fast/index.js';
import * as native from '../../dist/index.js';
import {realCorpus} from './real-corpus.mjs';
const old=await import(pathToFileURL(resolve(process.argv[2])).href);
const oldFast=await import(pathToFileURL(resolve(process.argv[2],'../fast/index.js')).href);
await Promise.all([cur,fast,native,old,oldFast].flatMap(api=>[api.ensureZobristLoaded(),api.ensureMagicTablesLoaded()]));
const corpus=await realCorpus(),games=corpus.games;
function reference(words,checked){
  const b=new cur.Board();
  for(let i=0;i<words.length;i++){
    if(checked&&!b._isLegalReplayWord(words[i]))throw Error('illegal reference word');
    b._makeMoveCore(words[i],true,false);
  }
  return b;
}
const configs=[
 {name:'npm-v0.6.0',fn:(words,checked)=>old.Board[checked?'fromMoves2Checked':'fromMoves2'](words)},
 {name:'reference',fn:(words,checked)=>reference(words,checked)},
 {name:'prior-object-control',fn:(words,checked)=>cur.Board[checked?'fromMoves2Checked':'fromMoves2'](words)},
 {name:'production',fn:(words,checked)=>native.Board[checked?'fromMoves2Checked':'fromMoves2Trusted'](words)},
 {name:'npm-v0.6.0-fast',fn:(words,checked)=>oldFast.Board[checked?'fromMoves2Checked':'fromMoves2'](words)},
 {name:'fast-bundle',fn:(words,checked)=>fast.Board[checked?'fromMoves2Checked':'fromMoves2Trusted'](words)}
];
const lengths=[1,4,8,16,32,'full'];
const lanes={};let sink=0;
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
for(const checked of [false,true])for(const length of lengths){
 const words=games.map(w=>length==='full'?w:w.subarray(0,length)),plies=words.reduce((n,w)=>n+w.length,0);
 for(const w of words){
  const b=configs[1].fn(w,checked);
  for(const c of configs){const other=c.fn(w,checked);assert.equal(other.toFen(),b.toFen());assert.equal(other.zobristHex(),b.zobristHex());}
 }
 const reps=Math.max(3,Math.ceil(50000/plies));
 const raw=configs.map(()=>[]);
 function run(i){const start=performance.now();for(let r=0;r<reps;r++)for(const w of words)sink^=configs[i].fn(w,checked).zobristLo;return (performance.now()-start)*1e6/(plies*reps);}
 for(let i=0;i<configs.length;i++)run(i);
 for(let j=0;j<configs.length*2;j++){const order=configs.map((_,i)=>(i+(j>>>1))%configs.length);if(j&1)order.reverse();for(const i of order)raw[i].push(run(i));}
 lanes[(checked?'checked':'trusted')+'-'+length]={plies,results:Object.fromEntries(configs.map(({name},i)=>[name,{ns:median(raw[i]),speedup:median(raw[0])/median(raw[i]),vsReference:median(raw[1])/median(raw[i]),likeForLike:median(raw[name.includes("fast")?configs.findIndex(c=>c.name==="npm-v0.6.0-fast"):0])/median(raw[i]),raw:raw[i]}]))};
}
console.log(JSON.stringify({node:process.version,arch:process.arch,platform:process.platform,corpus:corpus.digest,games:games.length,sink,lanes},null,2));
