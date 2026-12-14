// MIT GigaChess. Necessary forward reachability conditions only.
import type { Board96, NativeColor } from "./nativeBoard96.js";
import {and,popcount,minus,isEmpty,type SquareSet} from "./squareSet.js";
type Counts={home:SquareSet; men:number; pawns:number; roles:number[]};
function signature(board:Board96,color:NativeColor):Counts {
  const own=board.colorMask(color),pawns=and(own,board.roleMask(0));
  const home=color===1?{lo:0xff00,hi:0}:{lo:0,hi:0xff0000};
  return {home:and(pawns,home),men:popcount(own),pawns:popcount(pawns),
    roles:[1,2,3,4].map(r=>popcount(and(own,board.roleMask(r))))};
}
/** Retains only privately owned target counts, not a live board or mask. */
export class ReachSignature {
  readonly #white:Counts;
  readonly #black:Counts;
  private constructor(target:Board96){this.#white=signature(target,1);this.#black=signature(target,0);}
  static fromBoard(target:Board96):ReachSignature{return new ReachSignature(target);}
  unreachableFrom(current:Board96):boolean {
    for(const color of [0,1] as const){
      const target=color===1?this.#white:this.#black;
      const now=signature(current,color);
      if(!isEmpty(minus(target.home,now.home))||now.men<target.men||now.pawns<target.pawns)return true;
      let deficit=0;
      for(let i=0;i<4;i++)deficit+=Math.max(0,target.roles[i]-now.roles[i]);
      if(deficit>now.pawns-target.pawns)return true;
    }
    return false;
  }
}
/** Lost rights never return. A variant mismatch supplies no proof. */
export function castlingRightsUnreachableFrom(target:Board96,current:Board96):boolean {
  if(target.variant!==current.variant)return false;
  if(target.castlingRights&~current.castlingRights)return true;
  if(target.isChess960)for(let i=0;i<4;i++){
    const required=target.castleRookSquare(i);
    if(required!==undefined&&required!==current.castleRookSquare(i))return true;
  }
  return false;
}
