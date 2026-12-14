// MIT GigaChess. Geometric relations on native split32 masks.
import type { Board96, NativeColor } from "./nativeBoard96.js";
import * as a from "./attacks.js";
import * as s from "./squareSet.js";
import type { SquareSet } from "./squareSet.js";
import type { Color as LegacyColor } from "./types.js";

function square(n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > 63) throw Error("Board96 square");
}
function side(c: NativeColor): void {
  if (c !== 0 && c !== 1) throw Error("Board96 color");
}
export function attacksFrom(from: number, color: NativeColor, role: number, occupied: SquareSet): SquareSet {
  square(from); side(color);
  switch (role) {
    case 0: { const x = a.pawnAttacks((1-color) as LegacyColor, from); return {lo:x.lo>>>0,hi:x.hi>>>0}; }
    case 1: { const x = a.knightAttacks(from); return {lo:x.lo>>>0,hi:x.hi>>>0}; }
    case 2: return a.bishopAttacks(from, occupied);
    case 3: return a.rookAttacks(from, occupied);
    case 4: return a.queenAttacks(from, occupied);
    case 5: { const x = a.kingAttacks(from); return {lo:x.lo>>>0,hi:x.hi>>>0}; }
    default: throw Error("Board96 role");
  }
}
export function geometricAttackers(board: Board96, target: number, color: NativeColor): SquareSet {
  return board.attackersTo(target,color);
}
export function attackersWithOccupancy(board: Board96, target: number, color: NativeColor, occupied: SquareSet): SquareSet {
  return board.attackersTo(target,color,occupied);
}
export function attackerCounts(board: Board96, target: number, color: NativeColor): [number,number,number,number,number,number] {
  const x=board.attackersTo(target,color);
  const count=(r:number)=>{const b=board.roleMask(r);return s.popcountParts(x.lo&b.lo,x.hi&b.hi);};
  return [count(0),count(1),count(2),count(3),count(4),count(5)];
}
export function defenders(board: Board96,target:number):SquareSet {
  square(target);const c=board.colorAt(target);return c===undefined?s.empty():board.attackersTo(target,c);
}
export function legalCaptureOrigins(board: Board96,target:number):SquareSet {
  square(target);const us=board.turn,piece=board.pieceAt(target);
  if(piece?(piece.color===us||piece.role===5):board.epSquare!==target)return s.empty();
  let candidates=board.attackersTo(target,us);
  if(!piece)candidates=s.and(candidates,board.roleMask(0));
  let out=s.empty();
  for(const from of s.iter(candidates)){
    const promo=board.roleAt(from)===0&&(target<8||target>=56)?4:0;
    if(board.isLegal(from|(target<<6)|(promo<<12)))out=s.or(out,s.singleton(from));
  }
  return out;
}
export function between(from:number,to:number):SquareSet{square(from);square(to);return a.between(from,to);}
export function line(from:number,to:number):SquareSet{square(from);square(to);return a.lineRay(from,to);}
export interface LineRelation {readonly slider:number;readonly blocker:number;readonly target:number}
export function singleBlockerLines(board:Board96,target:number,color:NativeColor):LineRelation[]{
  square(target);side(color);
  const own=board.colorMask(color),q=board.roleMask(4),occ=board.occupiedMask();
  const diag=s.and(s.or(board.roleMask(2),q),a.emptyBishopRays[target]);
  const orth=s.and(s.or(board.roleMask(3),q),a.emptyRookRays[target]);
  const out:LineRelation[]=[];
  for(const slider of s.iter(s.and(own,s.or(diag,orth)))){
    const blocks=s.and(a.between(target,slider),occ);
    if(s.popcount(blocks)===1)out.push({slider,blocker:s.first(blocks)!,target});
  }
  return out;
}
export function absolutePins(board:Board96,color:NativeColor):{orthogonal:SquareSet;diagonal:SquareSet}{
  side(color);
  const king=board.kingSquare(color),enemy=(1-color) as NativeColor;
  let orthogonal=s.empty(),diagonal=s.empty();
  for(const rel of singleBlockerLines(board,king,enemy)){
    if(board.colorAt(rel.blocker)!==color)continue;
    if((king&7)===(rel.slider&7)||(king>>>3)===(rel.slider>>>3))orthogonal=s.or(orthogonal,s.singleton(rel.blocker));
    else diagonal=s.or(diagonal,s.singleton(rel.blocker));
  }
  return {orthogonal,diagonal};
}
export function xrayFrom(from:number,color:NativeColor,role:number,occupied:SquareSet,removed:SquareSet):SquareSet{
  return s.minus(attacksFrom(from,color,role,s.minus(occupied,removed)),attacksFrom(from,color,role,occupied));
}
export function xrayAttackers(board:Board96,target:number,color:NativeColor,removed:SquareSet):SquareSet{
  return s.minus(board.attackersTo(target,color,s.minus(board.occupiedMask(),removed)),board.attackersTo(target,color));
}
export function newlyUncoveredAttackers(before:Board96,after:Board96,target:number,color:NativeColor):SquareSet{
  let stationary=s.empty();
  for(let role=0;role<6;role++)stationary=s.or(stationary,s.and(before.roleMask(role),after.roleMask(role)));
  stationary=s.and(stationary,s.and(before.colorMask(color),after.colorMask(color)));
  return s.and(stationary,s.minus(after.attackersTo(target,color),before.attackersTo(target,color)));
}
export function newlyUncoveredCheckers(before:Board96,after:Board96,checked:NativeColor):SquareSet{
  side(checked);return newlyUncoveredAttackers(before,after,after.kingSquare(checked),(1-checked) as NativeColor);
}
