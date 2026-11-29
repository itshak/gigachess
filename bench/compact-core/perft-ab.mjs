import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {Board, ensureMagicTablesLoaded} from '../../dist/reference/legacy.js';
import {compactPerft} from '../../dist/perftCompact.js';
import {sharedPerft} from './perft-shared.mjs';
import {sharedPerftHoisted} from './perft-shared-hoisted.mjs';
await ensureMagicTablesLoaded();
const boards = [];
for (const file of ['perftsuite.epd','wac_150.epd']) {
  for (const line of readFileSync(new URL('../data/'+file,import.meta.url),'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.trim().split(/\s+/);
    const fen = fields.slice(0,4).join(' ') + ' 0 1';
    const b = new Board(fen);
    const expected = compactPerft(b,3);
    const actual = sharedPerft(b,3);
    assert.equal(actual,expected,fen);
    assert.equal(sharedPerftHoisted(b,3),expected,fen);
    if (expected !== undefined) boards.push(b);
  }
}
const lanes = {mixed:boards,start:[new Board()],kiwipete:[new Board('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1')]};
const result={validated:boards.length,lanes:{}};
for (const [name,positions] of Object.entries(lanes)) {
  const depth = name === 'start' ? 5 : name === 'kiwipete' ? 4 : 3;
  function measure(fn) {
    const start=performance.now();
    let nodes=0;
    for (const b of positions) nodes+=fn(b,depth);
    return {ms:performance.now()-start,nodes};
  }
  assert.equal(measure(compactPerft).nodes,measure(sharedPerft).nodes);
  const a=[],b=[],c=[];
  for(let i=0;i<6;i++) {
    for (const n of [[0,1,2],[2,1,0],[1,0,2],[2,0,1],[1,2,0],[0,2,1]][i]) {
      [a,b,c][n].push(measure([compactPerft,sharedPerft,sharedPerftHoisted][n]));
    }
    assert.equal(a[i].nodes,b[i].nodes); assert.equal(a[i].nodes,c[i].nodes);
  }
  const med = x=>x.map(y=>y.ms).sort((a,b)=>a-b)[Math.floor(x.length/2)];
  result.lanes[name]={depth,nodes:a[0].nodes,speedup:med(a)/med(b),hoistedSpeedup:med(a)/med(c),baseline:a,candidate:b,hoisted:c};
}
console.log(JSON.stringify(result,null,2));
