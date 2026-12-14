// chess.js-style interface over the sole playable engine, Board96.
import { Board96, INITIAL_FEN, type Variant } from "./nativeBoard96.js";
import { squareName, parseSquare } from "./util.js";
import { packOf, unpackToMove, assertStableMoves2, type PackedMove } from "./packedMove.js";
import type { Move } from "./types.js";
import type { SquareSet } from "./squareSet.js";
import { zobristTablesLoaded, type ZobristKey } from "./zobrist.js";
import { build as buildTreeWrapper, pgnImport as pgnImportData } from "./chesstree.js";
import type { TreeNode, TreeWrapper } from "./chesstree.js";
export { INITIAL_FEN };
export type ColorName = "w" | "b";
/** Baseline-style piece type char. */
export type PieceChar = "p" | "n" | "b" | "r" | "q" | "k";

/** Verbose move object (chessjs-consumer `Move` shape). */
export type VerboseMove = {
  color: ColorName;
  from: string;
  to: string;
  /** Absent on a null move (pass) — a pass moves no piece. */
  piece?: PieceChar;
  captured?: PieceChar;
  promotion?: PieceChar;
  flags: string;
  san: string;
  lan: string;
  before: string;
  after: string;
};

const ROLE_CHARS: Record<number, PieceChar> = {
  0: "p", 1: "n", 2: "b", 3: "r", 4: "q", 5: "k",
};


export type HistoryEntry={readonly before:Board96;readonly after:Board96;readonly word:number;readonly san:string;readonly verbose:VerboseMove};
function fenOf(b:Board96):string{
  const fen=b.toFen();if(b.epSquare===null||b.hasLegalEp())return fen;
  const fields=fen.split(" ");fields[3]="-";return fields.join(" ");
}
function describe(b:Board96,word:number,after:Board96,san:string):VerboseMove{
 const color=b.turn?"w":"b",before=fenOf(b),end=fenOf(after);
 if(word===65535)return {color,from:"",to:"",flags:"",san,lan:"0000",before,after:end};
 const from=word&63,to=(word>>>6)&63,promo=word>>>12,role=b.roleAt(from),target=b.roleAt(to);
 let castling=-1;
 if(role===5)for(let i=b.turn?0:2;i<(b.turn?2:4);i++)if(b.castleRookSquare(i)===to){castling=i;break;}
 const ep=role===0&&b.epSquare===to&&(from&7)!==(to&7)&&target<0;
 const capture=castling<0&&target>=0&&b.colorAt(to)!==b.turn;
 const landing=castling<0?to:(b.turn?0:56)+(castling%2?2:6);
 const flags=castling>=0?(castling%2?"q":"k"):(ep?"e":capture?"c":role===0&&Math.abs(to-from)===16?"b":"n")+(promo?"p":"");
 const result:VerboseMove={color,from:squareName(from),to:squareName(landing),piece:ROLE_CHARS[role],flags,san,lan:squareName(from)+squareName(landing)+(promo?ROLE_CHARS[promo]:""),before,after:end};
 if(ep||capture)result.captured=ep?"p":ROLE_CHARS[target];
 if(promo)result.promotion=ROLE_CHARS[promo];
 return result;
}
export class Chess {
 #board:Board96;
 #history:HistoryEntry[]=[];
 #startFen:string;
 constructor(fen=INITIAL_FEN,variant?:Variant){this.#board=variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant);this.#startFen=this.fen();}
 load(fen:string,variant?:Variant):void{const b=variant===undefined?Board96.fromFen(fen):Board96.fromFenWithVariant(fen,variant);this.#board=b;this.#history=[];this.#startFen=this.fen();}
 reset():void{this.load(INITIAL_FEN);}
 fen():string{return fenOf(this.#board);}
 turn():ColorName{return this.#board.turn?"w":"b";}
 moveNumber():number{return this.#board.fullmove;}
 get boardInstance():Board96{return this.#board.clone();}
 get startFen():string{return this.#startFen;}
 get historyEntries():readonly HistoryEntry[]{return this.#history.map(h=>({...h,before:h.before.clone(),after:h.after.clone(),verbose:{...h.verbose}}));}
 #apply(word:number):VerboseMove{
  const before=this.#board,after=before.clone(),san=before.toSan(word);after.playTrusted(word);
  const verbose=describe(before,word,after,san);this.#history.push({before,after,word,san,verbose});this.#board=after;
  return {...verbose};
 }
 move(input:string|{from:string;to:string;promotion?:string}):VerboseMove|null{
  const b=this.#board;let word:number|null=null;
  if(typeof input==="string"){const token=input.trim();word=b.parseSan(token,false)??b.parseUci(token);}
  else {
   const f=parseSquare(input.from),t=parseSquare(input.to);if(f===undefined||t===undefined)return null;
   const p=input.promotion?" nbrq".indexOf(input.promotion.toLowerCase()):b.roleAt(f)===0&&(t>>>3)===(b.turn?7:0)?4:0;
   if(p<0)return null;word=b.parseUci(squareName(f)+squareName(t)+(p?" nbrq"[p]:""));
  }
  return word===null?null:this.#apply(word);
 }
 moves(options:{square?:string;verbose:true}):VerboseMove[];
 moves(options?:{square?:string;verbose?:false}):string[];
 moves(options?:{square?:string;verbose?:boolean}):string[]|VerboseMove[]{
  const b=this.#board,f=options?.square===undefined?undefined:parseSquare(options.square);
  if(options?.square!==undefined&&f===undefined)return [];
  const out:(string|VerboseMove)[]=[];
  for(const w of b.legalMoves()){if(f!==undefined&&(w&63)!==f)continue;const san=b.toSan(w);if(options?.verbose){const c=b.clone();c.playTrusted(w);out.push(describe(b,w,c,san));}else out.push(san);}
  return out as string[]|VerboseMove[];
 }
 history(options:{verbose:true}):VerboseMove[];
 history(options?:{verbose?:false}):string[];
 history(options?:{verbose?:boolean}):string[]|VerboseMove[]{return options?.verbose?this.#history.map(h=>({...h.verbose})):this.#history.map(h=>h.san);}
 undo():VerboseMove|null{const h=this.#history.pop();if(!h)return null;this.#board=h.before;return {...h.verbose};}
 isCheck():boolean{return this.#board.inCheck();}
 inCheck():boolean{return this.isCheck();}
 isCheckmate():boolean{return this.#board.isCheckmate();}
 isStalemate():boolean{return this.#board.isStalemate();}
 isDrawByFiftyMoves():boolean{return this.#board.isFiftyMoveDraw();}
 isInsufficientMaterial():boolean{return this.#board.isInsufficientMaterial();}
 isThreefoldRepetition():boolean{let n=1;for(const h of this.#history)if(this.#board.equalsForRepetition(h.before)&&++n>=3)return true;return false;}
 isDraw():boolean{return this.isStalemate()||this.isDrawByFiftyMoves()||this.isInsufficientMaterial()||this.isThreefoldRepetition();}
 isGameOver():boolean{return this.isCheckmate()||this.isDraw();}
 get(square:string):{type:PieceChar;color:ColorName}|undefined{const i=parseSquare(square);if(i===undefined)return;const p=this.#board.pieceAt(i);return p?{type:ROLE_CHARS[p.role],color:p.color?"w":"b"}:undefined;}
 board():({square:string;type:PieceChar;color:ColorName}|null)[][]{
  const bytes=new Uint8Array(64);this.#board.readPieces(bytes);
  return Array.from({length:8},(_,r)=>Array.from({length:8},(_,f)=>{const i=(7-r)*8+f,p=bytes[i];return p?{square:squareName(i),type:ROLE_CHARS[(p-1)%6],color:p<=6?"w":"b"}:null;}));
 }
 squareColor(square:string):"light"|"dark"|undefined{const s=parseSquare(square);return s===undefined?undefined:((s&7)+(s>>>3))&1?"light":"dark";}
 perft(depth:number):number{return this.#board.perft(depth);}
 dests(square:string|number):SquareSet{const f=typeof square==="number"?square:parseSquare(square);let lo=0,hi=0;for(const w of this.#board.legalMoves())if((w&63)===f){const t=(w>>>6)&63;if(t<32)lo|=1<<t;else hi|=1<<(t-32);}return {lo:lo>>>0,hi:hi>>>0};}
 allDests():Map<number,SquareSet>{const out=new Map<number,SquareSet>();for(const w of this.#board.legalMoves()){const f=w&63,t=(w>>>6)&63,d=out.get(f)??{lo:0,hi:0};out.set(f,{lo:(d.lo|(t<32?1<<t:0))>>>0,hi:(d.hi|(t>=32?1<<(t-32):0))>>>0});}return out;}
 isLegal(move:Move):boolean{return Number.isInteger(move.from)&&Number.isInteger(move.to)&&move.from>=0&&move.from<64&&move.to>=0&&move.to<64&&(move.promotion==null||[1,2,3,4].includes(move.promotion))&&this.#board.isLegal(packOf(move));}
 play(move:Move):this{if(!this.isLegal(move))throw Error("Illegal move");this.#apply(packOf(move));return this;}
 zobrist():ZobristKey{return zobristTablesLoaded()?this.#board.zobrist():{lo:0,hi:0};}
 zobristHex():string{return zobristTablesLoaded()?this.#board.zobristHex():"0000000000000000";}
 toMoves2():Uint16Array{return Uint16Array.from(this.#history.map(h=>h.word));}
 loadMoves2(input:Uint16Array|Uint8Array,fen=INITIAL_FEN,variant?:Variant):void{
  const candidate=new Chess(fen,variant);
  assertStableMoves2(input);
  const words=input instanceof Uint16Array?input:Uint16Array.from({length:input.byteLength/2},(_,i)=>new DataView(input.buffer,input.byteOffset,input.byteLength).getUint16(i*2,true));
  for(let i=0;i<words.length;i++){const w=words[i];if(!candidate.#board.isLegal(w))throw Error("moves2: illegal ply "+(i+1));candidate.#apply(w);}
  this.#board=candidate.#board;this.#history=candidate.#history;this.#startFen=candidate.#startFen;
 }
 static fromMoves2(input:Uint16Array|Uint8Array,fen=INITIAL_FEN,variant?:Variant):Chess{const c=new Chess(fen,variant);c.loadMoves2(input,fen,variant);return c;}
 static default():Chess{return new Chess();}
 pgn():string{
  const tags=[["Event","?"],["Site","?"],["Date","????.??.??"],["Round","?"],["White","?"],["Black","?"],["Result","*"]];
  if(this.#startFen!==INITIAL_FEN)tags.push(["SetUp","1"],["FEN",this.#startFen]);
  if(this.#board.variant==="chess960")tags.push(["Variant","Chess960"]);
  let n=Number(this.#startFen.split(" ")[5]),white=this.#startFen.split(" ")[1]==="w",text="";
  for(let i=0;i<this.#history.length;i++){if(white)text+=n+". ";else if(i===0)text+=n+"... ";text+=this.#history[i].san+" ";if(!white)n++;white=!white;}
  return tags.map(([k,v])=>'['+k+' "'+v+'"]').join("\n")+"\n\n"+text+"*";
 }
 toTree():TreeWrapper{const root:TreeNode={id:"",ply:0,fen:this.#startFen,uci:"",children:[],...(this.#board.isChess960?{variant:this.#board.variant}:{})};let node=root,ply=0;for(const h of this.#history){const child:TreeNode={id:"AA",ply:++ply,fen:h.after.toFen(),san:h.san,uci:h.before.toUci(h.word),children:[]};node.children.push(child);node=child;}return buildTreeWrapper(root);}
 loadTree(pgn:string):TreeWrapper{const data=pgnImportData(pgn),root=data.treeParts[0];this.load(root?.fen??INITIAL_FEN,root&&data.game.variant.key==="chess960"?"chess960":undefined);let node=root?.children[0];while(node){if(node.san)this.move(node.san);node=node.children[0];}return buildTreeWrapper(root??{id:"",ply:0,fen:INITIAL_FEN,uci:"",children:[]});}
}
