// MIT GigaChess. Exact target-local exchange on temporary split32 masks.
import type {Board96,NativeColor} from "./nativeBoard96.js";
import {moveEventTrusted} from "./moveEvent.js";
import * as a from "./attacks.js";
import * as s from "./squareSet.js";
import type {SquareSet} from "./squareSet.js";
import type {Color as LegacyColor} from "./types.js";

export type ExchangeMode="legal"|"geometric";
export interface MaterialValues {readonly pawn:number;readonly knight:number;readonly bishop:number;readonly rook:number;readonly queen:number}
export const DEFAULT_MATERIAL_VALUES:MaterialValues=Object.freeze({pawn:100,knight:320,bishop:330,rook:500,queen:900});
const promotions=[4,3,2,1];
const LIMIT=4500000;
function parameters(values:MaterialValues,mode:ExchangeMode):number[]{
  if(mode!=="legal"&&mode!=="geometric")throw Error("SEE mode");
  const v=[values.pawn,values.knight,values.bishop,values.rook,values.queen,0];
  if(v.some(n=>!Number.isInteger(n)||n<0||n>65535))throw Error("SEE material values");
  return v;
}
const opposite=(c:NativeColor)=>(1-c) as NativeColor;
function attackers(w:Uint32Array,t:number,c:NativeColor):SquareSet{
  const occ={lo:w[12]|w[14],hi:w[13]|w[15]},i=12+2*c;
  const p=a.pawnAttacks(c as LegacyColor,t),n=a.knightAttacks(t),k=a.kingAttacks(t);
  const dl=(w[4]|w[8])&w[i],dh=(w[5]|w[9])&w[i+1],rl=(w[6]|w[8])&w[i],rh=(w[7]|w[9])&w[i+1];
  let l=(p.lo&w[0])|(n.lo&w[2])|(k.lo&w[10]),h=(p.hi&w[1])|(n.hi&w[3])|(k.hi&w[11]);
  if((dl&a.emptyBishopRays[t].lo)|(dh&a.emptyBishopRays[t].hi)){const x=a.bishopAttacks(t,occ);l|=x.lo&dl;h|=x.hi&dh;}
  if((rl&a.emptyRookRays[t].lo)|(rh&a.emptyRookRays[t].hi)){const x=a.rookAttacks(t,occ);l|=x.lo&rl;h|=x.hi&rh;}
  return {lo:(l&w[i])>>>0,hi:(h&w[i+1])>>>0};
}
function capture(w:Uint32Array,from:number,to:number,victimSquare:number,side:NativeColor,role:number,victim:number,result:number):void{
  const f=from>>>5,t=to>>>5,v=victimSquare>>>5,fb=1<<(from&31),tb=1<<(to&31),vb=1<<(victimSquare&31);
  w[role*2+f]&=~fb;w[victim*2+v]&=~vb;
  w[12+2*side+f]&=~fb;w[12+2*opposite(side)+v]&=~vb;
  w[2*result+t]|=tb;w[12+2*side+t]|=tb;
}
function safe(w:Uint32Array,c:NativeColor):boolean{
  const i=12+2*c,ks={lo:(w[10]&w[i])>>>0,hi:(w[11]&w[i+1])>>>0};
  const king=s.first(ks);
  return king!==undefined&&s.popcount(ks)===1&&s.isEmpty(attackers(w,king,opposite(c)));
}
function reply(w:Uint32Array,target:number,side:NativeColor,victim:number,v:number[],mode:ExchangeMode,alpha:number,beta:number):number{
  if(victim===5||beta<=0)return 0;
  let best=0;alpha=Math.max(alpha,0);
  const origins=attackers(w,target,side);
  if(s.isEmpty(origins))return 0;
  // Reuse one child per recursion level; no public Board or cache escapes.
  const child=new Uint32Array(16);
  for(let role=0;role<6;role++){
    const candidates={lo:origins.lo&w[role*2],hi:origins.hi&w[role*2+1]};
    for(const from of s.iter(candidates)){
      const outcomes=role===0&&(target<8||target>=56)?promotions:[role];
      for(const result of outcomes){
        const gain=v[victim]+v[result]-v[role];
        if(gain<=alpha)continue;
        child.set(w);capture(child,from,target,target,side,role,victim,result);
        if((mode==="legal"||role===5)&&!safe(child,side))continue;
        const score=gain-reply(child,target,opposite(side),result,v,mode,gain-beta,gain-alpha);
        best=Math.max(best,score);alpha=Math.max(alpha,score);
        if(alpha>=beta)return best;
      }
    }
  }
  return best;
}
interface InitialCapture {w:Uint32Array;side:NativeColor;target:number;result:number;gain:number}
function prepare(board:Board96,word:number,v:number[],mode:ExchangeMode):InitialCapture|undefined{
  const event=moveEventTrusted(board,word);
  if(!event||event.action.kind!=="piece")return undefined;
  const x=event.action,side=event.side;
  if(!x.captured||x.castleRook)return undefined;
  if(mode==="legal"){if(!board.isLegal(word))return undefined;}
  else if(!s.has(board.attackersTo(x.to,side),x.from))return undefined;
  const w=new Uint32Array(16);board.readBitboardsInto(w);
  capture(w,x.from,x.to,x.captured.square,side,x.mover.role,x.captured.piece.role,x.resultingRole);
  if((mode==="legal"||x.mover.role===5)&&!safe(w,side))return undefined;
  return {w,side,target:x.to,result:x.resultingRole,gain:v[x.captured.piece.role]+v[x.resultingRole]-v[x.mover.role]};
}
function exact(c:InitialCapture,v:number[],mode:ExchangeMode):number{
  return c.gain-reply(c.w,c.target,opposite(c.side),c.result,v,mode,-LIMIT,LIMIT);
}
function threshold(c:InitialCapture,v:number[],mode:ExchangeMode,n:number):boolean{
  const bound=c.gain-n;
  if(bound<0)return false;
  if(bound>=LIMIT)return true;
  return reply(c.w,c.target,opposite(c.side),c.result,v,mode,bound,bound+1)<=bound;
}
function checkThreshold(n:number):void{if(!Number.isSafeInteger(n))throw Error("SEE threshold must be a safe integer");}
/** Forced initial capture followed by optimal optional recaptures. */
export function evaluateSee(board:Board96,word:number,values:MaterialValues=DEFAULT_MATERIAL_VALUES,mode:ExchangeMode="legal"):number|undefined{
  const v=parameters(values,mode),c=prepare(board,word,v,mode);return c?exact(c,v,mode):undefined;
}
export function evaluateSeeAtLeast(board:Board96,word:number,n:number,values:MaterialValues=DEFAULT_MATERIAL_VALUES,mode:ExchangeMode="legal"):boolean|undefined{
  checkThreshold(n);const v=parameters(values,mode),c=prepare(board,word,v,mode);return c?threshold(c,v,mode,n):undefined;
}
function* squareWords(board:Board96,t:number):Iterable<number>{
  if(!Number.isInteger(t)||t<0||t>63)throw Error("Board96 square");
  const p=board.pieceAt(t),side=board.turn;
  if(p?(p.color===side||p.role===5):board.epSquare!==t)return;
  let origins=board.attackersTo(t,side);
  if(!p)origins=s.and(origins,board.roleMask(0));
  for(const from of s.iter(origins)){
    for(const promo of board.roleAt(from)===0&&(t<8||t>=56)?promotions:[0])yield from|(t<<6)|(promo<<12);
  }
}
export function evaluateSquareSee(board:Board96,t:number,values:MaterialValues=DEFAULT_MATERIAL_VALUES,mode:ExchangeMode="legal"):number|undefined{
  const v=parameters(values,mode);let best:number|undefined;
  for(const word of squareWords(board,t)){const c=prepare(board,word,v,mode);if(c){const n=exact(c,v,mode);best=best===undefined?n:Math.max(best,n);}}
  return best;
}
export function evaluateSquareSeeAtLeast(board:Board96,t:number,n:number,values:MaterialValues=DEFAULT_MATERIAL_VALUES,mode:ExchangeMode="legal"):boolean|undefined{
  checkThreshold(n);const v=parameters(values,mode);let out:boolean|undefined;
  for(const word of squareWords(board,t)){const c=prepare(board,word,v,mode);if(c){if(threshold(c,v,mode,n))return true;out=false;}}
  return out;
}
