import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Board96, ensureZobristLoaded} from '../dist/index.js';
await ensureZobristLoaded();
const rows = readFileSync(new URL('./data/explicit-variant-v1.tsv', import.meta.url),'utf8').trim().split(/\r?\n/).filter(r=>!r.startsWith('#'));
for (const row of rows) {
  const [fen,variant,accept,inferred]=row.split('\t');
  const old=Board96.fromFen(fen);
  const original=old.toBinary();
  assert.equal(old.isChess960,inferred==='1',row);
  if(accept==='0'){
    assert.throws(()=>Board96.fromFenWithVariant(fen,variant),row);
    assert.throws(()=>old.withVariant(variant),row);
    assert.deepEqual(old.toBinary(),original);
    continue;
  }
  const b=Board96.fromFenWithVariant(fen,variant);
  assert.equal(b.variant,variant,row);
  const expected=original.slice();expected[78]=variant==='chess960'?1:0;
  assert.deepEqual(b.toBinary(),expected,row);
  assert.deepEqual(old.withVariant(variant).toBinary(),expected,row);
  assert.deepEqual(old.toBinary(),original,row);
  assert.equal(b.zobristHex(),old.zobristHex(),row);
  assert.equal(b.toFen(),old.toFen(),row);
  assert.equal(Board96.fromBinary(expected).variant,variant,row);
  assert.deepEqual(Board96.fromFenWithVariant(b.toFen(),variant).toBinary(),expected,row);
  assert.deepEqual([...b.legalMoves()].sort((a,b)=>a-b),[...old.legalMoves()].sort((a,b)=>a-b),row);
  assert.equal(b.perft(2),old.perft(2),row);
  for(const word of [...b.legalMoves(),65535]){
    if(!b.isLegal(word))continue;
    const prior=b.clone();
    b.makeMove(word,prior);assert.equal(b.variant,variant,row);
    b.unmakeMove(prior);assert.deepEqual(b.toBinary(),expected,row);
  }
}
assert.throws(()=>Board96.fromFenWithVariant(rows[0].split('\t')[0],'unknown'));
console.log('Explicit variant shared vectors:',rows.length);
