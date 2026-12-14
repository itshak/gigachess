// Independent process retained memory after GC. Input corpus memory excluded.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {performance} from "node:perf_hooks";
import {createHash} from "node:crypto";
import {realCorpus} from "./real-corpus.mjs";
assert(typeof global.gc==="function","use --expose-gc");
const api=await import(pathToFileURL(resolve(process.argv[2],"index.js")).href);
await Promise.all([api.ensureZobristLoaded(),api.ensureMagicTablesLoaded()]);
const {games,digest}=await realCorpus(),plies=games.reduce((n,g)=>n+g.length,0);
const gc=()=>{for(let i=0;i<4;i++)global.gc();return process.memoryUsage();};
const before=gc(),t=performance.now();
const start=api.Board96.prepareReplayStart();
const records=games.map(g=>start.admit(g));
const admissionMs=performance.now()-t,after=gc();
const h=createHash("sha256");for(const r of records)h.update(r.endPosition().toBinary());
const delta=Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]]));
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,corpus:digest,games:games.length,plies,admissionMs,before,after,delta,retainedBytesPerGame:(delta.heapUsed+delta.arrayBuffers)/games.length,endpointDigest:h.digest("hex")},null,2));
