import { assertStableMoves2 } from "./packedMove.js";
import { moveEventTrusted, type MoveEvent } from "./moveEvent.js";
// MIT GigaChess. Direct full-state Board96 candidate; Rust v0.2.0 wire order.
// Direct native FEN, moves, legal generation and notation; no legacy Board
// materialization. Shared helpers operate on primitive split32 bitboards.
import * as a from "./attacks.js";
import * as z from "./zobrist.js";
import { Color } from "./types.js";
import { popcountParts, type SquareSet } from "./squareSet.js";
import { CASTLE_PATH_LO, CASTLE_PATH_HI } from "./castling.js";
import { nativeMovesInto } from "./nativeMovegen96.js";
import { compactPerft96 } from "./perftCompact.js";

export const BOARD96_SIZE=96;
export const BOARD96_VERSION=1;
export const NativeColor = { Black: 0, White: 1 } as const;
export type NativeColor = (typeof NativeColor)[keyof typeof NativeColor];
/** Direct setup boundary. Eight split32 masks in Board96 order:
 * P,N,B,R,Q,K,Black,White (lo,hi pairs). No caller-provided caches.
 * Rook coordinates in WK,WQ,BK,BQ order, undefined for absent rights.
 */
export interface Board96Fields {
  readonly bitboards: Uint32Array;
  readonly turn: NativeColor;
  readonly castleRooks: readonly [number | undefined, number | undefined, number | undefined, number | undefined];
  readonly epSquare: number | null;
  readonly halfmove: number;
  readonly fullmove: number;
  readonly isChess960: boolean;
}
const P=0,N=2,B=4,R=6,Q=8,K=10,O=12,H=20,C=22;
const rightsClear=new Uint8Array(64).fill(15);
rightsClear[0]=13;rightsClear[4]=12;rightsClear[7]=14;rightsClear[56]=7;rightsClear[60]=3;rightsClear[63]=11;
const lo=Int32Array.from({length:64},(_,s)=>s<32?1<<s:0);
const hi=Int32Array.from({length:64},(_,s)=>s>=32?1<<(s-32):0);
const alg=(s:number)=>String.fromCharCode(97+(s&7),49+(s>>>3));
const nativeLE=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
function byte(w:Uint32Array,i:number):number{return (w[i>>>2]>>>((i&3)*8))&255;}
function setByte(w:Uint32Array,i:number,n:number):void{const j=i>>>2,shift=(i&3)*8;w[j]=(w[j]&~(255<<shift))|(n<<shift);}
const startWords=Uint32Array.of(0x0000ff00,0x00ff0000,0x42,0x42000000,0x24,0x24000000,0x81,0x81000000,8,0x08000000,16,0x10000000,0,0xffff0000,0xffff,0,0x0007043c,0x0f01383f,255,1,0x1691fc9c,0x463b9618,0,0);
export const INITIAL_FEN="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const minClock=(n:number)=>Math.min(65535,n);
const legacyColor=(c:number)=>(1-c) as Color;
const hit=(bb:SquareSet,s:number)=>!!((bb.lo&lo[s])|(bb.hi&hi[s]));
function roleAt(w:Uint32Array,s:number):number {
  const h=s>>>5,b=1<<(s&31);
  if(!((w[O+h]|w[O+2+h])&b))return -1;
  return w[P+h]&b?0:w[N+h]&b?1:w[B+h]&b?2:w[R+h]&b?3:w[Q+h]&b?4:5;
}
function clear(w:Uint32Array,i:number,s:number){w[i]&=~lo[s];w[i+1]&=~hi[s];}
function put(w:Uint32Array,i:number,s:number){w[i]|=lo[s];w[i+1]|=hi[s];}
function move(w:Uint32Array,i:number,f:number,t:number){w[i]^=lo[f]|lo[t];w[i+1]^=hi[f]|hi[t];}
function occ(w:Uint32Array):SquareSet{return {lo:w[O]|w[O+2],hi:w[O+1]|w[O+3]};}
function attackers(w:Uint32Array,ks:number,side:number,o:SquareSet,removed=-1):SquareSet {
  const e=O+side*2,el=w[e]&~(lo[removed]||0),eh=w[e+1]&~(hi[removed]||0);
  const p=a.pawnAttacks(side as Color,ks),n=a.knightAttacks(ks),k=a.kingAttacks(ks);
  let l=(p.lo&w[P])|(n.lo&w[N])|(k.lo&w[K]),h=(p.hi&w[P+1])|(n.hi&w[N+1])|(k.hi&w[K+1]);
  const bl=(w[B]|w[Q])&el,bh=(w[B+1]|w[Q+1])&eh,rl=(w[R]|w[Q])&el,rh=(w[R+1]|w[Q+1])&eh;
  if((bl&a.emptyBishopRays[ks].lo)|(bh&a.emptyBishopRays[ks].hi)){const x=a.bishopAttacks(ks,o);l|=x.lo&bl;h|=x.hi&bh;}
  if((rl&a.emptyRookRays[ks].lo)|(rh&a.emptyRookRays[ks].hi)){const x=a.rookAttacks(ks,o);l|=x.lo&rl;h|=x.hi&rh;}
  return {lo:(l&el)>>>0,hi:(h&eh)>>>0};
}
const attacked=(w:Uint32Array,ks:number,side:number,o:SquareSet,removed=-1)=>{const x=attackers(w,ks,side,o,removed);return !!(x.lo|x.hi);};
function epHashable(w:Uint32Array,ep:number,side:number){
  if(ep===255)return false;const p=a.pawnAttacks(side as Color,ep),c=O+2*side;
  return !!((p.lo&w[P]&w[c])|(p.hi&w[P+1]&w[c+1]));
}
function xorKey(w:Uint32Array,i:number){w[H]^=z.keyLo![i];w[H+1]^=z.keyHi![i];}
function xorPiece(w:Uint32Array,c:number,r:number,s:number){xorKey(w,(2*r+c)*64+s);}
function xorCastle(w:Uint32Array,i:number,r:number){const k=(i<2?8:0)|(r&7);w[H]^=z.castleKeyLo![k];w[H+1]^=z.castleKeyHi![k];}
function computeHash(w:Uint32Array,m:Uint32Array):SquareSet{
  let l=0,h=0;
  const kl=z.keyLo!,kh=z.keyHi!;
  for(let c=0;c<2;c++)for(let r=0;r<6;r++)for(let half=0;half<2;half++){
    let bits=w[r*2+half]&w[O+c*2+half];const base=(2*r+c)*64+32*half;
    while(bits){const idx=base+31-Math.clz32(bits&-bits);l^=kl[idx];h^=kh[idx];bits&=bits-1;}
  }
  const rights=byte(m,71),side=byte(m,70),ep=byte(m,72);
  for(let i=0;i<4;i++)if(rights&(1<<i)){const k=(i<2?8:0)|(byte(m,66+i)&7);l^=z.castleKeyLo![k];h^=z.castleKeyHi![k];}
  if(epHashable(w,ep,side)){l^=kl[z.IDX_EP+(ep&7)];h^=kh[z.IDX_EP+(ep&7)];}
  if(side){l^=kl[z.IDX_SIDE];h^=kh[z.IDX_SIDE];}
  return {lo:l>>>0,hi:h>>>0};
}
function castleIndex(m:Uint32Array,side:number,from:number,to:number):number{
  if(from!==byte(m,64+side))return -1;
  const base=side?0:2,rights=byte(m,71);
  for(let i=base;i<base+2;i++)if((rights&(1<<i))&&byte(m,66+i)===to)return i;
  return -1;
}
export function castleLegal(w:Uint32Array,m:Uint32Array,side:number,from:number,to:number,i:number):boolean{
  if(w[C]|w[C+1])return false;
  const rank=side?0:56,kt=rank+(i%2?2:6),rt=rank+(i%2?3:5),o=occ(w);
  if((from>>>3)!==(rank>>>3)||(to>>>3)!==(rank>>>3))return false;
  const path=(side?0:64)|((from&7)<<3)|(to&7);
  if((o.lo&CASTLE_PATH_LO[path])|(o.hi&CASTLE_PATH_HI[path]))return false;
  // Intermediate king squares: original rook remains until the final
  // simultaneous placement. At destination use both relocated pieces.
  const transit={lo:o.lo&~lo[from],hi:o.hi&~hi[from]};
  if(from!==kt){const step=kt>from?1:-1;for(let s=from+step;s!==kt;s+=step)if(attacked(w,s,1-side,transit))return false;}
  const final={lo:(o.lo&~(lo[from]|lo[to]))|lo[rt]|lo[kt],hi:(o.hi&~(hi[from]|hi[to]))|hi[rt]|hi[kt]};
  return !attacked(w,kt,1-side,final);
}
function legal(w:Uint32Array,m:Uint32Array,word:number,knownRole=-1):boolean{
  if(!Number.isInteger(word)||word<0||word>65535)return false;
  if(word===65535)return !(w[C]|w[C+1]);
  const side=byte(m,70),enemy=1-side,own=O+2*side,opp=O+2*enemy,from=word&63,to=(word>>>6)&63,promo=word>>>12;
  const half=from>>>5,mask=1<<(from&31);
  if(from===to||promo>4||!(w[own+half]&mask))return false;
  // The own-color mask has established occupancy, so avoid a second
  // occupied lookup when resolving the role for a checked move.
  const role=knownRole<0?(w[P+half]&mask?0:w[N+half]&mask?1:w[B+half]&mask?2:w[R+half]&mask?3:w[Q+half]&mask?4:5):knownRole,ks=byte(m,64+side);
  if(role<0||(promo!==0)!==(role===0&&(to>>>3)===(side?7:0)))return false;
  if(role===5){const i=castleIndex(m,side,from,to);if(i>=0)return castleLegal(w,m,side,from,to,i);}
  if((w[own]&lo[to])|(w[own+1]&hi[to])|(w[opp]&w[K]&lo[to])|(w[opp+1]&w[K+1]&hi[to]))return false;
  const o=occ(w);let removed=to,ep=false;
  if(role===0){
    const step=side?8:-8;
    if((from&7)===(to&7)){
      if(hit(o,to))return false;
      if(to-from!==step&&(to-from!==2*step||(from>>>3)!==(side?1:6)||hit(o,from+step)))return false;
    }else{
      if(!hit(a.pawnAttacks(legacyColor(side),from),to))return false;
      if(!hit(o,to)){
        if(to!==byte(m,72))return false;
        removed=to-step;ep=true;
        if(!((w[opp]&w[P]&lo[removed])|(w[opp+1]&w[P+1]&hi[removed])))return false;
      }
    }
  }else{
    const at=role===1?a.knightAttacks(from):role===2?a.bishopAttacks(from,o):role===3?a.rookAttacks(from,o):role===4?a.queenAttacks(from,o):a.kingAttacks(from);
    if(!hit(at,to))return false;
  }
  if(role!==5&&!ep&&!(w[C]|w[C+1])){const i=(ks<<6)|from;if(!(a.LINE_RAY_LO[i]|a.LINE_RAY_HI[i]))return true;}
  return !attacked(w,role===5?to:ks,enemy,{lo:(o.lo&~(lo[from]|lo[removed]))|lo[to],hi:(o.hi&~(hi[from]|hi[removed]))|hi[to]},removed);
}

const ownedMoveScratch96=new Uint16Array(256);
/** Explicit ruleset identity, independent of castling rights. */
export type Variant = "standard" | "chess960";
/** A validated, privately owned start/stream pair. No live internal views. */
export interface ValidatedReplay {
  readonly length: number;
  endPosition(): Board96;
  scan(observer: (position: Board96, event: MoveEvent | undefined, ply: number) => boolean | void,
       signal?: AbortSignal): ReplayScanResult;
  scan(projection:ReplayProjection,signal?:AbortSignal):ReplayScanResult;
  scanKeys(observer: (ply: number, word: number | undefined, hashLo: number, hashHi: number, checkersLo: number, checkersHi: number) => boolean | void,
           signal?: AbortSignal): ReplayScanResult;
}
/** Demand-specific scan; no cached Board escapes during projection.
 * Position workspace: 20 numeric words, 0..15 masks, 16..19 metadata,
 * not a byte wire format. Fixed ArrayBuffer; reused per callback. */
export type ReplayProjection =
  | {kind:"events";observer:(event:MoveEvent|undefined,ply:number)=>boolean|void}
  | {kind:"positions";out:Uint32Array;observer:(ply:number,word:number|undefined)=>boolean|void};
export interface ReplayScanResult {
  readonly completed: boolean;
  readonly visitedPlies: number;
  readonly board: Board96;
}
/** One exact privately owned and validated start, reusable across records. */
export interface PreparedReplayStart {
  startPosition():Board96;
  admit(input:Uint16Array|Uint8Array):ValidatedReplay;
}
export interface CheckedReplayOptions {
  readonly fen?: string;
  readonly variant?: Variant;
  /** Full validates even an unobserved suffix; prefix does not. */
  readonly scope?: "full" | "prefix";
  readonly signal?: AbortSignal;
}
export interface CheckedReplayResult extends ReplayScanResult {
  readonly validatedPlies: number;
}
function copyReplayWords(input:Uint16Array|Uint8Array,withFacts=false):Uint16Array{
  assertStableMoves2(input);
  const count=input.byteLength/2;
  // One private backing allocation for aligned words and certified fact bytes.
  const words=withFacts?new Uint16Array(new ArrayBuffer(count*3),0,count):new Uint16Array(count);
  if(input instanceof Uint16Array)words.set(input);
  else{const view=new DataView(input.buffer,input.byteOffset,input.byteLength);for(let i=0;i<words.length;i++)words[i]=view.getUint16(i*2,true);}
  return words;
}
/** Exact prevalidated event without inspecting or mutating a board. */
function certifiedEvent(word:number,fact:number,side:NativeColor):MoveEvent{
  if(word===65535)return {side,encoded:word,action:{kind:"null"}};
  const role=(fact&7) as 0|1|2|3|4|5,from=word&63,encodedTo=(word>>>6)&63,victim=(fact>>>3)&7;
  if(fact&64){
    const rank=from&56,kingSide=(encodedTo&7)>(from&7);
    return {side,encoded:word,action:{kind:"piece",mover:{role,color:side},from,to:rank+(kingSide?6:2),resultingRole:5,castleRook:{from:encodedTo,to:rank+(kingSide?5:3)}}};
  }
  const capture=victim===7?undefined:{square:(fact&128)?encodedTo+(side?-8:8):encodedTo,piece:{role:victim as 0|1|2|3|4|5,color:(1-side) as NativeColor}};
  return {side,encoded:word,action:{kind:"piece",mover:{role,color:side},from,to:encodedTo,resultingRole:((word>>>12)||role) as 0|1|2|3|4|5,...(capture?{captured:capture}:{})}};
}
function checkCancelled(signal?: AbortSignal): void {
  if(signal?.aborted)throw signal.reason ?? Error("Replay aborted");
}

export class Board96 {
  private readonly words: Uint32Array;
  private hashReady=false;
  private constructor(source?:Uint32Array){
    this.words=source?new Uint32Array(source):new Uint32Array(24);
  }
  static fromFen(fen=INITIAL_FEN,chess960=false):Board96{
    const b=new Board96(),w=b.words;
    if(fen===INITIAL_FEN){w.set(startWords);if(chess960)w[19]|=0x10000;b.hashReady=true;return b;}
    // Avoid allocating a split array on ordinary ASCII six-field FENs.
    // Other whitespace and four/five-field EPD use the exact generic grammar.
    let placement:string,turn:string,castling:string,ep:string,half:string,full:string;
    const p1=fen.indexOf(" "),p2=p1+2,p3=fen.indexOf(" ",p2+1),p4=fen.indexOf(" ",p3+1),p5=fen.indexOf(" ",p4+1);
    if(p1>0&&!/[^!-~ ]/.test(fen)&&p3>p2+1&&p4>p3+1&&p5>p4+1&&p5+1<fen.length&&fen.charCodeAt(p2)===32&&fen.indexOf(" ",p5+1)<0){
      placement=fen.slice(0,p1);turn=fen[p1+1];castling=fen.slice(p2+1,p3);ep=fen.slice(p3+1,p4);half=fen.slice(p4+1,p5);full=fen.slice(p5+1);
    }else{
      const fields=fen.trim().split(/\s+/);
      if(fields.length<4||fields.length>6)throw Error("Board96 FEN fields");
      [placement,turn,castling,ep,half="0",full="1"]=fields;
    }
    if(turn!=="w"&&turn!=="b")throw Error("Board96 Turn");
    if(!/^\d+$/.test(half)||!/^\d+$/.test(full)||+half>65535||+full<1||+full>65535)throw Error("Board96 clocks");
    let rank=7,file=0,hashLo=0,hashHi=0;
    const hashing=z.zobristTablesLoaded(),kl=z.keyLo!,kh=z.keyHi!;
    let wl=0,wh=0,bl=0,bh=0,pl=0,ph=0,nl=0,nh=0,il=0,ih=0,rl=0,rh=0,ql=0,qh=0,kll=0,khi=0,bk=255,wk=255;
    for(let i=0;i<placement.length;i++){
      const ch=placement.charCodeAt(i);
      if(ch===47){if(file!==8||rank===0)throw Error("Board96 FEN rank");rank--;file=0;continue;}
      if(ch>=49&&ch<=56){file+=ch-48;if(file>8)throw Error("Board96 FEN rank");continue;}
      if(file>=8)throw Error("Board96 FEN piece");
      const sq=rank*8+file++,c=ch<97?1:0,bit=1<<(sq&31);
      let role:number;
      if(sq>=32){
        switch(ch|32){
          case 112:ph|=bit;role=0;break;case 110:nh|=bit;role=1;break;
          case 98:ih|=bit;role=2;break;case 114:rh|=bit;role=3;break;
          case 113:qh|=bit;role=4;break;case 107:khi|=bit;role=5;if(c)wk=sq;else bk=sq;break;
          default:throw Error("Board96 FEN piece");
        }
        if(c)wh|=bit;else bh|=bit;
      }else{
        switch(ch|32){
          case 112:pl|=bit;role=0;break;case 110:nl|=bit;role=1;break;
          case 98:il|=bit;role=2;break;case 114:rl|=bit;role=3;break;
          case 113:ql|=bit;role=4;break;case 107:kll|=bit;role=5;if(c)wk=sq;else bk=sq;break;
          default:throw Error("Board96 FEN piece");
        }
        if(c)wl|=bit;else bl|=bit;
      }
      if(hashing){const idx=(2*role+c)*64+sq;hashLo^=kl[idx];hashHi^=kh[idx];}
    }
    if(rank!==0||file!==8)throw Error("Board96 FEN rank");
    w[P]=pl;w[P+1]=ph;w[N]=nl;w[N+1]=nh;w[B]=il;w[B+1]=ih;w[R]=rl;w[R+1]=rh;w[Q]=ql;w[Q+1]=qh;w[K]=kll;w[K+1]=khi;
    w[O]=bl;w[O+1]=bh;w[O+2]=wl;w[O+3]=wh;w[16]=bk|(wk<<8);
    setByte(w,70,turn==="w"?1:0);
    let rights=0,variant=false;
    if(castling!=="-")for(const ch of castling){
      const c=ch===ch.toUpperCase()?1:0,k=byte(w,64+c),base=c?0:56,lower=ch.toLowerCase();
      let rook=-1;
      if(lower==="k"||lower==="q"){
        const kingSide=lower==="k";
        const standardRook=base+(kingSide?7:0);
        if(byte(w,64)===60&&byte(w,65)===4&&/^[KQkq]+$/.test(castling)&&
           ((w[O+2*c]&w[R]&lo[standardRook])|(w[O+2*c+1]&w[R+1]&hi[standardRook]))){
          rook=standardRook;
        }else{
          const step=kingSide?-1:1;
          for(let f=kingSide?7:0;kingSide?f>(k&7):f<(k&7);f+=step){
            const sq=base+f;if((w[O+2*c]&w[R]&lo[sq])|(w[O+2*c+1]&w[R+1]&hi[sq])){rook=sq;break;}
          }
        }
      }else if(lower>="a"&&lower<="h")rook=base+lower.charCodeAt(0)-97;
      if(rook<0||rook===k)throw Error("Board96 Castling");
      const i=(c?0:2)+((rook&7)>(k&7)?0:1);
      if(rights&(1<<i))throw Error("Board96 Castling duplicate");
      rights|=1<<i;setByte(w,66+i,rook);
      if(hashing){const idx=(c?8:0)|(rook&7);hashLo^=z.castleKeyLo![idx];hashHi^=z.castleKeyHi![idx];}
      if(rook!==[7,0,63,56][i]||k!==base+4)variant=true;
    }
    if(rights&&(byte(w,64)!==60||byte(w,65)!==4))variant=true;
    let epsq=255;
    if(ep!=="-"){if(!/^[a-h][1-8]$/.test(ep))throw Error("Board96 EnPassant");epsq=(ep.charCodeAt(1)-49)*8+ep.charCodeAt(0)-97;}
    setByte(w,71,rights);w[18]=epsq|(+half<<16);w[19]=+full|(+Boolean(variant||chess960)<<16);
    // The scanner proves a disjoint complete partition, but all playable
    // metadata, king cardinality, pawn and reachability checks still apply.
    b.validate(false,true);
    const side=byte(w,70),x=attackers(w,byte(w,64+side),1-side,occ(w));
    w[C]=x.lo;w[C+1]=x.hi;
    if(hashing){
      if(epHashable(w,epsq,side)){hashLo^=kl[z.IDX_EP+(epsq&7)];hashHi^=kh[z.IDX_EP+(epsq&7)];}
      if(side){hashLo^=kl[z.IDX_SIDE];hashHi^=kh[z.IDX_SIDE];}
      w[H]=hashLo;w[H+1]=hashHi;b.hashReady=true;
    }
    return b;
  }
  /** Parse a playable FEN with authoritative variant identity.
   * Legacy fromFen(fen, chess960?) continues to infer nonstandard geometry.
   * FEN alone cannot retain a castling-free Chess960 identity.
   */
  static fromFenWithVariant(fen:string, variant:Variant):Board96{
    return Board96.fromFen(fen).withVariant(variant);
  }
  /** Return an independently owned, validated board with explicit variant.
   * No hash, moves2 or Board96 layout changes. Standard rejects incompatible
   * active rights, but does not require the inactive king to be on e1/e8.
   */
  withVariant(variant:Variant):Board96{
    if(variant!=="standard"&&variant!=="chess960")throw Error("Board96 Variant");
    const b=this.clone();
    setByte(b.words,78,variant==="chess960"?1:0);
    b.validate(false);
    return b;
  }
  get variant():Variant{return this.isChess960?"chess960":"standard";}
  /** Construct from owned logical setup values without FEN or wire serialization.
   * Checks the complete playable-position contract and derives kings/caches.
   * Empty and invalid editor setups must remain outside the playable Board.
   */
  static fromFields(fields: Board96Fields): Board96 {
    const {bitboards,turn,castleRooks,epSquare,halfmove,fullmove,isChess960}=fields;
    if(!(bitboards instanceof Uint32Array)||bitboards.length!==16)throw Error("Board96 Fields masks");
    if(turn!==0&&turn!==1)throw Error("Board96 Turn");
    if(typeof isChess960!=="boolean"||castleRooks.length!==4)throw Error("Board96 Fields metadata");
    if(!Number.isInteger(halfmove)||halfmove<0||halfmove>65535||!Number.isInteger(fullmove)||fullmove<1||fullmove>65535)throw Error("Board96 clocks");
    if(epSquare!==null&&(!Number.isInteger(epSquare)||epSquare<0||epSquare>63))throw Error("Board96 EnPassant");
    const b=new Board96(),w=b.words;w.set(bitboards);
    for(let c=0;c<2;c++){
      const l=w[K]&w[O+2*c],h=w[K+1]&w[O+2*c+1];
      if(popcountParts(l,h)!==1)throw Error("Board96 Kings");
      setByte(w,64+c,l?31-Math.clz32(l&-l):63-Math.clz32(h&-h));
    }
    let rights=0;
    for(let i=0;i<4;i++){
      const r=castleRooks[i];
      if(r===undefined)continue;
      if(!Number.isInteger(r)||r<0||r>63)throw Error("Board96 Castling");
      rights|=1<<i;setByte(w,66+i,r);
    }
    setByte(w,70,turn);setByte(w,71,rights);
    w[18]=(epSquare??255)|(halfmove<<16);w[19]=fullmove|(+isChess960<<16);
    b.validate(false);b.refresh();return b;
  }
  /** Caller-owned logical mask projection. Never exposes writable backing storage. */
  readBitboardsInto(out:Uint32Array):void{
    if(!(out instanceof Uint32Array)||out.length!==16)throw Error("Board96 Fields masks");
    for(let i=0;i<16;i++)out[i]=this.words[i];
  }
  checkersMask():SquareSet{return {lo:this.words[C],hi:this.words[C+1]};}
  private refresh(){
    const w=this.words,m=this.words,side=byte(m,70),x=attackers(w,byte(m,64+side),1-side,occ(w));
    w[C]=x.lo;w[C+1]=x.hi;
    if(z.zobristTablesLoaded()){const h=computeHash(w,m);w[H]=h.lo;w[H+1]=h.hi;this.hashReady=true;}
  }
  private ensureHash(){
    if(!this.hashReady&&!z.zobristTablesLoaded())throw Error("Board96 hash tables not loaded");
    if(!this.hashReady){const h=computeHash(this.words,this.words);this.words[H]=h.lo;this.words[H+1]=h.hi;this.hashReady=true;}
  }
  private validate(cache:boolean,partitionKnown=false){
    const w=this.words,m=this.words;let l=0,h=0;
    if(byte(m,73)||byte(m,79))throw Error("Board96 Reserved");
    const side=byte(m,70),rights=byte(m,71),ep=byte(m,72),variant=byte(m,78);
    if(side>1||variant>1||rights>15||(m[19]&65535)===0)throw Error("Board96 metadata");
    if(!partitionKnown){
    for(let r=0;r<12;r+=2){if((l&w[r])|(h&w[r+1]))throw Error("Board96 Masks");l|=w[r];h|=w[r+1];}
    if((w[O]&w[O+2])||(w[O+1]&w[O+3])||l!==(w[O]|w[O+2])||h!==(w[O+1]|w[O+3]))throw Error("Board96 Masks");
    }
    for(let c=0;c<2;c++){
      const k=byte(m,64+c),o=O+2*c;
      if(k>=64||(w[K]&w[o])!==lo[k]||(w[K+1]&w[o+1])!==hi[k])throw Error("Board96 Kings");
    }
    const bk=byte(m,64),wk=byte(m,65);
    if(hit(a.kingAttacks(bk),wk))throw Error("Board96 Kings");
    if((w[P]&255)||(w[P+1]&0xff000000))throw Error("Board96 Pawns");
    if(!rights){
      if((m[16]>>>16)||(m[17]&65535))throw Error("Board96 Castling");
    }else for(let i=0;i<4;i++){
      const r=byte(m,66+i),c=i<2?1:0,k=byte(m,64+c),rank=c?0:7,o=O+2*c;
      if(!(rights&(1<<i))){if(r!==0)throw Error("Board96 Castling");continue;}
      const standardRook=(i<2?0:56)+(i%2?0:7);
      if(r>=64||(r>>>3)!==rank||(k>>>3)!==rank||r===k||((r&7)>(k&7))!==(i%2===0)||!((w[o]&w[R]&lo[r])|(w[o+1]&w[R+1]&hi[r]))||(!variant&&(r!==standardRook||k!==rank*8+4)))throw Error("Board96 Castling");
    }
    const o=occ(w);
    if(ep!==255){
      const cap=ep+(side?-8:8),e=O+2*(1-side);
      if(ep>=64||(ep>>>3)!==(side?5:2)||hit(o,ep)||!((w[e]&w[P]&lo[cap])|(w[e+1]&w[P+1]&hi[cap])))throw Error("Board96 EnPassant");
    }
    if(attacked(w,byte(m,64+1-side),side,o))throw Error("Board96 Kings");
    if(cache){
      if(!z.zobristTablesLoaded())throw Error("Board96 hash tables not loaded");
      const x=attackers(w,byte(m,64+side),1-side,o),key=computeHash(w,m);
      if(w[C]!==x.lo||w[C+1]!==x.hi)throw Error("Board96 Checkers");
      if(w[H]!==key.lo||w[H+1]!==key.hi)throw Error("Board96 Hash");
    }
  }
  static fromBinary(bytes:Uint8Array):Board96{
    if(bytes.byteLength!==96)throw Error("Board96 Length");
    const b=new Board96();
    if(nativeLE)new Uint8Array(b.words.buffer).set(bytes);else {const view=new DataView(bytes.buffer,bytes.byteOffset,96);for(let i=0;i<24;i++)b.words[i]=view.getUint32(i*4,true);}
    b.validate(true);b.hashReady=true;return b;
  }
  encodeInto(out:Uint8Array):void{
    if(out.byteLength!==96)throw Error("Board96 Length");
    this.ensureHash();this.validate(true);if(nativeLE)out.set(new Uint8Array(this.words.buffer));else{const view=new DataView(out.buffer,out.byteOffset,96);for(let i=0;i<24;i++)view.setUint32(i*4,this.words[i],true);}
  }
  toBinary():Uint8Array{const b=new Uint8Array(96);this.encodeInto(b);return b;}
  /** Checked, transactional replacement; a failed parse leaves this board unchanged. */
  loadFen(fen:string,variant?:Variant):void{(variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant)).copyInto(this);}
  pieceAt(square:number):{role:0|1|2|3|4|5;color:NativeColor}|undefined{
    const color=this.colorAt(square);return color===undefined?undefined:{role:this.roleAt(square) as 0|1|2|3|4|5,color};
  }
  isSeventyFiveMoveDraw():boolean{return this.halfmove>=150;}
  clone():Board96{const b=new Board96(this.words);b.hashReady=this.hashReady;return b;}
  copyInto(target:Board96):void{target.words.set(this.words);target.hashReady=this.hashReady;}
  get turn():NativeColor{return byte(this.words,70) as NativeColor;}
  get castlingRights():number{return this.words[17]>>>24;}
  castleRookSquare(right:number):number|undefined{return Number.isInteger(right)&&right>=0&&right<4&&(this.castlingRights&(1<<right))?byte(this.words,66+right):undefined;}
  get epSquare():number|null{const ep=this.words[18]&255;return ep===255?null:ep;}
  get isChess960():boolean{return !!(this.words[19]&0x10000);}
  kingSquare(color:NativeColor):number{return byte(this.words,64+color);}
  zobrist():SquareSet{this.ensureHash();return {lo:this.words[H],hi:this.words[H+1]};}
  get zobristLo():number{this.ensureHash();return this.words[H];}
  get zobristHi():number{this.ensureHash();return this.words[H+1];}
  /** Occupancy and color masks are independent values. */
  occupiedMask():SquareSet{const o=occ(this.words);return {lo:o.lo>>>0,hi:o.hi>>>0};}
  colorMask(color:NativeColor):SquareSet{
    if(color!==0&&color!==1)throw Error("Board96 color");
    return {lo:this.words[O+2*color],hi:this.words[O+2*color+1]};
  }
  /** Geometric origins, including pinned pieces. Added blockers do not
   * acquire piece identities; removed origins cannot attack. */
  attackersTo(target:number,color:NativeColor,occupied?:SquareSet):SquareSet{
    if(!Number.isInteger(target)||target<0||target>63)throw Error("Board96 square");
    if(color!==0&&color!==1)throw Error("Board96 color");
    const o=occupied??occ(this.words),x=attackers(this.words,target,color,o);
    return {lo:(x.lo&o.lo)>>>0,hi:(x.hi&o.hi)>>>0};
  }
  /** Read-only value, never a live mutable alias. */
  roleMask(role:number):SquareSet{
    if(!Number.isInteger(role)||role<0||role>5)throw Error("Board96 role");
    return {lo:this.words[role*2],hi:this.words[role*2+1]};
  }
  /** Caller-owned projection for board renderers. 0=empty, 1..6 white,
   * 7..12 black, role order P,N,B,R,Q,K. */
  readPieces(out:Uint8Array):void{
    if(out.length!==64)throw Error("Board96 piece buffer length");
    out.fill(0);const w=this.words;
    for(let r=0;r<6;r++)for(let h=0;h<2;h++){
      let bits=w[2*r+h],white=w[O+2+h];
      while(bits){const bit=bits&-bits;out[32*h+31-Math.clz32(bit)]=r+1+(white&bit?0:6);bits&=bits-1;}
    }
  }
  isCheckmate():boolean{return this.inCheck()&&this.countLegalMoves()===0;}
  isStalemate():boolean{return !this.inCheck()&&this.countLegalMoves()===0;}
  isFiftyMoveDraw():boolean{return this.halfmove>=100;}
  isInsufficientMaterial():boolean{
    const w=this.words;
    if(w[P]|w[P+1]|w[R]|w[R+1]|w[Q]|w[Q+1])return false;
    const n=popcountParts(w[N],w[N+1]),b=popcountParts(w[B],w[B+1]);
    if(n+b<=1)return true;
    // All bishops on one square color, no knights. Matches FIDE dead
    // material including extra same-color promoted bishops.
    return n===0&&(!((w[B]&0x55aa55aa)|(w[B+1]&0x55aa55aa))||!((w[B]&0xaa55aa55)|(w[B+1]&0xaa55aa55)));
  }
  hasLegalEp():boolean{
    const w=this.words,ep=this.epSquare,side=this.turn;if(ep===null)return false;
    const step=side?8:-8;
    for(const f of [ep-step-1,ep-step+1])if(f>=0&&f<64&&Math.abs((f&7)-(ep&7))===1&&roleAt(w,f)===0&&this.colorAt(f)===side&&legal(w,w,f|(ep<<6)))return true;
    return false;
  }
  equalsForRepetition(other:Board96):boolean{
    const w=this.words,v=other.words;
    for(let i=0;i<16;i++)if(w[i]!==v[i])return false;
    if(this.turn!==other.turn||this.castlingRights!==other.castlingRights)return false;
    for(let i=0;i<4;i++)if(this.castleRookSquare(i)!==other.castleRookSquare(i))return false;
    const ep=this.hasLegalEp()?this.epSquare:null,otherEp=other.hasLegalEp()?other.epSquare:null;
    return ep===otherEp;
  }
  get halfmove():number{return (this.words[18]>>>16);}
  get fullmove():number{return (this.words[19]&65535);}
  inCheck():boolean{return !!(this.words[C]|this.words[C+1]);}
  zobristBigInt():bigint{this.ensureHash();return (BigInt(this.words[H+1])<<32n)|BigInt(this.words[H]);}
  zobristHex():string{this.ensureHash();return this.words[H+1].toString(16).padStart(8,"0")+this.words[H].toString(16).padStart(8,"0");}
  roleAt(s:number):number{return Number.isInteger(s)&&s>=0&&s<64?roleAt(this.words,s):-1;}
  colorAt(s:number):NativeColor|undefined{if(!Number.isInteger(s)||s<0||s>63)return undefined;const w=this.words;return (w[O]&lo[s])|(w[O+1]&hi[s])?0:(w[O+2]&lo[s])|(w[O+3]&hi[s])?1:undefined;}
  isLegal(word:number):boolean{return legal(this.words,this.words,word);}
  /** Checked transition, no mutation on illegal input. */
  play(word:number):boolean{if(!this.isLegal(word))return false;this.playTrusted(word);return true;}
  /** Only for canonical legal moves2 words from trusted sources. */
  playTrusted(word:number):void{this.transition(word,-1);}
  private transition(word:number,knownRole:number,maintainCaches=true,maintainHash=maintainCaches):void{
    const w=this.words,m=this.words,side=byte(m,70),enemy=1-side,own=O+side*2,opp=O+enemy*2,rights=byte(m,71),ep=byte(m,72),hash=maintainHash&&z.zobristTablesLoaded();
    if(hash&&!this.hashReady)this.ensureHash();
    if(!hash)this.hashReady=false;
    if(hash&&ep!==255&&epHashable(w,ep,side))xorKey(w,z.IDX_EP+(ep&7));
    let nextRights=rights,newEp=255,half=minClock(this.halfmove+1),full=this.fullmove;
    let checkFrom=-1,checkTo=-1,checkRole=-1,special=false;
    if(word===65535){if(!side)full=minClock(full+1);}
    else{
      const from=word&63,to=(word>>>6)&63,promo=word>>>12,role=knownRole<0?roleAt(w,from):knownRole,i=role===5?castleIndex(m,side,from,to):-1;
      checkFrom=from;checkTo=to;checkRole=promo||role;
      if(hash)xorPiece(w,side,role,from);
      if(i>=0){
        special=true;
        const rank=side?0:56,kt=rank+(i%2?2:6),rt=rank+(i%2?3:5);
        // Remove both origins before placing either destination: all 960 overlaps.
        clear(w,K,from);clear(w,R,to);clear(w,own,from);clear(w,own,to);
        put(w,K,kt);put(w,R,rt);put(w,own,kt);put(w,own,rt);setByte(m,64+side,kt);
        if(hash){xorPiece(w,side,5,kt);xorPiece(w,side,3,to);xorPiece(w,side,3,rt);}
      }else{
        const cap=role===0&&to===ep&&(from&7)!==(to&7)?to+(side?-8:8):to;
        special=cap!==to;
        if((w[opp]&lo[cap])|(w[opp+1]&hi[cap])){
          const cr=roleAt(w,cap);clear(w,cr*2,cap);clear(w,opp,cap);half=0;
          if(hash)xorPiece(w,enemy,cr,cap);
        }
        if(promo){clear(w,P,from);put(w,promo*2,to);}else move(w,role*2,from,to);
        move(w,own,from,to);
        if(hash)xorPiece(w,side,promo||role,to);
        if(role===0){half=0;if(Math.abs(to-from)===16)newEp=(from+to)>>>1;}
        if(role===5)setByte(m,64+side,to);
      }
      if(role===5)nextRights&=side?12:3;
      if(nextRights){
        if(!(w[19]&0x10000)){
          // Standard rights geometry is fixed; any live right always
          // belongs to the original corner rook and king.
          nextRights&=rightsClear[from]&rightsClear[to];
        }else for(let j=0;j<4;j++)if((nextRights&(1<<j))&&(byte(m,66+j)===from||byte(m,66+j)===to))nextRights&=~(1<<j);
      }
      if(!side)full=minClock(full+1);
    }
    if(rights!==nextRights)for(let i=0;i<4;i++)if((rights^nextRights)&(1<<i)){if(hash)xorCastle(w,i,byte(m,66+i));setByte(m,66+i,0);}
    m[17]=(m[17]&65535)|(enemy<<16)|(nextRights<<24);m[18]=newEp|(half<<16);m[19]=(m[19]&0xffff0000)|full;
    if(hash){if(newEp!==255&&epHashable(w,newEp,enemy))xorKey(w,z.IDX_EP+(newEp&7));xorKey(w,z.IDX_SIDE);}
    if(maintainCaches){
      // A legal starting position has no attack on the nonmoving king.
      // Ordinary moves change occupancy only at origin and destination.
      // If origin cannot uncover a ray, only the relocated piece can check.
      const king=byte(m,64+enemy);
      if(word===65535){w[C]=w[C+1]=0;}
      else if(!special&&!(a.LINE_RAY_LO[(king<<6)|checkFrom]|a.LINE_RAY_HI[(king<<6)|checkFrom])){
        const direct=checkRole===0?a.pawnAttacks(side as Color,king):checkRole===1?a.knightAttacks(king):checkRole===5?a.kingAttacks(king):undefined;
        if(direct){w[C]=direct.lo&lo[checkTo];w[C+1]=direct.hi&hi[checkTo];}
        else if(!(a.LINE_RAY_LO[(king<<6)|checkTo]|a.LINE_RAY_HI[(king<<6)|checkTo])){w[C]=w[C+1]=0;}
        else{const x=attackers(w,king,side,occ(w));w[C]=x.lo;w[C+1]=x.hi;}
      }else{const x=attackers(w,king,side,occ(w));w[C]=x.lo;w[C+1]=x.hi;}
    }
  }
  /** Restricted certified endpoint kernel. No intermediate caches escape.
   * Only ordinary moves with no remaining rights use the narrow path. */
  private positionTransition(word:number,facts:number):void{
    const w=this.words,from=word&63,to=(word>>>6)&63,side=byte(w,70),role=facts&7;
    if(word>=4096||(w[17]>>>24)!==0||(facts&128)){this.transition(word,word===65535?-1:role,false);return;}
    const own=O+side*2,opp=O+(1-side)*2;
    let half=minClock((w[18]>>>16)+1),ep=255;
    const captured=(facts>>>3)&7;
    if(captured!==7){clear(w,captured*2,to);clear(w,opp,to);half=0;}
    move(w,role*2,from,to);move(w,own,from,to);
    if(role===0){half=0;if(Math.abs(to-from)===16)ep=(to+from)>>>1;}
    else if(role===5)setByte(w,64+side,to);
    w[17]=(1-side)<<16;w[18]=ep|(half<<16);
    if(!side)w[19]=(w[19]&0xffff0000)|minClock((w[19]&65535)+1);
  }
  /** Own and check the exact stream against this exact start once. No
   * external input, observer or returned board can mutate the proof. */
  static admitReplay(input:Uint16Array|Uint8Array,fen=INITIAL_FEN,variant?:Variant):ValidatedReplay{
    const words=copyReplayWords(input,true);
    const start=variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant);
    return Board96.admitOwnedWords(words,start);
  }
  /** Share one validated start without exposing it to callers or permitting
   * a record certificate to be reused with a different start. */
  static prepareReplayStart(fen=INITIAL_FEN,variant?:Variant):PreparedReplayStart{
    const start=variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant);
    return Object.freeze({startPosition:()=>start.clone(),admit:(input:Uint16Array|Uint8Array)=>Board96.admitOwnedWords(copyReplayWords(input,true),start)});
  }
  private static admitOwnedWords(words:Uint16Array,start:Board96):ValidatedReplay{
    const validation=start.clone(),facts=new Uint8Array(words.buffer,words.byteLength,words.length);
    for(let i=0;i<words.length;i++){
      const word=words[i],role=word===65535?-1:roleAt(validation.words,word&63);
      if(!legal(validation.words,validation.words,word,role))throw Error("moves2: illegal move at ply "+(i+1));
      // Cache exact role and capture identity only after legality succeeds.
      // Bits 0..2 mover, 3..5 victim (7 absent), 6 castle, 7 EP.
      if(word===65535)facts[i]=63;
      else{
        const w=validation.words,side=byte(w,70),from=word&63,to=(word>>>6)&63,opp=O+2*(1-side);
        const castle=role===5&&castleIndex(w,side,from,to)>=0;
        const ep=role===0&&to===(w[18]&255)&&(from&7)!==(to&7);
        const victim=ep?0:((w[opp]&lo[to])|(w[opp+1]&hi[to]))?roleAt(w,to):7;
        facts[i]=role|(victim<<3)|(castle?64:0)|(ep?128:0);
      }
      // Legality needs fresh checkers, but validation never observes hashes.
      validation.transition(word,role,true,false);
    }
    // A fresh private board per scan permits reentrancy and exception safety.
    // Intermediate cache-free boards are never observable.
    const endPosition=():Board96=>{
      const b=start.clone();
      if(words.length){b.hashReady=false;for(let i=0;i<words.length;i++)b.positionTransition(words[i],facts[i]);b.refresh();}
      return b;
    };
    const scan=(observer: ((position:Board96,event:MoveEvent|undefined,ply:number)=>boolean|void)|ReplayProjection,signal?:AbortSignal):ReplayScanResult=>{
      if(typeof observer!=="function")return Board96.scanProjection(start,words,facts,observer,signal);
      const b=start.clone();let ply=0;
      checkCancelled(signal);
      let stop=observer(b.clone(),undefined,0)===false;
      checkCancelled(signal);
      for(;ply<words.length&&!stop;){
        const word=words[ply],fact=facts[ply],event=certifiedEvent(word,fact,b.turn);
        b.transition(word,word===65535?-1:fact&7);ply++;
        stop=observer(b.clone(),event,ply)===false;checkCancelled(signal);
      }
      return {completed:ply===words.length,visitedPlies:ply,board:b};
    };
    const scanKeys=(observer:(ply:number,word:number|undefined,hashLo:number,hashHi:number,checkersLo:number,checkersHi:number)=>boolean|void,signal?:AbortSignal):ReplayScanResult=>{
      const b=start.clone();let ply=0;
      const observe=(word:number|undefined)=>{b.ensureHash();return observer(ply,word,b.words[H],b.words[H+1],b.words[C],b.words[C+1])===false;};
      checkCancelled(signal);
      if(!z.zobristTablesLoaded())throw Error("Board96 hash tables not loaded");
      let stop=observe(undefined);checkCancelled(signal);
      for(;ply<words.length&&!stop;){
        const word=words[ply];b.transition(word,word===65535?-1:facts[ply]&7);ply++;stop=observe(word);checkCancelled(signal);
      }
      return {completed:ply===words.length,visitedPlies:ply,board:b};
    };
    return Object.freeze({length:words.length,endPosition,scan,scanKeys});
  }
  private static scanProjection(start:Board96,words:Uint16Array,facts:Uint8Array,request:ReplayProjection,signal?:AbortSignal):ReplayScanResult{
    if(request.kind==="events"){
      const observer=request.observer,b=start.clone();let ply=0,side=b.turn;
      checkCancelled(signal);let stop=observer(undefined,0)===false;checkCancelled(signal);
      // Events depend only on the certified facts and alternating side.
      // Replay the visited prefix once afterwards to return a coherent board.
      for(;ply<words.length&&!stop;){
        const event=certifiedEvent(words[ply],facts[ply],side);side=(1-side) as NativeColor;ply++;
        stop=observer(event,ply)===false;checkCancelled(signal);
      }
      if(ply){b.hashReady=false;for(let i=0;i<ply;i++)b.positionTransition(words[i],facts[i]);b.refresh();}
      return {completed:ply===words.length,visitedPlies:ply,board:b};
    }
    if(request.kind==="positions"){
      const {out,observer}=request;
      if(!(out instanceof Uint32Array)||out.length!==20||!(out.buffer instanceof ArrayBuffer)||
         (out.buffer as ArrayBuffer & {resizable?:boolean}).resizable)throw Error("Replay position workspace");
      const b=start.clone();let ply=0;
      const observe=(word:number|undefined)=>{
        // Exact logical Board96 words 0..19, never hash/checker caches.
        if(out.length!==20)throw Error("Replay position workspace detached");
        for(let i=0;i<20;i++)out[i]=b.words[i];
        return observer(ply,word)===false;
      };
      checkCancelled(signal);let stop=observe(undefined);checkCancelled(signal);
      if(!stop&&words.length)b.hashReady=false;
      for(;ply<words.length&&!stop;){const word=words[ply];b.positionTransition(word,facts[ply]);ply++;stop=observe(word);checkCancelled(signal);}
      if(ply)b.refresh();
      return {completed:ply===words.length,visitedPlies:ply,board:b};
    }
    throw Error("Replay projection kind");
  }
  /** One checked traversal with owned callbacks and explicit validation scope.
   * Returning false stops observation. Full scope still checks the suffix.
   * A later error cannot undo effects of callbacks already invoked. The
   * result board is always the last observed position, not the tail endpoint.
   * Exact byte framing is checked before any callback, even in prefix scope. */
  static scanChecked(input:Uint16Array|Uint8Array,
    observer:(position:Board96,event:MoveEvent|undefined,ply:number)=>boolean|void,
    options:CheckedReplayOptions={}):CheckedReplayResult{
    const {fen=INITIAL_FEN,variant,scope="full",signal}=options;
    if(scope!=="full"&&scope!=="prefix")throw Error("Replay validation scope");
    checkCancelled(signal);
    const words=copyReplayWords(input);
    const b=variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant);
    let ply=0,stop=observer(b.clone(),undefined,0)===false;
    checkCancelled(signal);
    for(;ply<words.length&&!stop;){
      const word=words[ply],role=word===65535?-1:roleAt(b.words,word&63);
      if(!legal(b.words,b.words,word,role))throw Error("moves2: illegal move at ply "+(ply+1));
      const event=moveEventTrusted(b,word);
      b.transition(word,role);ply++;
      stop=observer(b.clone(),event,ply)===false;checkCancelled(signal);
    }
    let validated=ply;
    if(scope==="full"&&ply<words.length){
      const tail=b.clone();
      for(;validated<words.length;validated++){
        checkCancelled(signal);
        const word=words[validated],role=word===65535?-1:roleAt(tail.words,word&63);
        if(!legal(tail.words,tail.words,word,role))throw Error("moves2: illegal move at ply "+(validated+1));
        tail.transition(word,role,true,false);
      }
    }
    checkCancelled(signal);
    return {completed:ply===words.length,visitedPlies:ply,validatedPlies:validated,board:b};
  }
  static fromMoves2Checked(input:Uint16Array|Uint8Array,fen?:string,chess960=false):Board96{return Board96.fromMoves2(input,fen,true,chess960);}
  static fromMoves2Trusted(input:Uint16Array|Uint8Array,fen?:string,chess960=false):Board96{return Board96.fromMoves2(input,fen,false,chess960);}
  static fromMoves2(input:Uint16Array|Uint8Array,fen?:string,checked=true,chess960=false):Board96{
    if(checked)assertStableMoves2(input);
    if(input.byteLength&1)throw Error("moves2: truncated 16-bit word");
    const b=Board96.fromFen(fen,chess960),w=b.words;
    // Endpoint-only trusted replay never exposes intermediate caches.
    // Checked replay still maintains checkers for every legality decision.
    const deferHash=checked&&input.byteLength>=48,deferCaches=!checked&&input.byteLength>=48;
    // Numeric words and aligned LE views retain their original hot loop.
    if(input instanceof Uint16Array||(nativeLE&&!(input.byteOffset&1))){
      const words=input instanceof Uint16Array?input:new Uint16Array(input.buffer,input.byteOffset,input.byteLength/2);
      if(checked){
        for(let i=0;i<words.length;i++){
          const word=words[i],role=word===65535?-1:roleAt(w,word&63);
          if(!legal(w,w,word,role))throw Error("moves2: illegal move at ply "+(i+1));
          b.transition(word,role,true,!deferHash);
        }
      }else for(let i=0;i<words.length;i++)b.transition(words[i],-1,!deferCaches);
    }else{
      const view=new DataView(input.buffer,input.byteOffset,input.byteLength);
      if(checked){
        for(let i=0;i<view.byteLength;i+=2){
          const word=view.getUint16(i,true),role=word===65535?-1:roleAt(w,word&63);
          if(!legal(w,w,word,role))throw Error("moves2: illegal move at ply "+(i/2+1));
          b.transition(word,role,true,!deferHash);
        }
      }else for(let i=0;i<view.byteLength;i+=2)b.transition(view.getUint16(i,true),-1,!deferCaches);
    }
    if(deferCaches)b.refresh();
    else if(deferHash&&z.zobristTablesLoaded())b.ensureHash();
    return b;
  }
  /** Initial direct generator: piece targets followed by exact targeted
   * legality. Optimize fused geometry in subsequent A/B rounds. */
  legalMovesIntoReference(out:Uint16Array):number{
    const w=this.words,m=this.words,side=this.turn,own=O+2*side,o=occ(w);let n=0;
    const emit=(from:number,to:number,role:number)=>{
      const base=from|(to<<6);
      if(role===0&&(to>>>3)===(side?7:0)){
        for(let p=1;p<=4;p++){const word=base|(p<<12);if(legal(w,m,word)){if(n>=out.length)throw Error("move buffer too small");out[n++]=word;}}
      }else if(legal(w,m,base)){if(n>=out.length)throw Error("move buffer too small");out[n++]=base;}
    };
    for(let role=0;role<6;role++)for(let half=0;half<2;half++){
      let pieces=w[role*2+half]&w[own+half];
      while(pieces){
        const from=half*32+31-Math.clz32(pieces&-pieces);pieces&=pieces-1;
        let at:SquareSet;
        if(role===0){
          at=a.pawnAttacks(legacyColor(side),from);const step=side?8:-8;
          if(from+step>=0&&from+step<64)emit(from,from+step,role);
          if((from>>>3)===(side?1:6))emit(from,from+2*step,role);
        }else at=role===1?a.knightAttacks(from):role===2?a.bishopAttacks(from,o):role===3?a.rookAttacks(from,o):role===4?a.queenAttacks(from,o):a.kingAttacks(from);
        for(let h=0;h<2;h++){let dest=(h?at.hi:at.lo)&~w[own+h];while(dest){const to=h*32+31-Math.clz32(dest&-dest);dest&=dest-1;emit(from,to,role);}}
        if(role===5){const base=side?0:2;for(let i=base;i<base+2;i++)if(byte(m,71)&(1<<i))emit(from,byte(m,66+i),role);}
      }
    }
    return n;
  }
  legalMovesInto(out:Uint16Array):number{
    if(out.length<256)throw Error("Board96 move buffer requires 256 words");
    const w=this.words,m=this.words,side=this.turn;
    return nativeMovesInto(w,out);
  }
  countLegalMoves():number{return nativeMovesInto(this.words,null);}
  /** Caller owns a reusable prior state; no Undo allocation. */
  makeMove(word:number,prior:Board96):void{
    if(prior===this)throw Error("Board96 undo aliases board");
    this.copyInto(prior);this.playTrusted(word);
  }
  unmakeMove(prior:Board96):void{if(prior===this)throw Error("Board96 undo aliases board");prior.copyInto(this);}
  perft(depth:number):number{
    if(!Number.isInteger(depth)||depth<0)throw Error("Board96 perft depth");
    if(depth===0)return 1;
    if(depth===1)return this.countLegalMoves();
    const compact=compactPerft96(this.words,depth);if(compact!==undefined)return compact;
    const boards=Array.from({length:depth},()=>this.clone()),moves=Array.from({length:depth},()=>new Uint16Array(256));
    const visit=(b:Board96,ply:number):number=>{
      const out=moves[ply],n=b.legalMovesInto(out);if(ply===depth-1)return n;
      const child=boards[ply];let nodes=0;
      for(let i=0;i<n;i++){b.copyInto(child);child.playTrusted(out[i]);nodes+=visit(child,ply+1);}
      return nodes;
    };
    return visit(this,0);
  }
  forEachLegalMove(fn:(word:number)=>void):void{
    // Independent owned list: user callbacks can reenter or modify a board.
    for(const word of this.legalMoves())fn(word);
  }
  legalMoves():Uint16Array{const n=this.legalMovesInto(ownedMoveScratch96);return ownedMoveScratch96.slice(0,n);}
  toUci(word:number):string{
    if(word===65535)return "0000";
    return alg(word&63)+alg((word>>>6)&63)+(" nbrq"[word>>>12]??"").trim();
  }
  parseUci(s:string):number|null{
    if(s==="0000")return this.isLegal(65535)?65535:null;
    if(s.length!==4&&s.length!==5)return null;
    const f=s.charCodeAt(0)-97,fr=s.charCodeAt(1)-49,t=s.charCodeAt(2)-97,tr=s.charCodeAt(3)-49;
    if((f|fr|t|tr)<0||f>7||fr>7||t>7||tr>7)return null;
    const promo=s.length===5?" nbrq".indexOf(s[4].toLowerCase()):0;
    if(promo<0||s.length===5&&promo===0)return null;
    const word=(fr*8+f)|((tr*8+t)<<6)|(promo<<12);
    if(this.isLegal(word))return word;
    if(!promo&&!this.isChess960&&this.roleAt(fr*8+f)===5&&fr*8+f===this.kingSquare(this.turn)&&fr===tr&&Math.abs(t-f)===2){
      const i=(this.turn?0:2)+(t<f?1:0),rook=this.castleRookSquare(i);
      if(rook!==undefined){const canonical=(word&63)|(rook<<6);if(this.isLegal(canonical))return canonical;}
    }
    return null;
  }
  private sanBody(word:number,role:number,castle:number):string{
    const w=this.words,m=this.words,side=this.turn,from=word&63,to=(word>>>6)&63,promo=word>>>12;
    let san="";
    if(castle>=0)san=castle%2?"O-O-O":"O-O";
    else {
      const opp=O+2*(1-side);
      const capture=!!((w[opp]&lo[to])|(w[opp+1]&hi[to]))||(role===0&&to===byte(m,72)&&(from&7)!==(to&7));
      if(role===0){if(capture)san=alg(from)[0];}
      else {
        san="PNBRQK"[role];
        const other=O+side*2;let sameFile=false,sameRank=false,amb=false;
        if(role!==5){
          // Exclude the mover and pieces geometrically unable to reach the
          // destination before the full pinned/check-evasion legality test.
          let l=w[2*role]&w[other]&~lo[from],h=w[2*role+1]&w[other+1]&~hi[from];
          if(l|h){
            const ray=role===1?a.knightAttacks(to):role===2?a.emptyBishopRays[to]:role===3?a.emptyRookRays[to]:undefined;
            if(ray){l&=ray.lo;h&=ray.hi;}
            else {l&=a.emptyBishopRays[to].lo|a.emptyRookRays[to].lo;h&=a.emptyBishopRays[to].hi|a.emptyRookRays[to].hi;}
            while(l){const f=31-Math.clz32(l&-l);l&=l-1;
              if(legal(w,m,f|(to<<6),role)){amb=true;if((f&7)===(from&7))sameFile=true;if((f>>>3)===(from>>>3))sameRank=true;}
            }
            while(h){const f=63-Math.clz32(h&-h);h&=h-1;
              if(legal(w,m,f|(to<<6),role)){amb=true;if((f&7)===(from&7))sameFile=true;if((f>>>3)===(from>>>3))sameRank=true;}
            }
          }
        }
        if(amb)san+=!sameFile?alg(from)[0]:!sameRank?alg(from)[1]:alg(from);
      }
      if(capture)san+="x";san+=alg(to);if(promo)san+="="+" NBRQ"[promo];
    }
    return san;
  }
  /** Checked SAN and transition, with no mutation for an illegal word. */
  playWithSan(word:number):string|null{
    return this.isLegal(word)?this.playWithSanTrusted(word):null;
  }
  /** Render the canonical pre-move body, transition exactly once and derive
   * the suffix from the resulting board. Caller guarantees legality. */
  playWithSanTrusted(word:number):string{
    if(word===65535){this.transition(word,-1);return "--";}
    const w=this.words,from=word&63,to=(word>>>6)&63,side=this.turn,role=roleAt(w,from);
    const castle=role===5?castleIndex(w,side,from,to):-1;
    let san=this.sanBody(word,role,castle);
    this.transition(word,role);
    if(this.inCheck())san+=this.countLegalMoves()?"+":"#";
    return san;
  }
  toSan(word:number):string{
    if(word===65535)return "--";
    const w=this.words,m=w,side=this.turn,from=word&63,to=(word>>>6)&63,role=roleAt(w,from),promo=word>>>12;
    const castle=role===5?castleIndex(m,side,from,to):-1;
    let san=this.sanBody(word,role,castle);
    const targetKing=byte(m,64+1-side);
    if(castle<0&&!promo&&!(role===0&&to===byte(m,72))&&
       !(a.LINE_RAY_LO[(targetKing<<6)|from]|a.LINE_RAY_HI[(targetKing<<6)|from])){
      const mask=role===0?a.pawnAttacks((side as number) as Color,targetKing):role===1?a.knightAttacks(targetKing):role===2?a.emptyBishopRays[targetKing]:role===3?a.emptyRookRays[targetKing]:role===4?{lo:a.emptyBishopRays[targetKing].lo|a.emptyRookRays[targetKing].lo,hi:a.emptyBishopRays[targetKing].hi|a.emptyRookRays[targetKing].hi}:a.kingAttacks(targetKing);
      if(!hit(mask,to))return san;
    }
    const child=this.clone();child.playTrusted(word);
    if(child.inCheck())san+=child.countLegalMoves()?"+" : "#";
    return san;
  }
  parseSanCandidates(san:string,strictCapture=true):Uint16Array{
    const token=san.trim().replace(/0/g,"O").replace(/[!?+#]+$/,"");
    if(token==="--"||token==="ZO")return this.isLegal(65535)?Uint16Array.of(65535):new Uint16Array(0);
    const w=this.words,side=this.turn,own=O+2*side,rights=byte(w,71);
    if(token==="O-O"||token==="O-O-O"){
      const i=(side?0:2)+(token==="O-O-O"?1:0);
      if(!(rights&(1<<i)))return new Uint16Array(0);
      const word=byte(w,64+side)|(byte(w,66+i)<<6);
      return legal(w,w,word)?Uint16Array.of(word):new Uint16Array(0);
    }
    const match=/^([NBRQK])?([a-h])?([1-8])?(x)?([a-h])([1-8])(?:=?([NBRQ]))?$/.exec(token);
    if(!match)return new Uint16Array(0);
    const [,piece,file,rank,capture,dFile,dRank,prom]=match,role=piece?"PNBRQK".indexOf(piece):0,promo=prom?" NBRQ".indexOf(prom):0;
    if(role!==0&&promo||role===0&&rank||role===0&&!!file!==!!capture)return new Uint16Array(0);
    const to=(dRank.charCodeAt(0)-49)*8+dFile.charCodeAt(0)-97,ep=byte(w,72);
    const opp=O+2*(1-side),actualCapture=!!((w[opp]&lo[to])|(w[opp+1]&hi[to]))||(role===0&&to===ep&&!!file);
    if(strictCapture&&!!capture!==actualCapture)return new Uint16Array(0);
    const o=occ(w);
    // The SAN file hint is not a direction constraint in tolerant mode.
    // Include both reverse pawn attacks and possible straight origins;
    // the same legality gate decides the actual move.
    const step=side?8:-8,f1=to-step,f2=to-2*step;
    const pawnRay=role===0?a.pawnAttacks(side as Color,to):undefined;
    const at=pawnRay?{lo:pawnRay.lo|(lo[f1]||0)|(lo[f2]||0),hi:pawnRay.hi|(hi[f1]||0)|(hi[f2]||0)}:role===1?a.knightAttacks(to):role===2?a.bishopAttacks(to,o):role===3?a.rookAttacks(to,o):role===4?a.queenAttacks(to,o):a.kingAttacks(to);
    const matches:number[]=[];
    for(let h=0;h<2;h++){
      let bits=w[role*2+h]&w[own+h]&(h?at.hi:at.lo);
      while(bits){
        const from=h*32+31-Math.clz32(bits&-bits);bits&=bits-1;
        if(file&&(from&7)!==file.charCodeAt(0)-97||rank&&(from>>>3)!==rank.charCodeAt(0)-49)continue;
        const word=from|(to<<6)|(promo<<12);
        if(legal(w,w,word,role))matches.push(word);
      }
    }
    return Uint16Array.from(matches);
  }
  parseSan(san:string,strictCapture=true):number|null{const candidates=this.parseSanCandidates(san,strictCapture);return candidates.length===1?candidates[0]:null;}
  parseSanResult(san:string):{ok:true;moveWord:number}|{ok:false;code:"san/ambiguous"|"san/noLegalMove";candidates:Uint16Array}{
    const candidates=this.parseSanCandidates(san);
    return candidates.length===1?{ok:true,moveWord:candidates[0]}:{ok:false,code:candidates.length?"san/ambiguous":"san/noLegalMove",candidates};
  }
  /** Allocation-free iteration over a caller-owned move workspace. The
   * caller must not reuse that workspace in a nested visitor. */
  forEachLegalMoveInto(out:Uint16Array,fn:(word:number)=>void):number{
    const n=this.legalMovesInto(out);
    for(let i=0;i<n;i++)fn(out[i]);
    return n;
  }
  repetitionKeyHex():string{
    this.ensureHash();const w=this.words,m=this.words,ep=byte(m,72),side=this.turn;
    if(!epHashable(w,ep,side))return this.zobristHex();
    const step=side?8:-8;
    for(const f of [ep-step-1,ep-step+1]){
      if(f>=0&&f<64&&Math.abs((f&7)-(ep&7))===1&&roleAt(w,f)===0&&this.colorAt(f)===side&&legal(w,m,f|(ep<<6)))return this.zobristHex();
    }
    const i=z.IDX_EP+(ep&7),l=(w[H]^z.keyLo![i])>>>0,h=(w[H+1]^z.keyHi![i])>>>0;
    return h.toString(16).padStart(8,"0")+l.toString(16).padStart(8,"0");
  }
  toFen():string{
    const w=this.words;let s="";
    for(let rank=7;rank>=0;rank--){
      const h=rank>>>2,shift=(rank&3)*8,occupied=w[O+h]|w[O+2+h],white=w[O+2+h];
      let bits=(occupied>>>shift)&255,prev=0;
      while(bits){const bit=bits&-bits,f=31-Math.clz32(bit),mask=bit<<shift;
        if(f>prev)s+=f-prev;
        const r=w[P+h]&mask?0:w[N+h]&mask?1:w[B+h]&mask?2:w[R+h]&mask?3:w[Q+h]&mask?4:5;
        s+=(white&mask?"PNBRQK":"pnbrqk")[r];prev=f+1;bits&=bits-1;
      }
      if(prev<8)s+=8-prev;if(rank)s+="/";
    }
    const m=this.words,rights=byte(m,71),ep=byte(m,72);
    let castle="";
    for(let i=0;i<4;i++)if(rights&(1<<i)){
      const c=i<2?1:0,rook=byte(w,66+i),h=c?0:1,shift=c?0:24;
      const rankRooks=((w[R+h]&w[O+c*2+h])>>>shift)&255;
      const outer=i%2?31-Math.clz32(rankRooks&-rankRooks):31-Math.clz32(rankRooks);
      castle+=outer!==(rook&7)?String.fromCharCode((c?65:97)+(rook&7)):"KQkq"[i];
    }
    const alg=ep===255?"-":String.fromCharCode(97+(ep&7),49+(ep>>>3));
    return s+" "+(this.turn?"w":"b")+" "+(castle||"-")+" "+alg+" "+this.halfmove+" "+this.fullmove;
  }
}
