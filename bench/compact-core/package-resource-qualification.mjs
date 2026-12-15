import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {performance,PerformanceObserver} from 'node:perf_hooks';
import {build} from 'esbuild';
const args=process.argv.slice(2);
if(args[0]==='worker'){
 const api=await import(pathToFileURL(resolve(args[1],'index.js')).href);
 await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);
 const gc=[];const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())gc.push({kind:e.detail.kind,ms:e.duration});});observer.observe({entryTypes:['gc']});
 const fen='r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
 let sink=0;
 global.gc();await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));gc.length=0;
 const before=process.memoryUsage(),start=performance.now();
 for(let i=0;i<50000;i++){
  const b=api.Board.fromFen(fen),words=b.legalMoves();
  sink=(Math.imul(sink,31)+b.zobristLo+words.length)|0;
  if(i%8===0)b.toBinary();
 }
 const elapsed=performance.now()-start;await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 observer.disconnect();console.log(JSON.stringify({sink,elapsed,gc,before,after:process.memoryUsage()}));
}else{
 const paths=Object.fromEntries(args.map(a=>a.split('=')));assert.deepEqual(Object.keys(paths),['A','A2','B']);const result={};
 for(const [arm,p] of Object.entries(paths)){
  const bundles={};
  for(const entry of ['index.js','core.js','fast/index.js']){
   const out=await build({entryPoints:[resolve(p,entry)],bundle:true,format:'esm',platform:'browser',minify:true,write:false,logLevel:'silent'});
   const bytes=out.outputFiles[0].contents;bundles[entry]={bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length};
  }
  result[arm]={bundles,raw:[]};
 }
 for(let b=0;b<3;b++)for(const arm of Object.keys(paths).slice(b).concat(Object.keys(paths).slice(0,b))){
  const p=spawnSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'worker',paths[arm]],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);result[arm].raw.push(JSON.parse(p.stdout));
 }
 assert.equal(new Set(Object.values(result).flatMap(x=>x.raw.map(r=>r.sink))).size,1);
 console.log(JSON.stringify({node:process.version,scope:'diagnostic local allocation/GC samples, full minified public exports excluding external assets; not cross-platform latency proof',result},null,2));
}
