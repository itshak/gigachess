import assert from "node:assert/strict";
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded,INITIAL_FEN,moveEvent,packMove} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
const hex=b=>Buffer.from(b.toBinary()).toString("hex");
const coldWords=Uint16Array.of(packMove(12,28),packMove(52,36));
const cold=Board96.admitReplay(coldWords);
assert.equal(cold.endPosition().toFen(),Board96.fromMoves2Checked(coldWords).toFen());
const coldChecked=cold.endPosition();
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
assert.equal(hex(coldChecked),hex(Board96.fromMoves2Checked(coldWords)));
assert.equal(hex(cold.endPosition()),hex(Board96.fromMoves2Checked(coldWords)));
const {games}=await realCorpus();
const cases=games.map(g=>[INITIAL_FEN,undefined,g]);
for(const [fen,v,sans] of [
 ["7k/8/8/8/8/8/8/2RKR3 w Q - 0 1","chess960",["O-O-O"]],
 ["k7/8/8/8/8/8/8/6KR w K - 0 1","chess960",["O-O"]],
 ["k7/8/8/8/8/8/8/4KR2 w K - 0 1","chess960",["O-O"]],
 ["k7/8/8/5pP1/8/8/8/7K w - f6 0 1","standard",["gxf6"]],
 ["1r5k/P7/8/8/8/8/8/7K w - - 0 1","standard",["axb8=N"]],
 ["4k3/8/8/8/8/8/8/4K3 b - - 65535 65535","chess960",["--","--"]],
]){
 const b=Board96.fromFenWithVariant(fen,v),words=[];
 for(const san of sans){const word=b.parseSan(san);assert.notEqual(word,null);words.push(word);b.playTrusted(word);}
 cases.push([fen,v,Uint16Array.from(words)]);
}
let positions=0,keys=0;
for(const [fen,v,words] of cases){
 const start=()=>v===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,v);
 const expected=start(),snapshots=[hex(expected)],events=[undefined],keyRows=[[undefined,expected.zobristLo,expected.zobristHi,...Object.values(expected.checkersMask())]];
 for(const word of words){
  events.push(moveEvent(expected,word));expected.playTrusted(word);
  snapshots.push(hex(expected));keyRows.push([word,expected.zobristLo,expected.zobristHi,...Object.values(expected.checkersMask())]);
 }
 const raw=new Uint8Array(words.length*2+3),view=raw.subarray(1,1+words.length*2),dv=new DataView(raw.buffer,1,view.length);
 words.forEach((w,i)=>dv.setUint16(i*2,w,true));
 const record=Board96.admitReplay(view,fen,v);raw.fill(255);
 assert.equal(record.length,words.length);assert(Object.isFrozen(record));
 assert.equal(hex(record.endPosition()),snapshots.at(-1));
 const copy=record.endPosition();copy.loadFen(INITIAL_FEN);
 assert.equal(hex(record.endPosition()),snapshots.at(-1));
 const full=record.scan((b,e,ply)=>{
  assert.equal(hex(b),snapshots[ply]);assert.deepEqual(e,events[ply]);positions++;
  b.loadFen(INITIAL_FEN);if(e)e.encoded=0;
 });
 assert(full.completed);assert.equal(full.visitedPlies,words.length);assert.equal(hex(full.board),snapshots.at(-1));
 const ks=record.scanKeys((ply,...args)=>{assert.deepEqual(args,keyRows[ply]);keys++;});
 assert.equal(hex(ks.board),snapshots.at(-1));
 const prefix=record.scan((_,__,ply)=>ply<2);
 assert.equal(prefix.visitedPlies,Math.min(2,words.length));assert.equal(hex(prefix.board),snapshots[prefix.visitedPlies]);
}
const owned=Board96.admitReplay(coldWords);coldWords.fill(65535);
assert.equal(owned.length,2);
let nested=0;owned.scan((_,__,ply)=>{if(ply===1){owned.scanKeys(()=>{nested++;});}});
assert.equal(nested,3);
const controller=new AbortController();
assert.throws(()=>owned.scan((_,__,ply)=>{if(ply===1)controller.abort(new Error("cancel witness"));},controller.signal),/cancel witness/);
assert.throws(()=>owned.scanKeys(()=>{},controller.signal),/cancel witness/);
assert.throws(()=>owned.scan(()=>{throw Error("observer failure");}),/observer failure/);
assert.equal(hex(owned.endPosition()),hex(Board96.fromMoves2Checked(Uint16Array.of(packMove(12,28),packMove(52,36)))));
assert.throws(()=>Board96.admitReplay(Uint8Array.of(1)),/truncated/);
assert.throws(()=>Board96.admitReplay(Uint16Array.of(packMove(12,28),0)),/ply 2/);
assert.throws(()=>Board96.admitReplay(new Uint8Array(new SharedArrayBuffer(2))),/unstable/);
const detached=new Uint8Array(2);structuredClone(detached.buffer,{transfer:[detached.buffer]});assert.throws(()=>Board96.admitReplay(detached));
if("resizable" in ArrayBuffer.prototype)assert.throws(()=>Board96.admitReplay(new Uint8Array(new ArrayBuffer(2,{maxByteLength:4}))),/unstable/);
const empty=Board96.admitReplay(new Uint16Array(0),INITIAL_FEN,"chess960");
assert.equal(empty.endPosition().variant,"chess960");assert(empty.scan(()=>false).completed);
console.log({records:cases.length,positions,keys,ownership:true,cancellation:true});
