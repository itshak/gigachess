import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Board,ensureZobristLoaded,ensureMagicTablesLoaded,calculateZobrist,packMove} from '../dist/reference/legacy.js';
import {tryCompactReplay} from '../dist/reference/compactReplay.js';
import {realCorpus} from '../bench/compact-core/real-corpus.mjs';

const fields=['white','black','pawn','knight','bishop','rook','queen','king','occupied','promoted'];
function snap(b){
  return {masks:Object.fromEntries(fields.map(f=>[f,{...b[f]}])),fen:b.toFen(),
    castling:{...b.castling,white:[...b.castling.white],black:[...b.castling.black]},
    mask:b.castlingMask,kingSq:[...b.kingSq],checkers:{...b.checkers},hash:b.zobrist(),
    clocks:[b.halfmoves,b.fullmoves],turn:b.turn,ep:b.epSquare,isChess960:b.isChess960};
}
function reference(words,fen,checked=false,chess960=false){
  const b=Board.fromFen(fen??new Board().toFen(),chess960?{chess960:true}:undefined);
  for(let i=0;i<words.length;i++){
    if(checked&&!b._isLegalReplayWord(words[i]))throw new Error('moves2: illegal move at ply '+(i+1));
    b._makeMoveCore(words[i],true,false);
  }
  return b;
}
function equal(words,fen,checked=false,chess960=false){
  const expected=reference(words,fen,checked,chess960);
  const result=(checked?Board.fromMoves2Checked:Board.fromMoves2)(words,fen,chess960);
  assert.deepEqual(snap(result),snap(expected));
  return result;
}
const shortPrefix=Uint16Array.from([packMove(12,28),packMove(52,36),packMove(6,21),packMove(57,42),packMove(5,33),packMove(48,40),packMove(33,24),packMove(62,45)]);
const prefix=Uint16Array.from([...shortPrefix,...new Uint16Array(24).fill(65535)]);
// Cold and late-load behavior: compact dispatch must not require tables.
const cold=equal(prefix,undefined,true);
const probe=new Board();
assert.equal(tryCompactReplay(probe,prefix,true),false);
await Promise.all([ensureZobristLoaded(),ensureMagicTablesLoaded()]);
assert.deepEqual(cold.zobrist(),calculateZobrist(cold));
const b=new Board(),aliases=fields.map(f=>b[f]);
assert(tryCompactReplay(b,prefix,true));
assert.deepEqual(snap(b),snap(reference(prefix,undefined,true)));
for(let i=0;i<fields.length;i++)assert.equal(b[fields[i]],aliases[i]);
const independent=Board.fromMoves2(prefix),other=Board.fromMoves2(prefix);
independent.pawn.lo=0;
assert.notEqual(independent.pawn.lo,other.pawn.lo);

// Validate raw signed bitboard values, caches and exact field state, not
// only FEN or normalized Position. Compare many prefixes, including small
// fallback and long compact paths.
const corpus=await realCorpus(),games=corpus.games;
let seed=0x8ce12cd9;
for(let g=0;g<64;g++){
  const b=new Board(),words=[];
  for(let i=0;i<120;i++){
    const m=b.legalMoves();if(!m.length)break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const word=m[seed%m.length];words.push(word);b.makeMove(word);
  }
  games.push(Uint16Array.from(words));
}
let comparisons=0,active=0;
for(const words of games){
  for(const checked of [false,true]){
    for(const n of new Set([0,1,8,15,16,31,32,Math.floor(words.length/2),words.length])){
      if(n>words.length)continue;
      const p=words.subarray(0,n);equal(p,undefined,checked);comparisons++;
      if(n>=(checked?16:32)){const root=new Board();assert(tryCompactReplay(root,p,checked));active++;}
    }
  }
}
for(const n of [16,32,40]){
  const words=new Uint16Array(n).fill(65535);
  for(const fen of [
    '4k3/8/8/8/8/8/4P3/4K3 w - - 65530 65530',
    '4k3/8/8/8/8/8/4P3/4K3 w - - 100000 4294967297',
    '4k3/8/8/8/8/8/4P3/4K3 w KQ - 0 1',
    '4k3/8/8/8/8/8/4P3/4K3 w - d6 0 1',
    '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
  ])for(const checked of [false,true])equal(words,fen,checked);
}
// Direct production kernel on shared special moves, independent of the
// public short-stream threshold. Rejects unsupported 960 without mutation.
const fixtures=readFileSync(new URL('./data/replay-state-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#'));
let specialDispatch=0;
for(const row of fixtures){
  const [kind,fen,,hex]=row.split('\t'),chess960=kind==='960',word=parseInt(hex,16);
  for(const checked of [false,true]){
    const b=Board.fromFen(fen,chess960?{chess960:true}:undefined),before=snap(b),words=Uint16Array.of(word);
    if(tryCompactReplay(b,words,checked)){
      assert(!chess960);
      assert.deepEqual(snap(b),snap(reference(words,fen,checked,chess960)));
      specialDispatch++;
    }else assert.deepEqual(snap(b),before);
  }
}
assert(specialDispatch>=30);
const exhaustiveFens=[
  undefined,
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '4k3/P7/8/3pP3/8/8/8/4K3 w - d6 17 42',
  '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1',
  'k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
  'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1',
  '4k3/8/8/8/1b6/8/4r3/4K3 w - - 0 1',
  '4k3/8/8/8/8/8/7p/4K3 b - - 0 1',
];
let exhaustive=0,exhaustiveAccepted=0;
for(const fen of exhaustiveFens){
  const ref=new Board(fen),words=new Uint16Array(1);
  let root=new Board(fen);
  for(let w=0;w<65536;w++){
    words[0]=w;
    const accepted=tryCompactReplay(root,words,true);
    assert.equal(accepted,ref._isLegalReplayWord(w),ref.toFen()+' '+w.toString(16));
    if(accepted){
      assert.deepEqual(snap(root),snap(reference(words,fen,true)));
      root=new Board(fen);exhaustiveAccepted++;
    }
    exhaustive++;
  }
  assert.deepEqual(snap(root),snap(ref));
}
// Bytes: aligned and unaligned input, odd-length rejection and independence.
const le=new Uint8Array(prefix.length*2+1);
for(let i=0;i<prefix.length;i++){le[1+2*i]=prefix[i]&255;le[2+2*i]=prefix[i]>>>8;}
for(const checked of [false,true]){
  const replay=checked?Board.fromMoves2Checked:Board.fromMoves2;
  assert.deepEqual(snap(replay(le.subarray(1))),snap(reference(prefix,undefined,checked)));
  assert.deepEqual(snap(replay(le.slice(1))),snap(reference(prefix,undefined,checked)));
  assert.throws(()=>replay(le),/truncated/);
}
// Trusted replay historically accepts many structurally unusual words.
// Preserve its exact result/error, including wrong-color and own captures.
function outcome(fn){try{return {value:snap(fn())};}catch(e){return {error:e.message};}}
const tail=new Uint16Array(32);tail.set(prefix.subarray(0,31));
for(let i=0;i<4096;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  tail[31]=seed>>>16;
  assert.deepEqual(outcome(()=>Board.fromMoves2(tail)),outcome(()=>reference(tail)));
  assert.deepEqual(outcome(()=>Board.fromMoves2Checked(tail)),outcome(()=>reference(tail,undefined,true)));
}
// Check fallback atomicity on a late invalid word.
const fallback=new Board(),old=snap(fallback);
const bad=Uint16Array.from([...prefix,packMove(0,0)]);
assert.equal(tryCompactReplay(fallback,bad,true),false);assert.deepEqual(snap(fallback),old);
assert.throws(()=>Board.fromMoves2Checked(bad),/ply 33/);
console.log(JSON.stringify({games:games.length,comparisons,compactDispatch:active,malformedTailCases:4096*2,specialDispatch,exhaustive,exhaustiveAccepted}));
