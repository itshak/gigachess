// Compare separately compiled direct Board96 variants with exact outputs.
// Usage: node --expose-gc .../native-board96-ablation.mjs name=path ...
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Board as Reference} from '../../dist/reference/legacy.js';
import {realCorpus} from './real-corpus.mjs';
const variants=await Promise.all(process.argv.slice(2).map(async arg=>{
 const [name,path]=arg.split('=');const m=await import(pathToFileURL(resolve(path)).href);
 await Promise.all([m.ensureMagicTablesLoaded(),m.ensureZobristLoaded()]);
 return {name,Board:m.Board};
}));
assert(variants.length>=2);
const {games,digest}=await realCorpus(),fens=[],words=[];
for(const g of games){const b=new Reference();for(let j=0;j<g.length;j++){if(j%7===0&&fens.length<1600){fens.push(b.toFen());words.push(g[j]);}b.makeMove(g[j]);}}
for(const v of variants){v.boards=fens.map(f=>v.Board.fromFen(f));v.buf=new Uint16Array(256);v.undo=v.boards.map(b=>b.clone());}
const control=variants[0],hex=b=>Buffer.from(b.toBinary()).toString('hex');
for(const v of variants)for(let i=0;i<fens.length;i++){
 const b=v.boards[i],c=control.boards[i],word=words[i];
 assert.equal(hex(b),hex(c));assert.equal(b.countLegalMoves(),c.legalMoves().length);
 assert.deepEqual(b.legalMoves(),c.legalMoves());assert.equal(b.isLegal(word),c.isLegal(word));assert.equal(b.toSan(word),c.toSan(word));
}
const lanes={
 parse:{n:fens.length,reps:18,run:(v,j)=>v.Board.fromFen(fens[j]).zobristLo},
 clone:{n:fens.length,reps:25,run:(v,j)=>v.boards[j].clone().zobristLo},
 count:{n:fens.length,reps:35,run:(v,j)=>v.boards[j].countLegalMoves()},
 emit:{n:fens.length,reps:35,run:(v,j)=>v.boards[j].legalMovesInto(v.buf)},
 checked:{n:games.length,reps:5,run:(v,j)=>v.Board.fromMoves2Checked(games[j]).zobristLo},
 trusted:{n:games.length,reps:5,run:(v,j)=>v.Board.fromMoves2Trusted(games[j]).zobristLo},
 makeUndo:{n:fens.length,reps:25,run:(v,j)=>{const b=v.boards[j];b.makeMove(words[j],v.undo[j]);const h=b.zobristLo;b.unmakeMove(v.undo[j]);return h;}}
};
let sink=0;const med=a=>[...a].sort((a,b)=>a-b)[a.length>>1],results={};
for(const [name,lane] of Object.entries(lanes)){
 const raw=Object.fromEntries(variants.map(v=>[v.name,[]]));
 for(let r=-2;r<8;r++){
  const order=variants.map((_,i)=>(i+Math.max(0,r))%variants.length);if(r%2)order.reverse();
  for(const i of order){
   const v=variants[i],t=performance.now();let sum=0;
   for(let k=0;k<lane.reps;k++)for(let j=0;j<lane.n;j++)sum^=lane.run(v,j);
   sink^=sum;if(r>=0)raw[v.name].push(performance.now()-t);
  }
 }
 const base=med(raw[control.name]);results[name]={raw,ratio:Object.fromEntries(variants.map(v=>[v.name,base/med(raw[v.name])]))};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,positions:fens.length,digest,results,sink},null,2));
