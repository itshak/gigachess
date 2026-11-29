// Research-only, lossless snapshot encodings. These are not mutable Board
// replacements and their payload sizes exclude ArrayBuffer/views/sidecars.
const names=['pawn','knight','bishop','rook','queen','king','white','black'];
const flags=['whiteKing','whiteQueen','blackKing','blackQueen'];
const pair=(lo,hi)=>({lo:lo>>>0,hi:hi>>>0});
const isU32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const isU16=n=>Number.isInteger(n)&&n>=0&&n<=65535;
const isSquare=n=>Number.isInteger(n)&&n>=0&&n<64;
const sqcode=n=>n===-1||n===null?0:n+1;
const canonicalRights=mask=>({
  white:[...(mask&2?[0]:[]),...(mask&1?[7]:[])],
  black:[...(mask&8?[56]:[]),...(mask&4?[63]:[])],
  ...Object.fromEntries(flags.map((f,i)=>[f,!!(mask&(1<<i))])),...(mask===undefined?{}:{mask})
});
function rights(b){
  return {white:[...b.castling.white],black:[...b.castling.black],...Object.fromEntries(flags.map(f=>[f,b.castling[f]])),...("mask" in b.castling?{mask:b.castling.mask}:{})};
}
export function encode(b,bytes=104,ArrayType=Uint32Array){
  if(![104,96,88].includes(bytes)) throw new Error('unknown payload');
  const w=new ArrayType(bytes/4); let side;
  const extra=(key,value)=>{(side??={})[key]=value;};
  for(let i=0;i<names.length;i++){const v=b[names[i]];w[i*2]=v.lo;w[i*2+1]=v.hi;}
  w[16]=b.checkers.lo;w[17]=b.checkers.hi;w[18]=b.zobristLo;w[19]=b.zobristHi;
  if ((b.occupied.lo>>>0)!==((b.white.lo|b.black.lo)>>>0)||(b.occupied.hi>>>0)!==((b.white.hi|b.black.hi)>>>0))
    extra('occupied',pair(b.occupied.lo,b.occupied.hi));
  const clockFits=bytes===88?isU16:isU32;
  if(!clockFits(b.halfmoves)||!clockFits(b.fullmoves))extra('clocks',[b.halfmoves,b.fullmoves]);
  if(bytes===88)w[20]=(b.halfmoves&65535)|((b.fullmoves&65535)<<16);
  else {w[20]=b.halfmoves;w[21]=b.fullmoves;}
  const m=bytes===88?21:22, mask=b.castlingMask;
  const k=b.kingSq;
  const metaFits=(b.turn===0||b.turn===1)&&(b.epSquare===null||isSquare(b.epSquare))&&k.every(x=>x===-1||isSquare(x))&&(mask===undefined||(Number.isInteger(mask)&&mask>=0&&mask<=15));
  if(!metaFits)extra('meta',[b.turn,b.epSquare,k[0],k[1],mask,b.isChess960]);
  w[m]=(b.turn&1)|((b.isChess960?1:0)<<1)|(sqcode(b.epSquare)<<2)|(sqcode(k[0])<<9)|(sqcode(k[1])<<16)|((mask===undefined?0:mask+1)<<23);
  const r=rights(b);
  if(bytes===88){
    const ordinary=canonicalRights(mask);
    // Preserve iteration order and noncanonical/missing rights.
    if(JSON.stringify(r)!==JSON.stringify(ordinary))extra('rights',r);
  }else{
    const fits=r.mask===mask && r.white.length<=2&&r.black.length<=2&&[...r.white,...r.black].every(isSquare);
    if(!fits)extra('rights',r);
    else {
      const squares=[r.white[0],r.white[1],r.black[0],r.black[1]];
      w[23]=squares.reduce((x,s,i)=>x|((s===undefined?0:s+1)<<(7*i)),0)|flags.reduce((x,f,i)=>x|((r[f]?1:0)<<(28+i)),0);
    }
  }
  if(bytes===104){w[24]=b.promoted.lo;w[25]=b.promoted.hi;}
  else if((b.promoted.lo|b.promoted.hi)!==0)extra('promoted',pair(b.promoted.lo,b.promoted.hi));
  return {w,side};
}
export function decode({w,side}){
  const bytes=w.byteLength,m=bytes===88?21:22, meta=w[m]>>>0;
  const b=Object.fromEntries(names.map((n,i)=>[n,pair(w[2*i],w[2*i+1])]));
  b.occupied=side?.occupied?{...side.occupied}:pair(b.white.lo|b.black.lo,b.white.hi|b.black.hi);
  b.promoted=bytes===104?pair(w[24],w[25]):side?.promoted?{...side.promoted}:pair(0,0);
  const [turn,ep,kw,kb,mask,chess960]=side?.meta??[meta&1,((meta>>>2)&127)?((meta>>>2)&127)-1:null,((meta>>>9)&127)-1,((meta>>>16)&127)-1,((meta>>>23)&31)?((meta>>>23)&31)-1:undefined,!!(meta&2)];
  b.kingSq=[kw,kb];
  const [half,full]=side?.clocks??(bytes===88?[w[20]&65535,w[20]>>>16]:[w[20]>>>0,w[21]>>>0]);
  let r=side?.rights;
  if(!r){
    if(bytes===88)r=canonicalRights(mask);
    else{
      const c=w[23]>>>0,s=Array.from({length:4},(_,i)=>((c>>>(7*i))&127)-1);
      r={white:s.slice(0,2).filter(x=>x>=0),black:s.slice(2).filter(x=>x>=0),...Object.fromEntries(flags.map((f,i)=>[f,!!(c&(1<<(28+i)))])),...(mask===undefined?{}:{mask})};
    }
  }
  return {board:b,turn,epSquare:ep,castlingMask:mask,isChess960:chess960,castling:{...r,white:[...r.white],black:[...r.black]},halfmoves:half,fullmoves:full,halfmove:half,fullmove:full,kingSq:[kw,kb],checkers:pair(w[16],w[17]),zobristLo:w[18]>>>0,zobristHi:w[19]>>>0};
}
