import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as ref from '../../dist/reference/legacy.js';
import {Board96} from '../../dist/nativeBoard96.js';
import {realCorpus} from './real-corpus.mjs';
const baseline=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2])).href):ref;
await Promise.all([ref.ensureMagicTablesLoaded(),ref.ensureZobristLoaded(),baseline.ensureMagicTablesLoaded(),baseline.ensureZobristLoaded()]);
const {games,digest}=await realCorpus();
const fens=[],words=[];
for(const g of games){const b=new ref.Board();for(let i=0;i<g.length;i++){if(i%7===0&&fens.length<1600){fens.push(b.toFen());words.push(g[i]);}b.makeMove(g[i]);}}
const r=fens.map(f=>new baseline.Board(f)),c=fens.map(f=>Board96.fromFen(f));
const scratch=c.map(b=>b.clone()),buf=new Uint16Array(256);
const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const cmp=(a,b)=>assert.equal(a,b);
let sink=0;
const lanes={
 'clone':[(j)=>r[j].clone().zobristHex().length,(j)=>c[j].clone().zobristHex().length],
 'make-undo':[(j)=>{const u=r[j].makeMove(words[j]);const h=r[j].zobristHex();r[j].unmakeMove(u);return h.length;},(j)=>{c[j].makeMove(words[j],scratch[j]);const h=c[j].zobristHex();c[j].unmakeMove(scratch[j]);return h.length;}],
 'movegen':[(j)=>r[j].legalMoves(buf).length,(j)=>c[j].legalMovesInto(buf)],
 'owned-list':[(j)=>r[j].legalMoves().length,(j)=>c[j].legalMoves().length],
 'SAN':[(j)=>r[j].toSan(words[j]).length,(j)=>c[j].toSan(words[j]).length],
 'FEN':[(j)=>r[j].toFen().length,(j)=>c[j].toFen().length],
 'parse-FEN':[(j)=>new baseline.Board(fens[j]).zobristHex().length,(j)=>Board96.fromFen(fens[j]).zobristHex().length],
 'trusted-replay':[(j)=>baseline.Board.fromMoves2(games[j]).zobristHex().length,(j)=>Board96.fromMoves2(games[j],undefined,false).zobristHex().length],
 'checked-replay':[(j)=>baseline.Board.fromMoves2Checked(games[j]).zobristHex().length,(j)=>Board96.fromMoves2(games[j]).zobristHex().length],
 'perft':[(j)=>r[j*64].perft(3),(j)=>c[j*64].perft(3)],
 'parse-boundary':[(j)=>new baseline.Board(fens[j]).zobristHex().length,(j)=>Board96.fromBinary(c[j].toBinary()).zobristHex().length]
};
const results={};
for(const [name,fn] of Object.entries(lanes)){
 const n=name.includes('replay')?games.length:name==='perft'?Math.floor(fens.length/64):fens.length;
 if(name!=='clone')for(let j=0;j<n;j++)cmp(fn[0](j),fn[1](j));
 const reps=name==='perft'?1:name.includes('replay')?8:20;
 const raw=[[],[]];function run(i){let t=performance.now(),s=0;for(let k=0;k<reps;k++)for(let j=0;j<n;j++)s^=fn[i](j);sink^=s;return performance.now()-t;}
 for(let i=0;i<2;i++)run(i);
 for(let k=0;k<8;k++)for(const i of (k%2?[1,0]:[0,1]))raw[i].push(run(i));
 results[name]={speedup:med(raw[0])/med(raw[1]),controlMs:med(raw[0]),candidateMs:med(raw[1]),raw};
}
const bytes=c.map(b=>b.toBinary());
for(const [name,fn] of Object.entries({binaryDecode:j=>Board96.fromBinary(bytes[j]).zobristHex().length,binaryEncode:j=>{c[j].encodeInto(bytes[j]);return bytes[j].length;}})){
 const raw=[];for(let i=0;i<8;i++){const t=performance.now();for(let k=0;k<20;k++)for(let j=0;j<c.length;j++)sink^=fn(j);raw.push(performance.now()-t);}
 results[name]={ns:med(raw)*1e6/(20*c.length),raw};
}
if(global.gc){
 global.gc();const before=process.memoryUsage(),boards=Array.from({length:32768},(_,i)=>c[i%c.length].clone());global.gc();const after=process.memoryUsage();
 results.retainedCandidate={heapPer:(after.heapUsed-before.heapUsed)/boards.length,arrayBufferPer:(after.arrayBuffers-before.arrayBuffers)/boards.length};
 sink^=boards[0].turn;
 global.gc();const b0=process.memoryUsage(),objects=Array.from({length:32768},(_,i)=>r[i%r.length].clone());global.gc();const b1=process.memoryUsage();
 results.retainedControl={heapPer:(b1.heapUsed-b0.heapUsed)/objects.length,arrayBufferPer:(b1.arrayBuffers-b0.arrayBuffers)/objects.length};sink^=objects[0].turn;
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,positions:fens.length,digest,results,sink},null,2));
