// MIT GigaChess — explicit setup/projection boundary for chessops facade.
// Playable positions use the direct native Board96 engine. The facade's
// editable Board and non-playable setup values remain independent values.
import { Board96 } from "../nativeBoard96.js";
import type { BoardLike } from "../setupBoard.js";
export function nativeBoardProjection(b:Board96):BoardLike{
 const w=new Uint32Array(16);b.readBitboardsInto(w);
 const mask=(i:number)=>({lo:w[i],hi:w[i+1]});
 return {pawn:mask(0),knight:mask(2),bishop:mask(4),rook:mask(6),queen:mask(8),king:mask(10),black:mask(12),white:mask(14),occupied:{lo:(w[12]|w[14])>>>0,hi:(w[13]|w[15])>>>0},promoted:{lo:0,hi:0},kingSq:[b.kingSquare(1),b.kingSquare(0)]};
}
import type { Setup } from "./setup.js";
import type { NormalMove } from "./types.js";
import { SquareSet } from "./squareSet.js";

// Module-internal symbol; the public facade does not expose a mutable native board.
export const nativePosition=Symbol("gigachess.chessops.nativePosition");
const roles=["pawn","knight","bishop","rook","queen","king"] as const;
const standardRooks=[7,0,63,56] as const;

/** Returns null for legacy editor/unchecked states not representable in
 * the playable Board96 contract. Never silently discard such metadata. */
export function nativeFromSetup(setup:Setup):Board96|null {
 if(setup.pockets!==undefined||setup.remainingChecks!==undefined)return null;
 if(setup.variant!==undefined&&setup.variant!=="standard"&&setup.variant!=="chess960")return null;
 const b=setup.board._b;
 if(b.promoted.lo||b.promoted.hi)return null;
 if((b.occupied.lo>>>0)!==((b.black.lo|b.white.lo)>>>0)||(b.occupied.hi>>>0)!==((b.black.hi|b.white.hi)>>>0))return null;
 const words=new Uint32Array(16);
 for(let r=0;r<6;r++){const p=b[roles[r]];words[2*r]=p.lo;words[2*r+1]=p.hi;}
 words[12]=b.black.lo;words[13]=b.black.hi;words[14]=b.white.lo;words[15]=b.white.hi;
 const kings=[setup.board.kingOf("black"),setup.board.kingOf("white")];
 if(kings[0]===undefined||kings[1]===undefined)return null;
 const rooks:[number|undefined,number|undefined,number|undefined,number|undefined]=[undefined,undefined,undefined,undefined];
 let variant=false;
 for(const square of setup.castlingRights){
  const p=setup.board.get(square);
  if(!p||p.role!=="rook")return null;
  const side=p.color==="white"?1:0,k=kings[side]!;
  const i=(side?0:2)+((square&7)>(k&7)?0:1);
  if(rooks[i]!==undefined)return null;
  rooks[i]=square;
  if(square!==standardRooks[i]||k!==(side?4:60))variant=true;
 }
 try{return Board96.fromFields({bitboards:words,turn:setup.turn==="white"?1:0,castleRooks:rooks,epSquare:setup.epSquare??null,halfmove:setup.halfmoves,fullmove:setup.fullmoves,isChess960:setup.variant===undefined?variant:setup.variant==="chess960"});}
 catch{return null;}
}

export function nativeRights(b:Board96):SquareSet{
 let lo=0,hi=0;
 for(let i=0;i<4;i++){const r=b.castleRookSquare(i);if(r!==undefined){if(r<32)lo|=1<<r;else hi|=1<<(r-32);}}
 return new SquareSet(lo,hi);
}
export function nativeWord(move:NormalMove):number {
 const p=move.promotion===undefined?0:roles.indexOf(move.promotion);
 // Only the four legal promotion roles are representable.
 if(move.promotion!==undefined&&(p<1||p>4))return -1;
 if(!Number.isInteger(move.from)||!Number.isInteger(move.to)||move.from<0||move.from>63||move.to<0||move.to>63)return -1;
 return move.from|(move.to<<6)|(p<<12);
}
export function nativeMove(word:number):NormalMove{
 const move:NormalMove={from:word&63,to:(word>>>6)&63};
 if(word>>>12)move.promotion=roles[word>>>12];
 return move;
}
