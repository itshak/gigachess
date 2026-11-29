import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../dist/reference/legacy.js';
import {Board96} from '../dist/nativeBoard96.js';
import {realCorpus} from '../bench/compact-core/real-corpus.mjs';
const sorted=words=>[...words].sort((a,b)=>a-b);
const hex=bytes=>Buffer.from(bytes).toString('hex');
const cold=Board96.fromFen();
assert.equal(cold.legalMoves().length,20);
assert.equal(cold.perft(3),8902);
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
assert.equal(cold.zobristHex(),'463b96181691fc9c');
const rows=readFileSync(new URL('./data/board96-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'));
for(const row of rows){
 const [kind,fen,word,before,after]=row.split('\t'),b=Board96.fromFen(fen),m=parseInt(word,16),old=b.clone();
 assert.equal(hex(b.toBinary()),before,kind+' before');
 assert(b.isLegal(m));assert.equal(b.parseUci(b.toUci(m)),m);
 const san=b.toSan(m);assert.equal(b.parseSan(san),m,kind+' '+san);
 b.makeMove(m,old);assert.equal(hex(b.toBinary()),after,kind+' after');
 const buf=new Uint8Array(97);b.encodeInto(buf.subarray(1));
 const restored=Board96.fromBinary(buf.subarray(1));assert.equal(hex(restored.toBinary()),after);
 b.unmakeMove(old);assert.equal(hex(b.toBinary()),before);
}
let plies=0,sanCount=0;
const {games}=await realCorpus();
for(const words of games){
 const b=Board96.fromFen(),ref=new Board(),scratch=b.clone(),out=new Uint16Array(256);
 for(const word of words){
  const n=b.legalMovesInto(out);assert.deepEqual(sorted(out.subarray(0,n)),sorted(ref.legalMoves()),ref.toFen());
  if(plies%7===0){assert.equal(b.toSan(word),ref.toSan(word),ref.toFen());sanCount++;}
  assert(b.isLegal(word));b.makeMove(word,scratch);ref.makeMove(word);
  assert.equal(b.toFen(),ref.toFen());assert.equal(b.zobristHex(),ref.zobristHex());
  plies++;
 }
 const roundtrip=Board96.fromBinary(b.toBinary());assert.equal(roundtrip.toFen(),b.toFen());
 assert.equal(Board96.fromMoves2(words).zobristHex(),ref.zobristHex());
}
for(const fen of [undefined,'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1','4k3/P7/8/3pP3/8/8/8/4K3 w - d6 17 42','k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1']){
 const ref=new Board(fen),b=Board96.fromFen(fen),words=new Set(ref.legalMoves());
 for(let w=0;w<65536;w++)assert.equal(b.isLegal(w),words.has(w)||(w===65535&&!ref.inCheck()),ref.toFen()+' '+w);
 assert.equal(b.perft(3),ref.perft(3));
}
const start=Board96.fromFen(),bytes=start.toBinary();
for(const [i,v] of [[70,2],[73,1],[79,1],[78,2],[64,255],[71,128],[72,64],[76,0],[80,255],[88,1],[48,1]]){
 const bad=bytes.slice();bad[i]=v;assert.throws(()=>Board96.fromBinary(bad),'corruption '+i);
}
assert.throws(()=>Board96.fromBinary(bytes.subarray(1)));
for(const side of ['w','b']){
 const b=Board96.fromFen('4k3/8/8/8/8/8/8/4K3 '+side+' - - 65535 65535'),prior=b.clone();
 for(const word of [...b.legalMoves(),65535]){b.makeMove(word,prior);assert.equal(b.halfmove,65535);assert.equal(b.fullmove,65535);b.unmakeMove(prior);}
}
console.log({vectors:rows.length,plies,sanCount,exhaustive:4*65536});
// Unaligned little-endian moves2 and atomic rejection of malformed streams.
const replayWords=new Uint16Array([start.parseUci('e2e4')]);
const raw=new Uint8Array(3);new DataView(raw.buffer).setUint16(1,replayWords[0],true);
assert.equal(Board96.fromMoves2Checked(raw.subarray(1)).toFen(),Board96.fromMoves2Checked(replayWords).toFen());
assert.throws(()=>Board96.fromMoves2Checked(raw));
const owned=start.toBinary();owned.fill(0);assert.equal(hex(start.toBinary()),hex(bytes));
// Public checked replay reports the first illegal ply, not merely failure.
assert.throws(()=>Board96.fromMoves2Checked(Uint16Array.of(0x070c,0x070c)),/ply 2/);
const pass=Board96.fromFen(),beforePass=pass.toBinary(),passUndo=pass.clone();
pass.makeMove(65535,passUndo);
assert.equal(pass.toFen(),'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 1 2');
pass.unmakeMove(passUndo);assert.deepEqual(pass.toBinary(),beforePass);
for(const fen of [
 '4k3/8/8/8/8/8/8/4K3 w K - 0 1',
 '4k3/8/8/8/8/8/8/4K3 w - e6 0 1',
 '4k3/8/8/8/8/8/8/4K2K w - - 0 1',
 '4k3/8/8/8/8/8/8/P3K3 w - - 0 1',
 '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',
 '4k3/8/8/8/8/8/8/4K3 w - - 65536 1',
])assert.throws(()=>Board96.fromFen(fen),fen);
const repeat=Board96.fromFen(),prior=repeat.clone();
for(const uci of ['g1f3','g8f6','f3g1','f6g8'])assert(repeat.play(repeat.parseUci(uci)));
assert(repeat.equalsForRepetition(prior));
const pinned=Board96.fromFen('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
assert(pinned.equalsForRepetition(Board96.fromFen('k3r3/8/8/3pP3/8/8/8/4K3 w - - 0 1')));
const publicNative=await import('gigachess/native96');
assert.equal(publicNative.Color.White,1);
assert.equal(publicNative.Color.Black,0);
assert.equal(publicNative.Role.King,5);
assert.equal(publicNative.Board.fromFen().turn,publicNative.Color.White);

// Direct typed setup projection is a checked, cache-deriving boundary.
// This lets compatibility adapters and editors import masks without FEN.
function fieldsOf(b){
 const bitboards=new Uint32Array(16);b.readBitboardsInto(bitboards);
 return {bitboards,turn:b.turn,castleRooks:[0,1,2,3].map(i=>b.castleRookSquare(i)),epSquare:b.epSquare,halfmove:b.halfmove,fullmove:b.fullmove,isChess960:b.isChess960};
}
for(const row of rows){
 const [kind,fen,word]=row.split('\t'),b=Board96.fromFen(fen);
 for(const state of [b,Board96.fromMoves2Checked(Uint16Array.of(parseInt(word,16)),fen)]){
  const f=fieldsOf(state),result=Board96.fromFields(f);
  assert.deepEqual(result.toBinary(),state.toBinary(),kind+' fields');
  f.bitboards.fill(0);assert.deepEqual(result.toBinary(),state.toBinary(),kind+' ownership');
  assert.deepEqual(result.checkersMask(),state.checkersMask());
 }
}
const fields=fieldsOf(start);
for(const change of [
 {bitboards:new Uint32Array(15)}, {turn:2}, {halfmove:-1}, {fullmove:0},
 {halfmove:65536}, {epSquare:64}, {isChess960:1}, {castleRooks:[7,0,63,64]},
 {castleRooks:[7,0,63,57]}, {bitboards:new Uint32Array(16)},
])assert.throws(()=>Board96.fromFields({...fields,...change}));
assert.equal(start.roleAt(1.5),-1);
assert.throws(()=>start.readBitboardsInto(new Uint32Array(17)));
const amb=Board96.fromFen('4k3/8/8/8/8/8/8/1N1NK3 w - - 0 1');
const ambiguous=amb.parseSanResult('Nc3');
assert.equal(ambiguous.ok,false);assert.equal(ambiguous.code,'san/ambiguous');assert.equal(ambiguous.candidates.length,2);
assert.equal(amb.parseSanResult('Nc8').code,'san/noLegalMove');
assert.equal(amb.parseSanResult('Nbc3').ok,true);
const visited=[],outer=new Uint16Array(256),inner=new Uint16Array(256);
const n=start.forEachLegalMoveInto(outer,word=>{visited.push(word);assert.equal(start.forEachLegalMoveInto(inner,()=>{}),20);});
assert.equal(n,20);assert.deepEqual(visited,[...start.legalMoves()]);

// Canonical scanner and whitespace/EPD path have identical full-state output.
for(const row of rows){
 const fen=row.split("\t")[1],b=Board96.fromFen(fen);
 for(const f of [fen.replaceAll(" ","\t")," "+fen+" ",fen.replaceAll(" ","  "),fen.replaceAll(" ","\u00a0")])
  assert.deepEqual(Board96.fromFen(f).toBinary(),b.toBinary());
 const fields=fen.split(" ");
 assert.equal(Board96.fromFen(fields.slice(0,4).join(" ")).fullmove,1);
 assert.equal(Board96.fromFen(fields.slice(0,5).join(" ")+" ").fullmove,1);
}
assert.equal(Board96.fromFen(undefined,true).isChess960,true);
assert.equal(Board96.fromMoves2Checked(new Uint16Array(),undefined,true).isChess960,true);
