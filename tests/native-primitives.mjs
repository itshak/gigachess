import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as g from "../dist/index.js";
import * as fast from "../dist/fast/index.js";
import * as core from "../dist/core.js";
const rows=name=>readFileSync(new URL("./data/"+name,import.meta.url),"utf8").trim().split(/\r?\n/).filter(r=>!r.startsWith("#")).map(r=>r.split("\t"));
const hex=x=>((BigInt(x.hi>>>0)<<32n)|BigInt(x.lo>>>0)).toString(16);
const mask=h=>{const n=BigInt("0x"+h);return {lo:Number(n&0xffffffffn),hi:Number(n>>32n)}};
const name=s=>s===undefined?"-":g.squareName(s);
const role=r=>r===undefined?"-":"PNBRQK"[r];
let events=0,geometries=0,comparisons=0,descendants=0;
for(const api of [g,fast,core]){
 for(const [fen,v,w,m,from,to,res,cs,cr,rf,rt] of rows("move-event-v1.tsv")){
  const b=api.Board96.fromFenWithVariant(fen,v),word=+w,e=api.moveEvent(b,word);
  assert(e,fen);assert.deepEqual(e,api.moveEventTrusted(b,word));assert.equal(e.encoded,word);assert.equal(e.side,b.turn);
  const a=e.action;
  assert.deepEqual(a.kind==="null"?Array(8).fill("-"):[role(a.mover.role),name(a.from),name(a.to),role(a.resultingRole),name(a.captured?.square),role(a.captured?.piece.role),name(a.castleRook?.from),name(a.castleRook?.to)],[m,from,to,res,cs,cr,rf,rt],fen);
  events++;
 }
 for(const [fen,target,color,removed,geo,legal,xray,orth,diag] of rows("native-geometry-v1.tsv")){
  const b=api.Board96.fromFen(fen),t=g.parseSquare(target),c=color==="w"?1:0;
  const p=api.absolutePins(b,c);
  assert.deepEqual([hex(api.geometricAttackers(b,t,c)),hex(api.legalCaptureOrigins(b,t)),hex(api.xrayAttackers(b,t,c,mask(removed))),hex(p.orthogonal),hex(p.diagonal)],[geo,legal,xray,orth,diag],fen);
  geometries++;
 }
}
assert.equal(g.moveEvent(g.Board96.fromFen(),-1),undefined);
assert.equal(g.moveEvent(g.Board96.fromFen(),0x5000),undefined);
assert.equal(g.moveEvent(g.Board96.fromFen("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1"),65535),undefined);
assert.equal(g.moveEvent(g.Board96.fromFen(),g.packMove(12,36)),undefined);
function independent(board, target, color, occ){
 let out=0n;
 const tf=target&7,tr=target>>>3;
 for(let from=0;from<64;from++){
  if(from===target||!(occ&(1n<<BigInt(from))))continue;
  const p=board.pieceAt(from);if(p?.color!==color)continue;
  const f=from&7,r=from>>>3,df=tf-f,dr=tr-r,af=Math.abs(df),ar=Math.abs(dr);
  let ok=false;
  if(p.role===0)ok=af===1&&dr===(color?1:-1);
  else if(p.role===1)ok=af*ar===2;
  else if(p.role===5)ok=Math.max(af,ar)===1;
  else if((p.role!==3&&af===ar)||(p.role!==2&&(!df||!dr))){
   ok=true;let x=f+Math.sign(df),y=r+Math.sign(dr);
   while(x!==tf||y!==tr){if(occ&(1n<<BigInt(y*8+x))){ok=false;break;}x+=Math.sign(df);y+=Math.sign(dr);}
  }
  if(ok)out|=1n<<BigInt(from);
 }
 return out.toString(16);
}
let seed=531801;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
function randomMask(){return (BigInt(rand())<<32n)|BigInt(rand());}
await g.ensureZobristLoaded();
for(let mode=0;mode<2;mode++){
 if(mode)await g.ensureMagicTablesLoaded();
 for(let game=0;game<12;game++){
  const board=g.Board96.fromFen(),history=[board.clone()];
  for(let ply=0;ply<80;ply++){
   const legal=board.legalMoves();if(!legal.length)break;
   const t=rand()%64, occ=BigInt("0x"+hex(board.occupiedMask())),hypo=(occ&randomMask())|(randomMask()&randomMask());
   for(const c of [0,1]){
    assert.equal(hex(g.geometricAttackers(board,t,c)),independent(board,t,c,occ));
    assert.equal(hex(g.attackersWithOccupancy(board,t,c,mask(hypo.toString(16)))),independent(board,t,c,hypo));
    comparisons+=2;
   }
   const word=legal[rand()%legal.length],e=g.moveEvent(board,word),old=board.clone();
   assert(e);board.playTrusted(word);
   const a=e.action;assert.equal(a.kind,"piece");
   assert.deepEqual(board.pieceAt(a.to),{role:a.resultingRole,color:e.side});
   if(a.captured&&a.captured.square!==a.to)assert.equal(board.pieceAt(a.captured.square),undefined);
   const expected=Array.from({length:64},(_,sq)=>old.pieceAt(sq));
   expected[a.from]=undefined;
   if(a.captured)expected[a.captured.square]=undefined;
   if(a.castleRook){expected[a.castleRook.from]=undefined;expected[a.castleRook.to]={role:3,color:e.side};}
   expected[a.to]={role:a.resultingRole,color:e.side};
   assert.deepEqual(Array.from({length:64},(_,sq)=>board.pieceAt(sq)),expected);
   events++;
   if(ply%8===0){
    const sig=g.ReachSignature.fromBoard(board);
    for(const ancestor of history){
     assert(!sig.unreachableFrom(ancestor));assert(!g.castlingRightsUnreachableFrom(board,ancestor));descendants++;
    }
    history.push(board.clone());
   }
  }
 }
}
const current=g.Board96.fromFen("7k/8/8/8/8/8/P7/KB6 w - - 0 1");
const target=g.Board96.fromFen("7k/8/8/8/8/8/8/KRN5 w - - 0 1");
assert(g.ReachSignature.fromBoard(target).unreachableFrom(current),"one pawn cannot fill rook and knight deficits");
const start=g.Board96.fromFen(),after=start.clone();after.playTrusted(after.parseSan("e4"));
assert(g.ReachSignature.fromBoard(start).unreachableFrom(after));
const rights=g.Board96.fromFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1");
const lost=g.Board96.fromFen("4k3/8/8/8/8/8/8/4K2R w - - 0 1");
assert(g.castlingRightsUnreachableFrom(rights,lost));
assert(!g.castlingRightsUnreachableFrom(rights,lost.withVariant("chess960")));
const r1=g.Board96.fromFenWithVariant("4k3/8/8/8/8/8/8/4K1RR w G - 0 1","chess960");
const r2=g.Board96.fromFenWithVariant("4k3/8/8/8/8/8/8/4K1RR w H - 0 1","chess960");
assert(g.castlingRightsUnreachableFrom(r1,r2));
const mutated=g.attacksFrom(0,1,1,{lo:0,hi:0});mutated.lo=0;
assert.notEqual(g.attacksFrom(0,1,1,{lo:0,hi:0}).lo,0);
console.log({events,geometries,independentAttackerComparisons:comparisons,descendants});

// All square pairs, independently constructed full lines and strictly-between masks.
for(let f=0;f<64;f++)for(let t=0;t<64;t++){
 const df=(t&7)-(f&7),dr=(t>>>3)-(f>>>3),aligned=f!==t&&(!df||!dr||Math.abs(df)===Math.abs(dr));
 let between=0n,line=0n;
 if(aligned){
  const dx=Math.sign(df),dy=Math.sign(dr);
  for(let x=(f&7)+dx,y=(f>>>3)+dy;x!==(t&7)||y!==(t>>>3);x+=dx,y+=dy)between|=1n<<BigInt(y*8+x);
  for(let sq=0;sq<64;sq++){
   const ax=(sq&7)-(f&7),ay=(sq>>>3)-(f>>>3);
   if(ax*dy===ay*dx)line|=1n<<BigInt(sq);
  }
 }
 assert.equal(hex(g.between(f,t)),between.toString(16));assert.equal(hex(g.line(f,t)),line.toString(16));
}
const pinBoard=g.Board96.fromFen("4r1k1/8/8/8/5p2/8/4N3/4K3 w - - 0 1");
assert.deepEqual(g.singleBlockerLines(pinBoard,4,0),[{slider:60,blocker:12,target:4}]);
assert.deepEqual(g.attackerCounts(pinBoard,29,1),[0,1,0,0,0,0]);
const discovery=g.Board96.fromFen("4k3/8/8/8/8/8/4B3/K3R3 w - - 0 1"),next=discovery.clone();
assert(next.play(next.parseSan("Bd3")));assert.equal(hex(g.newlyUncoveredCheckers(discovery,next,0)),"10");
assert.equal(hex(g.newlyUncoveredAttackers(discovery,next,60,1)),"10");
assert.equal(hex(g.defenders(discovery,18)),"0");
assert.equal(hex(g.xrayFrom(4,1,3,discovery.occupiedMask(),g.singleton(12))),"1010101010100000");
assert.throws(()=>g.line(-1,0),/square/);
assert.throws(()=>g.geometricAttackers(discovery,64,1),/square/);
console.log("8192 independent line/between comparisons and discovery/ownership witnesses passed");
