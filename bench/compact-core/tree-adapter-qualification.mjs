// Bounded public consumer-shape benchmark. Same observable annotated tree and
// adapter history outputs; independent arms, no private application data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {fork} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const args=process.argv.slice(2);
const games=readFileSync(new URL('./real-256.pgn',import.meta.url),'utf8').trim().split(/\n(?=\[Event ")/).slice(0,16);
games.push('[Event "Annotated"]\n\n{root} 1. e4! {main} (1. d4 $14 d5 (1... Nf6 {nested})) e5 2. Nf3 $45 (2. Bc4 {side}) Nc6 *');
if(args[0]==='--worker'){
 const entry=resolve(args[1]);const g=await import(pathToFileURL(resolve(entry,'index.js')).href),{Chess}=await import(pathToFileURL(resolve(entry,'chessjs.js')).href);
 await Promise.all([g.ensureMagicTablesLoaded(),g.ensureZobristLoaded()]);
 function tree(pgn){const data=g.pgnImport(pgn);return g.pgnExport.renderFullTxt({data,tree:g.build(data.treeParts[0])});}
 function adapter(pgn){const c=new Chess();c.loadTree(pgn);const hist=c.history({verbose:true});const end=c.boardInstance.toBinary();return JSON.stringify([hist,Array.from(end),c.historyEntries.length]);}
 const f=args[2]==='tree'?tree:adapter;
 function digest(){const h=createHash('sha256');for(const pg of games)h.update(f(pg));return h.digest('hex');}
 const expected=digest();let sink=0;
 process.send({digest:expected,count:games.length,pid:process.pid});
 process.on('message',cmd=>{
  if(cmd==='stop'){process.disconnect();return;}
  const c=process.cpuUsage(),t=performance.now();let s=0;
  for(let i=0;i<3;i++)for(const pg of games){const out=f(pg);s=(Math.imul(s,31)+out.length+out.charCodeAt(out.length-2))|0;}
  const wall=performance.now()-t,u=process.cpuUsage(c);sink^=s;process.send({wall,cpu:(u.user+u.system)/1000,sink:s,memory:process.memoryUsage()});
 });
}else{
 const names=args.map(x=>x.split('=')[0]);assert.deepEqual(names,['A','A2','B']);
 function receive(p,cmd){return new Promise((resolve,reject)=>{const clean=()=>{p.off('message',ok);p.off('exit',bad);p.off('error',bad)};const ok=x=>{clean();resolve(x)},bad=x=>{clean();reject(Error('worker '+x))};p.once('message',ok);p.once('exit',bad);p.once('error',bad);if(cmd)p.send(cmd);});}
 const results={};const blocks=33;
 for(const lane of ['tree','adapter']){
  const workers=[],meta=[],raw=Object.fromEntries(names.map(k=>[k,[]]));
  try{
   for(const a of args){const p=fork(fileURLToPath(import.meta.url),['--worker',a.split('=')[1],lane],{stdio:['ignore','inherit','inherit','ipc']});workers.push(p);meta.push(await receive(p));}
   assert.equal(new Set(meta.map(x=>x.digest)).size,1,lane+' output digest');
   for(let k=-6;k<blocks;k++){
    const order=names.map((_,j)=>(k+6+j)%3);if(k%2)order.reverse();const sinks=[];
    for(const i of order){const x=await receive(workers[i],'sample');sinks.push(x.sink);if(k>=0)raw[names[i]].push(x);}
    assert.equal(new Set(sinks).size,1);
   }
  }finally{for(const p of workers)if(p.connected)p.send('stop');}
  const med=a=>[...a].sort((a,b)=>a-b)[a.length>>1];
  results[lane]={meta,raw,BA:med(raw.A.map((a,i)=>a.wall/raw.B[i].wall)),A2A:med(raw.A.map((a,i)=>a.wall/raw.A2[i].wall))};
 }
 console.log(JSON.stringify({blocks,method:'33 paired independent-process blocks, full observable tree export and adapter history output parity',results},null,2));
}
