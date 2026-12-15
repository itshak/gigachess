// MIT GigaChess. Release witness inventory, exact shared Rust portable fixtures
// and independent chessops legality for all single-rook Chess960 file pairs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as g from '../dist/index.js';
import {Chess as Adapter} from '../dist/chessjs.js';
import {Chess as Facade,parseFen as facadeFen} from '../dist/chessops/index.js';
import {Chess as Peer} from 'chessops/chess';
import {parseFen as peerFen} from 'chessops/fen';
await Promise.all([g.ensureZobristLoaded(),g.ensureMagicTablesLoaded()]);
const rows=n=>readFileSync(new URL('./data/'+n,import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#')).map(x=>x.split('\t'));
for(const [id,f,t,p,h] of rows('moves2-v1.tsv')){
 const w=Number.parseInt(h,16);assert.equal(g.packMove(+f,+t,+p),w,id);
 assert.equal(g.packOf(g.packedToMoves(Uint8Array.of(w&255,w>>>8))[0]),w,id);
}
for(const [id,variant,fen,hash,repetition] of rows('position-keys-v1.tsv')){
 const b=g.Board.fromFenWithVariant(fen,variant==='960'?'chess960':'standard');
 assert.equal(b.zobristHex(),hash,id);assert.equal(b.repetitionKeyHex(),repetition,id);
 assert.deepEqual(g.Board.fromBinary(b.toBinary()).toBinary(),b.toBinary(),id);
}
const rank=a=>a.join('').replace(/\.+/g,s=>String(s.length));
function fenOf(a,side,right){return Array.from({length:8},(_,r)=>rank(a.slice((7-r)*8,(8-r)*8))).join('/')+' '+side+' '+right+' - 0 1';}
let roots=0,allowed=0,denied=0,skips=0,pairCount=0;const witness={plain:0,initial:0,other:0};
for(const side of ['w','b'])for(let k=0;k<8;k++)for(let r=0;r<8;r++){
 if(k===r)continue;
 pairCount++;const home=side==='w'?0:56,opp=56-home,word=g.packMove(home+k,home+r),king=side==='w'?'K':'k',rook=side==='w'?'R':'r',enemyKing=side==='w'?'k':'K';
 const letter=String.fromCharCode((side==='w'?65:97)+r),san=r>k?'O-O':'O-O-O';
 // No threat, then each opposite rank-2 rook/knight/bishop file plus
 // each home-rank enemy rook file. Invalid root positions are excluded.
 const threats=[null];
 for(let f=0;f<8;f++)for(const role of ['r','n','b'])threats.push([side==='w'?8+f:48+f,side==='w'?role:role.toUpperCase()]);
 for(let f=0;f<8;f++)if(f!==k&&f!==r)threats.push([home+f,side==='w'?'r':'R']);
 for(const threat of threats){
  let a=Array(64).fill('.');a[home+k]=king;a[home+r]=rook;a[opp+((r+3)%8)]=enemyKing;if(threat)a[threat[0]]=threat[1];
  const fen=fenOf(a,side,letter);
  let b;try{b=g.Board.fromFenWithVariant(fen,'chess960');}catch{skips++;continue;}
  const peer=Peer.fromSetup(peerFen(fen).unwrap()).unwrap(),move={from:home+k,to:home+r},ok=peer.isLegal(move);
  roots++;if(ok)allowed++;else denied++;
  witness[threat?(b.inCheck()?'initial':'other'):'plain']++;
  assert.equal(b.isLegal(word),ok,fen);assert.equal(b.legalMoves().includes(word),ok,fen);
  assert.equal(b.perft(1),[...peer.allDests().values()].reduce((n,x)=>n+x.size(),0),fen);
  assert.equal(b.parseSan(san),ok?word:null,fen);
  const fac=Facade.fromSetup({...facadeFen(fen).unwrap(),variant:'chess960'}).unwrap();
  assert.equal(fac.isLegal(move),ok,fen);
  const words=Uint16Array.of(word),old=b.toBinary(),c=b.clone();
  assert.equal(c.play(word),ok,fen);
  const runners=[
   ()=>g.Board.fromMoves2Checked(words,fen,true),
   ()=>g.Board.admitReplay(words,fen,'chess960').endPosition(),
   ()=>g.Board.prepareReplayStart(fen,'chess960').admit(words).endPosition(),
   ()=>g.Board.scanChecked(words,()=>{}, {fen,variant:'chess960'}).board,
   ()=>Adapter.fromMoves2(words,fen,'chess960').boardInstance
  ];
  if(ok){
   for(const run of runners)assert.deepEqual(run().toBinary(),c.toBinary(),fen);
   assert.match(g.moves2ToSanMovetext(fen,words,'*','chess960'),/O-O/);
   assert.deepEqual(g.parseMovetextToMoves2(fen,(side==='w'?'1.':'1...')+san.replaceAll('O','0')+'$1{ok}*','chess960'),Uint8Array.of(word&255,word>>>8));
   const undo=b.clone();b.makeMove(word,undo);assert.deepEqual(b.toBinary(),c.toBinary());b.unmakeMove(undo);assert.deepEqual(b.toBinary(),old);
  }else{
   assert.deepEqual(c.toBinary(),old,fen);
   for(const run of runners)assert.throws(run,fen);
   assert.throws(()=>g.moves2ToSanMovetext(fen,words,'*','chess960'),fen);
  }
 }
}
assert.equal(pairCount,112);assert(allowed>0&&denied>0&&witness.initial>0&&witness.other>0);
// Strict binary and fields import share the native playable validation.
function fields(b){const bitboards=new Uint32Array(16);b.readBitboardsInto(bitboards);return {bitboards,turn:b.turn,castleRooks:[0,1,2,3].map(i=>b.castleRookSquare(i)),epSquare:b.epSquare,halfmove:b.halfmove,fullmove:b.fullmove,isChess960:b.isChess960};}
let invalidEp=0;
for(const [fen,ep] of [['k7/8/8/6P1/8/8/8/7K w - - 0 1',45],['k7/8/8/5nP1/8/8/8/7K w - - 0 1',45],['k7/8/8/5PP1/8/8/8/7K w - - 0 1',45],['k7/8/5n2/5pP1/8/8/8/7K w - - 0 1',45],['k7/8/8/5pP1/8/8/8/7K w - - 0 1',21]]){
 const b=g.Board.fromFen(fen),bytes=b.toBinary();bytes[72]=ep;
 assert.throws(()=>g.Board.fromFields({...fields(b),epSquare:ep}),/EnPassant/);
 assert.throws(()=>g.Board.fromBinary(bytes),/EnPassant/);invalidEp++;
}
let rightsChecks=0;
for(const [fen,rook,idx] of [
 ['4k3/8/8/8/8/8/4K2R/8 w - - 0 1',15,0],
 ['8/4k2r/8/8/8/8/8/4K3 b - - 0 1',55,2]
]){
 const b=g.Board.fromFen(fen),f=fields(b),bytes=b.toBinary();
 f.castleRooks[idx]=rook;bytes[66+idx]=rook;bytes[71]|=1<<idx;bytes[78]=1;
 assert.throws(()=>g.Board.fromFields({...f,isChess960:true}),/Castling/);
 assert.throws(()=>g.Board.fromBinary(bytes),/Castling/);
 rightsChecks+=2;
}
for(const fen of [
 '8/4k3/8/8/8/8/8/4K2R w K - 0 1',
 '4k2r/8/8/8/8/8/4K3/8 b k - 0 1'
])for(const variant of ['standard','chess960']){
 const b=g.Board.fromFenWithVariant(fen,variant);
 assert.deepEqual(g.Board.fromFields(fields(b)).toBinary(),b.toBinary());
 assert.deepEqual(g.Board.fromBinary(b.toBinary()).toBinary(),b.toBinary());
 rightsChecks+=2;
}
for(const fen of [
 'k7/8/8/5p2/8/8/8/7K w - f6 0 1',
 'k7/8/8/5pP1/8/8/8/7K w - f6 0 1',
 'k7/8/8/4KPpr/8/8/8/8 w - g6 0 1'
]){
 const b=g.Board.fromFen(fen);
 assert.deepEqual(g.Board.fromFields(fields(b)).toBinary(),b.toBinary());
 assert.deepEqual(g.Board.fromBinary(b.toBinary()).toBinary(),b.toBinary());
}
console.log({sharedMoves:rows('moves2-v1.tsv').length,sharedKeys:rows('position-keys-v1.tsv').length,pairCount,roots,allowed,denied,skips,witness,invalidEp,rightsChecks});
