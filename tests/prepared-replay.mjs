import assert from "node:assert/strict";
import {Board96,ensureMagicTablesLoaded,ensureZobristLoaded,moveEvent,INITIAL_FEN} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
const {games}=await realCorpus(),standard=Board96.prepareReplayStart();
assert(Object.isFrozen(standard));
const snapshot=standard.startPosition();snapshot.playTrusted(snapshot.parseSan("e4"));
assert.equal(standard.startPosition().toFen(),INITIAL_FEN);
let plies=0,records=0;
function verify(start,words){
 const b=start.startPosition(),events=[undefined],states=[b.toBinary()];
 for(const word of words){events.push(moveEvent(b,word));assert(b.play(word));states.push(b.toBinary());}
 const input=words.slice(),r=start.admit(input);input.fill(65535);
 assert.deepEqual(r.endPosition().toBinary(),states.at(-1));
 const scanned=r.scan((p,e,i)=>{assert.deepEqual(p.toBinary(),states[i]);assert.deepEqual(e,events[i]);});
 assert.deepEqual(scanned.board.toBinary(),states.at(-1));
 r.scanKeys((i,w,l,h,cl,ch)=>{const v=new DataView(states[i].buffer,states[i].byteOffset);assert.equal(l,v.getUint32(80,true));assert.equal(h,v.getUint32(84,true));assert.equal(cl,v.getUint32(88,true));assert.equal(ch,v.getUint32(92,true));});
 const partial=r.scan((_,__,i)=>i<3);assert.deepEqual(partial.board.toBinary(),states[Math.min(3,words.length)]);
 records++;plies+=words.length;
}
for(const g of games){verify(standard,g);const b=standard.startPosition(),n=Math.min(12,g.length);for(let i=0;i<n;i++)b.playTrusted(g[i]);verify(Board96.prepareReplayStart(b.toFen()),g.subarray(n));}
function* backranks(){
 for(const b1 of [0,2,4,6])for(const b2 of [1,3,5,7])for(let q=0;q<8;q++){
  if(q===b1||q===b2)continue;
  const left=Array.from({length:8},(_,i)=>i).filter(i=>i!==b1&&i!==b2&&i!==q);
  for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){
   const row=Array(8).fill("");row[b1]=row[b2]="B";row[q]="Q";row[left[i]]=row[left[j]]="N";
   const rem=left.filter((_,k)=>k!==i&&k!==j);row[rem[0]]="R";row[rem[1]]="K";row[rem[2]]="R";yield row.join("");
  }
 }
}
let layouts=0,seed=0x78aa1179;
function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;}
for(const row of backranks()){
 const rights=[...row].flatMap((c,i)=>c==="R"?[String.fromCharCode(65+i)]:[]).join("");
 const fen=row.toLowerCase()+"/pppppppp/8/8/8/8/PPPPPPPP/"+row+" w "+rights+rights.toLowerCase()+" - 0 1";
 const start=Board96.prepareReplayStart(fen,"chess960"),b=start.startPosition(),words=[];
 for(let i=0;i<64;i++){const legal=b.legalMoves();if(!legal.length)break;const word=legal[rand(legal.length)];words.push(word);b.playTrusted(word);}
 verify(start,Uint16Array.from(words));layouts++;
}
assert.equal(layouts,960);
assert.throws(()=>standard.admit(Uint16Array.of(0)),/ply 1/);
assert.throws(()=>standard.admit(new Uint8Array(new SharedArrayBuffer(2))),/unstable/);
assert.throws(()=>Board96.prepareReplayStart(INITIAL_FEN,"invalid"),/Variant/);
const independent=Board96.prepareReplayStart("4k3/8/8/8/8/8/8/4K3 w - - 0 1","chess960");
assert.equal(independent.admit(new Uint16Array()).endPosition().variant,"chess960");
console.log({records,plies,layouts});
