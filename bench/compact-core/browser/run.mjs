import {createServer} from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=process.argv[2],root=process.cwd(),native96=process.argv.includes("--native96");
const {chromium,firefox,webkit}=await import(pathToFileURL(resolve('tmp/browser-tools/node_modules/playwright/index.mjs')).href);
const launcher={chromium,firefox,webkit}[browser];assert(launcher,browser);
const server=createServer((req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<html><body></body></html>');return;}
    const path=resolve(root,'.'+pathname);
    if(!path.startsWith(root+sep)||!statSync(path).isFile()){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',['.mjs','.js'].includes(extname(path))?'text/javascript':'application/octet-stream');res.end(readFileSync(path));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let b;
try{
  b=await launcher.launch({headless:true});const results={baseline:[],candidate:[]};
  for(const label of ['baseline','candidate','candidate','baseline','candidate','baseline']){
    const context=await b.newContext(),page=await context.newPage();
    try{
      await page.goto('http://127.0.0.1:'+server.address().port);
      results[label].push(await page.evaluate(async ({label,native96})=>{
        const {runBrowser}=await import('/bench/compact-core/browser/page.mjs');
        return runBrowser(label==='baseline'?'/tmp/baseline/package/dist/fast/index.js':native96?'/tmp/native96-bundle/index.js':'/dist/fast/index.js',native96&&label==='candidate');
      },{label,native96}));
    }finally{await context.close();}
  }
  const base=results.baseline[0];
  for(const a of Object.values(results))for(const r of a){assert.equal(r.digest,base.digest);assert.equal(r.nodes,base.nodes);assert.equal(r.plies,base.plies);}
  console.log(JSON.stringify({browser,native96,version:b.version(),node:process.version,results},null,2));
}finally{await b?.close();server.close();}
