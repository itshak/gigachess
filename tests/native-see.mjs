import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as g from "../dist/index.js";
import * as fast from "../dist/fast/index.js";
import * as core from "../dist/core.js";
const rows=readFileSync(new URL("./data/native-geometry-see-v1.tsv",import.meta.url),"utf8").trim().split(/\r?\n/).filter(x=>!x.startsWith("#")).map(x=>x.split("\t"));
let fixtures=0,exactChecks=0,thresholdChecks=0,squareChecks=0;
for(const api of [g,fast,core]){
 for(const [fen,word,legal,geometric] of rows){
  const b=api.Board96.fromFen(fen);
  for(const [mode,text] of [["legal",legal],["geometric",geometric]]){
   const expected=text==="none"?undefined:+text;
   assert.equal(api.evaluateSee(b,+word,undefined,mode),expected,fen);
   for(const threshold of [-10000000,-1000,0,100,720,1300,10000000]){
    assert.equal(api.evaluateSeeAtLeast(b,+word,threshold,undefined,mode),expected===undefined?undefined:expected>=threshold);
    thresholdChecks++;
   }
   fixtures++;
  }
 }
}
// Independent exhaustive array oracle, no production attacks or alpha-beta.
// A piece is {role,color}; the only state transition is a target capture.
function attacks(pos,f,t){
 if(f===t)return false;
 const p=pos[f];if(!p)return false;
 const x=f&7,y=f>>>3,dx=(t&7)-x,dy=(t>>>3)-y,ax=Math.abs(dx),ay=Math.abs(dy);
 if(p.role===0)return ax===1&&dy===(p.color?1:-1);
 if(p.role===1)return ax*ay===2;
 if(p.role===5)return Math.max(ax,ay)===1;
 if(!((p.role!==3&&ax===ay)||(p.role!==2&&(!dx||!dy))))return false;
 for(let i=x+Math.sign(dx),j=y+Math.sign(dy);i!==(t&7)||j!==(t>>>3);i+=Math.sign(dx),j+=Math.sign(dy))if(pos[j*8+i])return false;
 return true;
}
function safe(pos,c){
 const k=pos.findIndex(p=>p?.role===5&&p.color===c);
 return k>=0&&!pos.some((p,f)=>p?.color===1-c&&attacks(pos,f,k));
}
function apply(pos,f,t,vs,result){
 const next=pos.slice(),p=next[f];
 next[f]=undefined;next[vs]=undefined;next[t]={role:result,color:p.color};return next;
}
function outcomes(role,t){return role===0&&(t<8||t>=56)?[1,2,3,4]:[role];}
function bruteReply(pos,t,side,v,mode){
 const victim=pos[t];if(!victim||victim.role===5)return 0;
 let best=0;
 for(let f=0;f<64;f++){
  const p=pos[f];if(p?.color!==side||!attacks(pos,f,t))continue;
  for(const result of outcomes(p.role,t)){
   const next=apply(pos,f,t,t,result);
   if((mode==="legal"||p.role===5)&&!safe(next,side))continue;
   best=Math.max(best,v[victim.role]+v[result]-v[p.role]-bruteReply(next,t,1-side,v,mode));
  }
 }
 return best;
}
function brute(board,pos,word,v,mode){
 if(!Number.isInteger(word)||word<0||word>=65535)return undefined;
 const f=word&63,t=(word>>>6)&63,promo=word>>>12,p=pos[f],side=board.turn;
 if(!p||p.color!==side||!attacks(pos,f,t)||promo>4||(!promo!==!(p.role===0&&(t<8||t>=56))))return undefined;
 let vs=t,victim=pos[t];
 if(!victim&&p.role===0&&board.epSquare===t){vs=t+(side?-8:8);victim=pos[vs];}
 if(!victim||victim.color===side||victim.role===5)return undefined;
 const result=promo||p.role,next=apply(pos,f,t,vs,result);
 if((mode==="legal"||p.role===5)&&!safe(next,side))return undefined;
 return v[victim.role]+v[result]-v[p.role]-bruteReply(next,t,1-side,v,mode);
}
let seed=734293;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
const material=[g.DEFAULT_MATERIAL_VALUES,{pawn:0,knight:600,bishop:50,rook:100,queen:300},{pawn:65535,knight:0,bishop:65535,rook:1,queen:65535}];
function verify(board,all){
 const pos=Array.from({length:64},(_,i)=>board.pieceAt(i));
 const targets=new Map();
 for(let f=0;f<64;f++)if(pos[f]?.color===board.turn)for(let t=0;t<64;t++){
  if(!attacks(pos,f,t)||!(pos[t]?.color===1-board.turn||board.epSquare===t))continue;
  const words=targets.get(t)??[];
  for(const r of outcomes(pos[f].role,t))words.push(f|(t<<6)|((r===pos[f].role?0:r)<<12));
  targets.set(t,words);
 }
 for(const [t,words] of targets)for(const mode of ["legal","geometric"])for(const val of all?material:[material[0]]){
  const v=[val.pawn,val.knight,val.bishop,val.rook,val.queen,0];
  let best;
  for(const word of words){
   const expected=brute(board,pos,word,v,mode),actual=g.evaluateSee(board,word,val,mode);
   assert.equal(actual,expected,board.toFen()+" "+word+" "+mode);exactChecks++;
   if(expected!==undefined)best=best===undefined?expected:Math.max(best,expected);
   for(const n of expected===undefined?[0]:[expected-1,expected,expected+1,-10000000,10000000]){
    assert.equal(g.evaluateSeeAtLeast(board,word,n,val,mode),expected===undefined?undefined:expected>=n);thresholdChecks++;
   }
  }
  assert.equal(g.evaluateSquareSee(board,t,val,mode),best);squareChecks++;
  for(const n of best===undefined?[0]:[best-1,best,best+1]){
   assert.equal(g.evaluateSquareSeeAtLeast(board,t,n,val,mode),best===undefined?undefined:best>=n);thresholdChecks++;
  }
 }
}
for(const [fen] of rows)verify(g.Board96.fromFen(fen),true);
for(const fen of [
 "4k3/8/3q4/2p1p3/3R4/2N1B3/8/4K3 w - - 0 1",
 "4k3/8/8/8/3r4/2P1P3/3Q4/4K3 b - - 0 1",
 "2r4k/1P1P4/2n5/8/8/8/8/4K3 w - - 0 1"
])verify(g.Board96.fromFen(fen),true);
for(let warmed=0;warmed<2;warmed++){
 if(warmed)await g.ensureMagicTablesLoaded();
 for(let game=0;game<10;game++){
  const b=g.Board96.fromFen();
  for(let ply=0;ply<48;ply++){
   const moves=b.legalMoves();if(!moves.length)break;
   if(ply%3===0)verify(b,false);
   b.playTrusted(moves[rand()%moves.length]);
  }
 }
}
assert.throws(()=>g.evaluateSee(g.Board96.fromFen(),0,{...material[0],pawn:-1}),/material/);
assert.throws(()=>g.evaluateSquareSee(g.Board96.fromFen(),64),/square/);
assert.throws(()=>g.evaluateSeeAtLeast(g.Board96.fromFen(),0,NaN),/threshold/);
console.log({fixtures,exactChecks,thresholdChecks,squareChecks});
