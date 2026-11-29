// Benchmark-only output-shape adapters. Every playable operation is Board96,
// imported from the actual public root. No reference engine or fallback.
import {Board,packMove,unpackToMove,squareName,parseSquare} from '../../../dist/index.js';
export {INITIAL_FEN,pgnImport,iter,ensureMagicTablesLoaded,magicTablesLoaded} from '../../../dist/index.js';
export {queenAttacks} from '../../../dist/attacks.js';
export function parseFen(fen,opts){try{return {ok:true,value:Board.fromFen(fen,!!opts?.chess960)}}catch(e){return {ok:false,error:{code:e.message}}}}
export const makeFen=b=>b.toFen();
export const pieceAt=(b,s)=>b.pieceAt(s);
export const perft=(b,d)=>b.perft(d);
export const isCheck=b=>b.inCheck(),isCheckmate=b=>b.isCheckmate(),isStalemate=b=>b.isStalemate(),isInsufficientMaterial=b=>b.isInsufficientMaterial();
function word(b,m){const w=packMove(m.from,m.to,m.promotion??0);if(b.isLegal(w))return w;return b.parseUci(makeUci(m));}
export function isLegal(b,m){return word(b,m)!==null;}
export function makeMove(b,m){const c=b.clone(),w=word(b,m);if(w===null)throw Error("illegal move");c.playTrusted(w);return c;}
export function parseSan(s,b){const w=b.parseSan(s,false);return w===null?{ok:false}:{ok:true,value:unpackToMove(w)}}
export function makeSan(m,b){const w=word(b,m);if(w===null)throw Error("illegal move");return b.toSan(w);}
export function parseUci(s){const a=parseSquare(s.slice(0,2)),b=parseSquare(s.slice(2,4)),p=s.length===5?' nbrq'.indexOf(s[4].toLowerCase()):0;return a===undefined||b===undefined||p<0?{ok:false}:{ok:true,value:{from:a,to:b,promotion:p||undefined}};}
export const makeUci=m=>squareName(m.from)+squareName(m.to)+(m.promotion?' nbrq'[m.promotion]:'');
export function allDests(b){const out=new Map();for(const w of b.legalMoves()){const f=w&63,t=(w>>>6)&63,d=out.get(f);if(d){if(t<32)d.lo=(d.lo|(1<<t))>>>0;else d.hi=(d.hi|(1<<(t-32)))>>>0;}else out.set(f,{lo:t<32?(1<<t)>>>0:0,hi:t>=32?(1<<(t-32))>>>0:0});}return out;}
export function occupied(b){const w=new Uint32Array(16);b.readBitboardsInto(w);return {lo:(w[12]|w[14])>>>0,hi:(w[13]|w[15])>>>0};}
