// MIT GigaChess — compatibility projections, not another playable engine.
// Native callers use Board96 directly. Legacy-shaped setup/history values
// at adapter boundaries are detached, and never authoritative native state.
import { Board96 } from "../nativeBoard96.js";
import type { BoardLike } from "../setupBoard.js";
import { Color, type Move, type Position } from "../types.js";
import { popcountParts } from "../squareSet.js";
import { unpackToMove, packOf } from "../packedMove.js";
import { zobristTablesLoaded } from "../zobrist.js";

const roles=["pawn","knight","bishop","rook","queen","king"] as const;
const standardRooks=[7,0,63,56] as const;
export function nativeFromLegacyPosition(pos:Position):Board96|null{
 if(pos.turn!==Color.White&&pos.turn!==Color.Black)return null;
 const b=pos.board;
 if(b.promoted.lo||b.promoted.hi||(b.occupied.lo>>>0)!==((b.black.lo|b.white.lo)>>>0)||(b.occupied.hi>>>0)!==((b.black.hi|b.white.hi)>>>0))return null;
 const words=new Uint32Array(16);
 for(let r=0;r<6;r++){const p=b[roles[r]];words[2*r]=p.lo;words[2*r+1]=p.hi;}
 words[12]=b.black.lo;words[13]=b.black.hi;words[14]=b.white.lo;words[15]=b.white.hi;
 const kings=[0,0];
 for(let c=0;c<2;c++){
  const l=words[10]&words[12+c*2],h=words[11]&words[13+c*2];
  if(popcountParts(l,h)!==1)return null;
  kings[c]=l?31-Math.clz32(l&-l):63-Math.clz32(h&-h);
 }
 let variant=!!pos.isChess960;
 const castleRooks:[number|undefined,number|undefined,number|undefined,number|undefined]=[undefined,undefined,undefined,undefined];
 for(let c=0;c<2;c++)for(const rook of c?pos.castling.white:pos.castling.black){
  const k=kings[c],i=(c?0:2)+((rook&7)>(k&7)?0:1);
  if(castleRooks[i]!==undefined)return null;
  castleRooks[i]=rook;
  if(rook!==standardRooks[i]||k!==(c?4:60))variant=true;
 }
 try{return Board96.fromFields({bitboards:words,turn:pos.turn===Color.White?1:0,castleRooks,epSquare:pos.epSquare,halfmove:pos.halfmoves??pos.halfmove??0,fullmove:pos.fullmoves??pos.fullmove??1,isChess960:variant});}
 catch{return null;}
}
export function nativeBoardProjection(b:Board96):BoardLike{
 const w=new Uint32Array(16);b.readBitboardsInto(w);
 const mask=(i:number)=>({lo:w[i],hi:w[i+1]});
 return {pawn:mask(0),knight:mask(2),bishop:mask(4),rook:mask(6),queen:mask(8),king:mask(10),black:mask(12),white:mask(14),occupied:{lo:(w[12]|w[14])>>>0,hi:(w[13]|w[15])>>>0},promoted:{lo:0,hi:0},kingSq:[b.kingSquare(1),b.kingSquare(0)]};
}
export function nativePositionProjection(b:Board96):Position{
 const board=nativeBoardProjection(b),white=new Set<number>(),black=new Set<number>();
 for(let i=0;i<4;i++){const r=b.castleRookSquare(i);if(r!==undefined)(i<2?white:black).add(r);}
 const rights=b.castlingRights,mask=b.isChess960?undefined:rights;
 const castling={white,black,whiteKing:!!(rights&1),whiteQueen:!!(rights&2),blackKing:!!(rights&4),blackQueen:!!(rights&8),mask};
 const key=zobristTablesLoaded()?b.zobrist():undefined;
 return {board,turn:b.turn?Color.White:Color.Black,castling,castlingMask:mask,epSquare:b.epSquare,halfmoves:b.halfmove,fullmoves:b.fullmove,halfmove:b.halfmove,fullmove:b.fullmove,isChess960:b.isChess960,kingSq:board.kingSq,checkers:b.checkersMask(),zobristLo:key?.lo,zobristHi:key?.hi};
}
/** Adapter-only UCI landing-square normalization; wire stays king-to-rook. */
export function normalizeNativeWord(b:Board96,word:number):number{
 if(word===65535||!Number.isInteger(word)||word<0||word>65535)return word;
 if(b.isLegal(word))return word;
 const from=word&63,to=(word>>>6)&63;
 if(word>>>12||b.roleAt(from)!==5||from!==b.kingSquare(b.turn))return word;
 const base=b.turn?0:56;
 for(let i=b.turn?0:2;i<(b.turn?2:4);i++){
  const rook=b.castleRookSquare(i);
  if(rook!==undefined&&to===base+(i%2?2:6)){
   const canonical=from|(rook<<6);if(b.isLegal(canonical))return canonical;
  }
 }
 return word;
}
export function moveFromNativeWord(b:Board96,word:number):Move{
 const mv=unpackToMove(word);if(word===65535)return mv;
 const role=b.roleAt(mv.from);
 if(role===5&&mv.from===b.kingSquare(b.turn)){
  for(let i=b.turn?0:2;i<(b.turn?2:4);i++)if(b.castleRookSquare(i)===mv.to){mv.isCastling=true;break;}
 }
 mv.isEnPassant=role===0&&mv.to===b.epSquare&&(mv.from&7)!==(mv.to&7)&&b.colorAt(mv.to)===undefined;
 return mv;
}
export function nativeWordFromMove(b:Board96,mv:Move):number{
 if(mv.isNull===true)return 65535;
 if(!Number.isInteger(mv.from)||mv.from<0||mv.from>63||!Number.isInteger(mv.to)||mv.to<0||mv.to>63)return -1;
 if(mv.promotion!=null&&(!Number.isInteger(mv.promotion)||mv.promotion<1||mv.promotion>4))return -1;
 return normalizeNativeWord(b,packOf(mv));
}
