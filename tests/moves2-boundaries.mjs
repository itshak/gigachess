import assert from "node:assert/strict";
import {Board96, packMove, packedToMoves, ensureZobristLoaded} from "../dist/index.js";
await ensureZobristLoaded();
import {Chess} from "../dist/chessjs.js";
const words=Uint16Array.of(packMove(12,28),packMove(52,36),65535);
const expected=Board96.fromMoves2Checked(words).toBinary();
for(const offset of [0,1,2,3]){
  const raw=new Uint8Array(words.length*2+offset+3).fill(0xa5);
  const bytes=raw.subarray(offset,offset+words.length*2);
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  words.forEach((w,i)=>dv.setUint16(i*2,w,true));
  assert.deepEqual(packedToMoves(bytes),packedToMoves(words));
  assert.deepEqual(Board96.fromMoves2Checked(bytes).toBinary(),expected);
  assert.deepEqual(Chess.fromMoves2(bytes).toMoves2(),words);
}
const readers=[packedToMoves,b=>Board96.fromMoves2Checked(b),b=>Chess.fromMoves2(b)];
for(const read of readers){
  assert.throws(()=>read(Uint8Array.of(1)),/truncated/);
  assert.throws(()=>read(Uint8Array.of(0,0,1)),/truncated/);
  assert.throws(()=>read(new Uint8Array(new SharedArrayBuffer(2))),/unstable/);
  const detached=new Uint8Array(2);structuredClone(detached.buffer,{transfer:[detached.buffer]});
  assert.throws(()=>read(detached),TypeError);
  const resizable=new ArrayBuffer(2,{maxByteLength:8});
  if(resizable.resizable)assert.throws(()=>read(new Uint16Array(resizable)),/unstable/);
}
const c=new Chess();c.move("e4");const before=c.fen();
assert.throws(()=>c.loadMoves2(Uint16Array.of(packMove(12,28),packMove(60,32))),/ply 2/);
assert.equal(c.fen(),before);
console.log("moves2 exact-view, stable framing and atomicity passed");
