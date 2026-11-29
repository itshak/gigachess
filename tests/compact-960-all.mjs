import assert from 'node:assert/strict';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded,calculateZobrist} from '../dist/reference/legacy.js';
import {Chess} from 'chessops/chess';
import {parseFen} from 'chessops/fen';
import {makeUci} from 'chessops/util';
import {perft} from 'chessops/debug';
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
function* backranks(){
 for(const b1 of [0,2,4,6])for(const b2 of [1,3,5,7])for(let q=0;q<8;q++){
  if(q===b1||q===b2)continue;
  const left=Array.from({length:8},(_,i)=>i).filter(i=>i!==b1&&i!==b2&&i!==q);
  for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){
    const row=Array(8).fill('');row[b1]=row[b2]='B';row[q]='Q';row[left[i]]=row[left[j]]='N';
    const rem=left.filter((_,k)=>k!==i&&k!==j);row[rem[0]]='R';row[rem[1]]='K';row[rem[2]]='R';
    yield row.join('');
  }
 }
}
const rows=[...backranks()];assert.equal(rows.length,960);assert.equal(new Set(rows).size,960);
let positions=0,castles=0,transitions=0;
function rank(cells){let out='',gap=0;for(const c of cells){if(!c)gap++;else{if(gap)out+=gap;gap=0;out+=c;}}return out+(gap?gap:'');}
function norm(b){const p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
function verify(fen,doPerft){
 const b=Board.fromFen(fen,{chess960:true}),o=Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
 const expected=[];for(const [from,dests] of o.allDests())for(const to of dests)expected.push(makeUci({from,to}));
 const actual=[...b.legalMoves()];assert.deepEqual(actual.map(w=>b.toUci(w)).sort(),expected.sort(),fen);
 if(doPerft)assert.equal(b.perft(2),perft(o,2),fen);
 const root=norm(b);
 for(const word of actual){
   const isCastle=b.roleAt(word&63)===5&&b.colorAt((word>>>6)&63)===b.turn;
   if(isCastle){castles++;assert.match(b.toSan(word),/^O-O/);}
   const undo=b.makeMove(word);assert.deepEqual(b.zobrist(),calculateZobrist(b));
   b.unmakeMove(undo);assert.deepEqual(norm(b),root);transitions++;
 }
 positions++;
}
for(const row of rows){
 const rooks=[...row].flatMap((x,i)=>x==='R'?[i]:[]),rights=rooks.map(i=>String.fromCharCode(65+i)).join('');
 verify(row.toLowerCase()+'/pppppppp/8/8/8/8/PPPPPPPP/'+row+' w '+rights+rights.toLowerCase()+' - 0 1',true);
 // Strip all pieces except the side-to-move king and rooks; the opponent's
 // king sits on an unoccupied file, so each path/overlap pattern is tested.
 const cells=[...row].map(x=>x==='K'||x==='R'?x:''),enemyFile=[0,1,2,3,4,5,6,7].find(x=>!rooks.includes(x));
 const enemy=Array(8).fill('');enemy[enemyFile]='k';
 verify(rank(enemy)+'/8/8/8/8/8/8/'+rank(cells)+' w '+rights+' - 0 1',false);
 verify(rank(cells.map(x=>x.toLowerCase()))+'/8/8/8/8/8/8/'+rank(enemy.map(x=>x.toUpperCase()))+' b '+rights.toLowerCase()+' - 0 1',false);
}
console.log({backranks:rows.length,positions,transitions,castles});
