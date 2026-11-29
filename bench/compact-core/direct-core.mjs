// Experimental standard-chess full-state compact replay. Not an exported API.
// 104B payload, no per-mask JS views inside the hot kernel. Exact public Board
// snapshot at the boundary. Unsupported/noncanonical starts use reference.
import {Board} from '../../dist/reference/legacy.js';
import * as a from '../../dist/attacks.js';
import * as z from '../../dist/zobrist.js';
import {CASTLE_CLEAR_STD,CASTLING_RIGHTS_TABLE} from '../../dist/castling.js';
const fields=['pawn','knight','bishop','rook','queen','king','white','black'];
const P=0,N=2,B=4,R=6,Q=8,K=10,W=12,C=16,H=18,HALF=20,FULL=21,META=22,PROMOTED=24;
const lo=Int32Array.from({length:64},(_,s)=>s<32?1<<s:0);
const hi=Int32Array.from({length:64},(_,s)=>s>=32?1<<(s-32):0);
const rookRay=Array.from({length:64},(_,s)=>a.rookAttacks(s,{lo:0,hi:0}));
const bishopRay=Array.from({length:64},(_,s)=>a.bishopAttacks(s,{lo:0,hi:0}));
const meta=(side,rights,ep,wk,bk)=>side|(rights<<1)|((ep+1)<<5)|(wk<<12)|(bk<<18);
const king=(m,c)=>(m>>>(12+c*6))&63;
const epOf=m=>((m>>>5)&127)-1;
function roleAt(w,s){const h=s>>>5,b=1<<(s&31);if(!((w[W+h]|w[W+2+h])&b))return -1;for(let r=0;r<6;r++)if(w[r*2+h]&b)return r;return -1;}
function clear(w,idx,s){w[idx]&=~lo[s];w[idx+1]&=~hi[s];}
function put(w,idx,s){w[idx]|=lo[s];w[idx+1]|=hi[s];}
function move(w,idx,f,t){w[idx]^=lo[f]|lo[t];w[idx+1]^=hi[f]|hi[t];}
function epHashable(w,ep,side){if(ep<0)return false;const at=a.pawnAttacks(1-side,ep),c=W+side*2;return !!((at.lo&w[P]&w[c])|(at.hi&w[P+1]&w[c+1]));}
function refreshCheckers(w,guard){
  const m=w[META],side=m&1,ks=king(m,side),enemy=W+(1-side)*2;
  const el=w[enemy],eh=w[enemy+1],occ={lo:w[W]|w[W+2],hi:w[W+1]|w[W+3]};
  const p=a.pawnAttacks(side,ks),n=a.knightAttacks(ks),k=a.kingAttacks(ks);
  let l=p.lo&w[P]|n.lo&w[N]|k.lo&w[K],h=p.hi&w[P+1]|n.hi&w[N+1]|k.hi&w[K+1];
  const bl=(w[B]|w[Q])&el,bh=(w[B+1]|w[Q+1])&eh;
  const rl=(w[R]|w[Q])&el,rh=(w[R+1]|w[Q+1])&eh;
  if(!guard||((bl&bishopRay[ks].lo)|(bh&bishopRay[ks].hi))){const x=a.bishopAttacks(ks,occ);l|=x.lo&bl;h|=x.hi&bh;}
  if(!guard||((rl&rookRay[ks].lo)|(rh&rookRay[ks].hi))){const x=a.rookAttacks(ks,occ);l|=x.lo&rl;h|=x.hi&rh;}
  w[C]=l&el;w[C+1]=h&eh;
}
function xorKey(w,idx){w[H]^=z.keyLo[idx];w[H+1]^=z.keyHi[idx];}
function castleDelta(w,diff){if(diff&1){w[H]^=z.castleKeyLo[15];w[H+1]^=z.castleKeyHi[15];}if(diff&2){w[H]^=z.castleKeyLo[8];w[H+1]^=z.castleKeyHi[8];}if(diff&4){w[H]^=z.castleKeyLo[7];w[H+1]^=z.castleKeyHi[7];}if(diff&8){w[H]^=z.castleKeyLo[0];w[H+1]^=z.castleKeyHi[0];}}
export function encodeStandard(b){
  if(b.isChess960||!z.zobristTablesLoaded()||(b.castlingMask===undefined||b.castlingMask<0||b.castlingMask>15)||(b.epSquare!==null&&(!Number.isInteger(b.epSquare)||b.epSquare<0||b.epSquare>63))||!b.kingSq.every(x=>Number.isInteger(x)&&x>=0&&x<64)||![b.halfmoves,b.fullmoves].every(x=>Number.isInteger(x)&&x>=0&&x<0xffffffff))return null;
  // Compact core assumes a single king and disjoint, consistent masks.
  let sl=0,sh=0;
  for(const f of fields.slice(0,6)){if((sl&b[f].lo)|(sh&b[f].hi))return null;sl|=b[f].lo;sh|=b[f].hi;}
  if((b.white.lo&b.black.lo)|(b.white.hi&b.black.hi))return null;
  if((sl>>>0)!==(b.occupied.lo>>>0)||(sh>>>0)!==(b.occupied.hi>>>0)||(sl>>>0)!==((b.white.lo|b.black.lo)>>>0)||(sh>>>0)!==((b.white.hi|b.black.hi)>>>0))return null;
  for(let c=0;c<2;c++){const co=c?b.black:b.white,k=b.kingSq[c];if((b.king.lo&co.lo)!==lo[k]||(b.king.hi&co.hi)!==hi[k])return null;}
  // Noncanonical rights and permissive EP states use the full reference.
  for(let c=0;c<2;c++){
    const rank=c?56:0,co=c?b.black:b.white,rights=(b.castlingMask>>>(c*2))&3;
    if(rights&&b.kingSq[c]!==rank+4)return null;
    if((rights&1)&&!((co.lo&b.rook.lo&lo[rank+7])|(co.hi&b.rook.hi&hi[rank+7])))return null;
    if((rights&2)&&!((co.lo&b.rook.lo&lo[rank])|(co.hi&b.rook.hi&hi[rank])))return null;
  }
  if(b.epSquare!==null){
    const ep=b.epSquare,cap=ep+(b.turn?8:-8),enemy=b.turn?b.white:b.black;
    if((ep>>>3)!==(b.turn?2:5)||((b.occupied.lo&lo[ep])|(b.occupied.hi&hi[ep]))||
      !((enemy.lo&b.pawn.lo&lo[cap])|(enemy.hi&b.pawn.hi&hi[cap])))return null;
  }
  const w=new Uint32Array(26);
  for(let i=0;i<8;i++){w[i*2]=b[fields[i]].lo;w[i*2+1]=b[fields[i]].hi;}
  w[C]=b.checkers.lo;w[C+1]=b.checkers.hi;w[H]=b.zobristLo;w[H+1]=b.zobristHi;
  w[HALF]=b.halfmoves;w[FULL]=b.fullmoves;w[META]=meta(b.turn,b.castlingMask,b.epSquare??-1,...b.kingSq);
  w[PROMOTED]=b.promoted.lo;w[PROMOTED+1]=b.promoted.hi;return w;
}
export function decodeStandard(w){
  const b=new Board(),m=w[META];
  for(let i=0;i<8;i++){b[fields[i]].lo=w[i*2];b[fields[i]].hi=w[i*2+1];}
  b.occupied.lo=(w[W]|w[W+2])>>>0;b.occupied.hi=(w[W+1]|w[W+3])>>>0;
  b.promoted.lo=w[PROMOTED];b.promoted.hi=w[PROMOTED+1];b.checkers={lo:w[C],hi:w[C+1]};
  b._zobristLo=w[H];b._zobristHi=w[H+1];b.halfmoves=w[HALF];b.fullmoves=w[FULL];
  b.turn=m&1;b.castlingMask=(m>>>1)&15;b.castling=CASTLING_RIGHTS_TABLE[b.castlingMask];
  b.epSquare=epOf(m)<0?null:epOf(m);b.kingSq[0]=king(m,0);b.kingSq[1]=king(m,1);return b;
}
// Legal, trusted words only. Experimental callers validate input externally.
// Return false on clock overflow rather than silently narrowing.
export function playStandard(w,word,guard=false){
  const m=w[META],us=m&1,them=1-us,rights=(m>>>1)&15,ep=epOf(m),own=W+us*2,enemy=W+them*2;
  let wk=king(m,0),bk=king(m,1);
  if(w[HALF]===0xffffffff||w[FULL]===0xffffffff)return false;
  if(word===0xffff){
    if(w[C]|w[C+1])throw new Error('illegal null move');
    if(epHashable(w,ep,us))xorKey(w,z.IDX_EP+(ep&7));
    xorKey(w,z.IDX_SIDE);w[HALF]++;w[FULL]++;w[META]=meta(them,rights,-1,wk,bk);refreshCheckers(w,guard);return true;
  }
  const from=word&63,to=(word>>>6)&63,promo=word>>>12,role=roleAt(w,from);
  if(role<0||promo>4||from===to||!((w[own]&lo[from])|(w[own+1]&hi[from])))return false;
  if(epHashable(w,ep,us))xorKey(w,z.IDX_EP+(ep&7));
  const idx=role*2,rank=us?56:0;
  let castle=0;
  if(role===5&&from===rank+4){
    if((rights&(1<<(us*2)))&&(to===rank+7||to===rank+6))castle=1;
    else if((rights&(2<<(us*2)))&&(to===rank||to===rank+2))castle=-1;
  }
  let capture=-1,newEp=-1;
  xorKey(w,z.pieceKeyIdx(us,role,from));
  clear(w,PROMOTED,from);
  if(castle){
    const rf=rank+(castle>0?7:0),rt=rank+(castle>0?5:3),kt=rank+(castle>0?6:2);
    move(w,K,from,kt);move(w,R,rf,rt);move(w,own,from,kt);move(w,own,rf,rt);
    clear(w,PROMOTED,rf);
    xorKey(w,z.pieceKeyIdx(us,5,kt));xorKey(w,z.pieceKeyIdx(us,3,rf));xorKey(w,z.pieceKeyIdx(us,3,rt));
    if(us)bk=kt;else wk=kt;
  }else{
    const capSq=role===0&&to===ep&&(from&7)!==(to&7)?to+(us?8:-8):to;
    if((w[enemy]&lo[capSq])|(w[enemy+1]&hi[capSq])){
      capture=roleAt(w,capSq);
      clear(w,capture*2,capSq);clear(w,enemy,capSq);clear(w,PROMOTED,capSq);
      xorKey(w,z.pieceKeyIdx(them,capture,capSq));
    }
    if(promo){clear(w,idx,from);put(w,promo*2,to);}
    else move(w,idx,from,to);
    move(w,own,from,to);
    xorKey(w,z.pieceKeyIdx(us,promo||role,to));
    if(role===5){if(us)bk=to;else wk=to;}
    if(role===0&&Math.abs(to-from)===16)newEp=(from+to)>>1;
  }
  const newRights=rights&CASTLE_CLEAR_STD[from]&CASTLE_CLEAR_STD[to];
  castleDelta(w,rights^newRights);
  if(epHashable(w,newEp,them))xorKey(w,z.IDX_EP+(newEp&7));
  xorKey(w,z.IDX_SIDE);
  w[HALF]=role===0||capture>=0?0:w[HALF]+1;w[FULL]+=us;
  w[META]=meta(them,newRights,newEp,wk,bk);
  refreshCheckers(w,guard);return true;
}
export function replayStandard(words,fen,guard=false,isChess960=false){
  const b=isChess960?Board.fromFen(fen,{chess960:true}):new Board(fen),w=encodeStandard(b);
  if(!w)return Board.fromMoves2(words,fen,isChess960);
  for(let i=0;i<words.length;i++)if(!playStandard(w,words[i],guard))return Board.fromMoves2(words,fen,isChess960);
  return decodeStandard(w);
}

// Targeted compact legality without constructing a Position or Move.
// The root is canonical standard chess; unsupported inputs fall back.
function hit(bb,s){return ((bb.lo&lo[s])|(bb.hi&hi[s]))!==0;}
function attackedAfter(w,ks,attacker,occ,removed=-1){
  const e=W+attacker*2,el=w[e]&~(lo[removed]||0),eh=w[e+1]&~(hi[removed]||0);
  const p=a.pawnAttacks(1-attacker,ks),n=a.knightAttacks(ks),k=a.kingAttacks(ks);
  if((el&(p.lo&w[P]|n.lo&w[N]|k.lo&w[K]))|(eh&(p.hi&w[P+1]|n.hi&w[N+1]|k.hi&w[K+1])))return true;
  const bl=el&(w[B]|w[Q]),bh=eh&(w[B+1]|w[Q+1]),rl=el&(w[R]|w[Q]),rh=eh&(w[R+1]|w[Q+1]);
  if((bl&bishopRay[ks].lo)|(bh&bishopRay[ks].hi)){
    const x=a.bishopAttacks(ks,occ);if((x.lo&bl)|(x.hi&bh))return true;
  }
  if((rl&rookRay[ks].lo)|(rh&rookRay[ks].hi)){
    const x=a.rookAttacks(ks,occ);if((x.lo&rl)|(x.hi&rh))return true;
  }
  return false;
}
export function legalStandard(w,word,fast=false){
  const m=w[META],us=m&1,them=1-us,own=W+us*2,enemy=W+them*2;
  if(word===65535)return !(w[C]|w[C+1]);
  const from=word&63,to=(word>>>6)&63,promo=word>>>12;
  if(from===to||promo>4||!((w[own]&lo[from])|(w[own+1]&hi[from])))return false;
  const role=roleAt(w,from),ks=king(m,us);
  if(role<0||((promo!==0)!==(role===0&&(to>>>3)===(us?0:7))))return false;
  const occ={lo:w[W]|w[W+2],hi:w[W+1]|w[W+3]},rank=us?56:0,rights=(m>>>1)&15;
  if(role===5&&from===rank+4){
    const dir=to===rank+6||to===rank+7?1:to===rank+2||to===rank?-1:0;
    if(dir&&(rights&(1<<(us*2+(dir<0?1:0))))){
      const rf=rank+(dir>0?7:0),mid=from+dir,kt=from+2*dir;
      if(((w[own]&w[R]&lo[rf])|(w[own+1]&w[R+1]&hi[rf]))){
        if(w[C]|w[C+1])return false;
        if(hit(occ,mid)||hit(occ,kt)||(dir<0&&hit(occ,rank+1)))return false;
        const o={lo:occ.lo&~lo[from],hi:occ.hi&~hi[from]};
        return !attackedAfter(w,mid,them,o)&&!attackedAfter(w,kt,them,o);
      }
    }
  }
  if((w[own]&lo[to])|(w[own+1]&hi[to]))return false;
  if((w[enemy]&w[K]&lo[to])|(w[enemy+1]&w[K+1]&hi[to]))return false;
  let removed=to,ep=false;
  if(role===0){
    const step=us?-8:8;
    if((from&7)===(to&7)){
      if(hit(occ,to))return false;
      if(to-from!==step){
        if(to-from!==2*step||(from>>>3)!==(us?6:1)||hit(occ,from+step))return false;
      }
    }else{
      if(!hit(a.pawnAttacks(us,from),to))return false;
      if(!hit(occ,to)){
        if(to!==epOf(m))return false;
        removed=to-step;ep=true;
        if(!((w[enemy]&w[P]&lo[removed])|(w[enemy+1]&w[P+1]&hi[removed])))return false;
      }
    }
  }else{
    const at=role===1?a.knightAttacks(from):role===2?a.bishopAttacks(from,occ):role===3?a.rookAttacks(from,occ):role===4?a.queenAttacks(from,occ):a.kingAttacks(from);
    if(!hit(at,to))return false;
  }
  // An unchecked, nonaligned origin cannot expose a slider check; all
  // other attack types are unchanged. EP removes a second square.
  if(fast&&role!==5&&!ep&&!(w[C]|w[C+1])){
    const i=(ks<<6)|from;
    if(!(a.LINE_RAY_LO[i]|a.LINE_RAY_HI[i]))return true;
  }
  const after={lo:(occ.lo&~(lo[from]|lo[removed]))|lo[to],hi:(occ.hi&~(hi[from]|hi[removed]))|hi[to]};
  return !attackedAfter(w,role===5?to:ks,them,after,removed);
}
export function replayChecked(words,fen,fast=false,isChess960=false){
  const b=isChess960?Board.fromFen(fen,{chess960:true}):new Board(fen),w=encodeStandard(b);
  if(!w)return Board.fromMoves2Checked(words,fen,isChess960);
  // Root validity beyond mask partition: kings and pawns must be in legal
  // geometry and the side not to move must not be checked.
  const m=w[META],other=1-(m&1);
  if((w[P]&255)||(w[P+1]&0xff000000)||attackedAfter(w,king(m,other),m&1,{lo:w[W]|w[W+2],hi:w[W+1]|w[W+3]}))return Board.fromMoves2Checked(words,fen,isChess960);
  for(let i=0;i<words.length;i++){
    if(!legalStandard(w,words[i],fast))throw new Error('moves2: illegal move at ply '+(i+1));
    if(!playStandard(w,words[i],true))return Board.fromMoves2Checked(words,fen,isChess960);
  }
  return decodeStandard(w);
}
