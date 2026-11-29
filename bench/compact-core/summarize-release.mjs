// Usage: node bench/compact-core/summarize-release.mjs NODE_ARTIFACTS BROWSER_ARTIFACTS
// Flags potential regressions for independent repeat/explicit acceptance;
// does not silently waive a critical lane or turn missing data into a win.
import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [nodes,browsers]=process.argv.slice(2);
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const geo=a=>Math.exp(a.reduce((s,x)=>s+Math.log(x),0)/a.length);
const report={node:[],browser:[],potentialRegressions:[],missing:[]};
const read=(p)=>JSON.parse(readFileSync(p,'utf8'));
for(const dir of readdirSync(nodes).sort()){
 const p=join(nodes,dir);
 if(!existsSync(join(p,'ordinary.json'))||!existsSync(join(p,'production.json'))||!existsSync(join(p,'resources.json'))){report.missing.push(dir);continue;}
 const o=read(join(p,'ordinary.json')),r=read(join(p,'production.json')),c=read(join(p,'resources.json'));
 const ordinary=Object.fromEntries(Object.entries(o.results).map(([k,v])=>[k,v.candidate.speedup]));
 const replay=Object.fromEntries(Object.entries(r.lanes).map(([k,v])=>[k,{root:v.results.production.likeForLike,fast:v.results['fast-bundle'].likeForLike}]));
 const cold=Object.fromEntries(['importMs','firstMs','readyMs'].map(k=>[k,median(c.results.cold.baseline.map(x=>x[k]))/median(c.results.cold.candidate.map(x=>x[k]))]));
 const row={dir,version:o.node,geomean:geo(Object.values(ordinary)),ordinary,replay,cold};report.node.push(row);
 for(const [k,v] of Object.entries({...ordinary,...Object.fromEntries(Object.entries(cold).map(([k,v])=>['cold:'+k,v]))}))if(v<.95)report.potentialRegressions.push({dir,lane:k,speedup:v});
 for(const [k,v] of Object.entries(replay))for(const [e,x] of Object.entries(v))if(x<.95)report.potentialRegressions.push({dir,lane:e+':'+k,speedup:x});
}
for(const dir of readdirSync(browsers).sort()){
 const path=join(browsers,dir,'browser.json');if(!existsSync(path)){report.missing.push(dir);continue;}
 const r=read(path),a=r.results.baseline,b=r.results.candidate;
 const ratios=Object.fromEntries(Object.keys(a[0].samples).map(k=>[k,median(a.map(x=>median(x.samples[k])))/median(b.map(x=>median(x.samples[k])))]));
 const cpu=median(a.map(x=>median(x.cpu)))/median(b.map(x=>median(x.cpu)));
 report.browser.push({dir,browser:r.browser,version:r.version,ratios,frameCpu:cpu});
 for(const [k,v] of Object.entries({...ratios,frameCpu:cpu}))if(v<.95)report.potentialRegressions.push({dir,lane:k,speedup:v});
}
if(report.node.length!==10)report.missing.push('expected ten Node artifacts, got '+report.node.length);
if(report.browser.length!==3)report.missing.push('expected three browser artifacts, got '+report.browser.length);
report.overallOrdinaryGeomean=report.node.length?geo(report.node.map(x=>x.geomean)):null;
report.performanceNeedsReview=report.missing.length>0||report.potentialRegressions.length>0||!(report.overallOrdinaryGeomean>=1.03);
console.log(JSON.stringify(report,null,2));
