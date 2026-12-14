import assert from "node:assert/strict";
import {Board96, packMove, ensureZobristLoaded, moves2ToSanMovetext} from "../dist/index.js";
import {Chess as Oracle} from "chessops/chess";
import {parseFen as oracleFen} from "chessops/fen";
await ensureZobristLoaded();
const invalid=[
 "k7/8/8/6P1/8/8/8/7K w - f6 0 1",
 "k7/8/8/5nP1/8/8/8/7K w - f6 0 1",
 "k7/8/8/5PP1/8/8/8/7K w - f6 0 1",
 "k7/8/5n2/5pP1/8/8/8/7K w - f6 0 1",
 "k7/8/8/5pP1/8/8/8/7K w - f3 0 1",
 "4k3/8/8/8/8/8/4K2R/8 w H - 0 1",
 "8/4k2r/8/8/8/8/8/4K3 b h - 0 1",
];
for(const fen of invalid)assert.throws(()=>Board96.fromFen(fen),fen);
const blocked=[
 ["7k/8/8/8/8/8/8/RK5r w A - 0 1",packMove(1,0),"O-O-O"],
 ["rk5R/8/8/8/8/8/8/7K b a - 0 1",packMove(57,56),"O-O-O"],
];
for(const [fen,word,san] of blocked){
 const b=Board96.fromFenWithVariant(fen,"chess960");
 const peer=Oracle.fromSetup(oracleFen(fen).unwrap()).unwrap();
 const from=word&63,to=(word>>>6)&63,old=b.toBinary();
 assert(b.inCheck());assert(!peer.isLegal({from,to}));
 assert(!b.isLegal(word));assert(!b.legalMoves().includes(word));assert.equal(b.parseSan(san),null);
 assert(!b.play(word));assert.deepEqual(b.toBinary(),old);
 assert.throws(()=>Board96.fromMoves2Checked(Uint16Array.of(word),fen,true));
 assert.throws(()=>moves2ToSanMovetext(fen,Uint16Array.of(word),"*","chess960"));
}
const ep=Board96.fromFen("k7/8/8/5p2/8/8/8/7K w - f6 0 1");
assert.equal(ep.epSquare,45);assert(!ep.hasLegalEp());
const pin=Board96.fromFen("k7/8/8/4KPpr/8/8/8/8 w - g6 0 1");
assert(!pin.hasLegalEp());
assert(pin.equalsForRepetition(Board96.fromFen("k7/8/8/4KPpr/8/8/8/8 w - - 0 1")));
let checked=0;
const samples=[Board96.fromFen().toFen(),...blocked.map(v=>v[0]),
 "k7/8/8/5pP1/8/8/8/7K w - f6 0 1",
 "1r5k/P7/8/8/8/8/8/7K w - - 0 1",
 "7k/8/8/8/8/8/8/2RKR3 w Q - 0 1",
 "4k3/8/8/8/8/8/4r3/4K3 w - - 0 1"];
for(const fen of samples){
 const b=Board96.fromFen(fen),peer=Oracle.fromSetup(oracleFen(fen).unwrap()).unwrap();
 const expected=new Set();
 for(const [from,dests] of peer.allDests())for(const to of dests){
  const promo=peer.board.get(from).role==="pawn"&&(to<8||to>=56);
  for(const code of promo?[1,2,3,4]:[0])expected.add(packMove(from,to,code));
 }
 if(!peer.isCheck())expected.add(65535);
 for(let word=0;word<65536;word++){assert.equal(b.isLegal(word),expected.has(word),fen+" word "+word);checked++;}
}
console.log({reviewWitnesses:blocked.length,invalidFens:invalid.length,exhaustiveWordChecks:checked});
