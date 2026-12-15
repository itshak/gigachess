import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../dist/reference/legacy.js';
import {Board96} from '../dist/nativeBoard96.js';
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
function rank(cells){let out='',gap=0;for(const c of cells){if(!c)gap++;else{if(gap)out+=gap;gap=0;out+=c;}}return out+(gap?gap:'');}
let positions=0,transitions=0,castles=0;
const oracle=process.env.BOARD96_ORACLE,inputs=[],outputs=[],labels=[];
let oracleTransitions=0,realGamePositions=0;
const hex=b=>Buffer.from(b).toString('hex');
function verifyRust(b,fen){
 if(!oracle)return;
 const moves=[...b.legalMoves()];if(b.isLegal(65535))moves.push(65535);moves.sort((a,b)=>a-b);
 oracleTransitions+=moves.length;
 inputs.push(hex(b.toBinary()));labels.push(fen);
 const c=b.clone();let line='';
 for(const word of moves){b.copyInto(c);c.playTrusted(word);line+=word.toString(16).padStart(4,'0')+':'+hex(c.toBinary())+';';}
 outputs.push(line);
}
function verify(fen,deep){
 const b=Board96.fromFen(fen),r=Board.fromFen(fen,{chess960:true}),o=Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
 const expected=[];for(const [from,dests] of o.allDests())for(const to of dests)expected.push(makeUci({from,to}));
 const moves=[...b.legalMoves()],root=b.toBinary(),prior=b.clone();
 verifyRust(b,fen);
 assert.deepEqual(moves.map(w=>b.toUci(w)).sort(),expected.sort(),fen);
 if(deep)assert.equal(b.perft(2),perft(o,2),fen);
 for(const word of moves){
  const isCastle=b.roleAt(word&63)===5&&b.colorAt((word>>>6)&63)===b.turn;
  if(isCastle){castles++;assert.match(b.toSan(word),/^O-O/);}
  const u=r.makeMove(word);b.makeMove(word,prior);
  assert.equal(b.zobristHex(),r.zobristHex(),fen+' '+word);
  assert.deepEqual(Board96.fromBinary(b.toBinary()).toBinary(),b.toBinary());
  b.unmakeMove(prior);r.unmakeMove(u);assert.deepEqual(b.toBinary(),root);transitions++;
 }
 positions++;
}
let count=0;
for(const row of backranks()){
 count++;
 const rooks=[...row].flatMap((x,i)=>x==='R'?[i]:[]),rights=rooks.map(i=>String.fromCharCode(65+i)).join('');
 verify(row.toLowerCase()+'/pppppppp/8/8/8/8/PPPPPPPP/'+row+' w '+rights+rights.toLowerCase()+' - 0 1',true);
 const cells=[...row].map(x=>x==='K'||x==='R'?x:''),enemyFile=[0,1,2,3,4,5,6,7].find(x=>!rooks.includes(x));
 const enemy=Array(8).fill('');enemy[enemyFile]='k';
 verify(rank(enemy)+'/8/8/8/8/8/8/'+rank(cells)+' w '+rights+' - 0 1',false);
 verify(rank(cells.map(x=>x.toLowerCase()))+'/8/8/8/8/8/8/'+rank(enemy.map(x=>x.toUpperCase()))+' b '+rights.toLowerCase()+' - 0 1',false);
}
assert.equal(count,960);
let adversarial=0,seed=0x40bcd175;
const rand=n=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
// Add attacked Chess960 castling geometry with enemy slider/knight placements.
// Root legality is validated before invoking the independent oracle.
if(oracle){
 for(let n=0;n<3000;n++){
   const k=1+rand(6),rl=rand(k),rr=k+1+rand(7-k),cells=Array(64).fill('');
   cells[k]='K';cells[rl]='R';cells[rr]='R';const black=56+rand(8);cells[black]='k';
   for(let j=0;j<3;j++){const sq=8+rand(48);if(!cells[sq])cells[sq]='rnbq'[rand(4)];}
   const fen=Array.from({length:8},(_,i)=>rank(cells.slice((7-i)*8,(8-i)*8))).join('/')+' w '+String.fromCharCode(65+rl,65+rr)+' - 0 1';
   let b;try{b=Board96.fromFen(fen);}catch{continue;}
   verifyRust(b,fen);adversarial++;
 }
 // Add a deterministic multi-ply sequence from the actual CC0 real corpus.
 if(process.env.BOARD96_ORACLE_EXTENDED==='1'){
  const {realCorpus}=await import('../bench/compact-core/real-corpus.mjs');
  const {games}=await realCorpus(256);
  for(const words of games.slice(0,12)){
   const b=Board96.fromFen();
   for(const word of words){
    verifyRust(b,b.toFen());realGamePositions++;
    const prior=b.toBinary(),undo=b.clone(),san=b.toSan(word);
    assert.equal(b.parseSan(san),word);assert.equal(b.parseUci(b.toUci(word)),word);
    b.makeMove(word,undo);const after=b.toBinary();
    b.unmakeMove(undo);assert.deepEqual(b.toBinary(),prior);
    b.playTrusted(word);assert.deepEqual(b.toBinary(),after);
   }
   verifyRust(b,b.toFen());realGamePositions++;
  }
  assert(oracleTransitions>=68000);
 }
 const p=spawnSync(oracle,[],{input:inputs.join('\n')+'\n',encoding:'utf8',maxBuffer:80*1024*1024});
 assert.equal(p.status,0,p.stderr);
 const rows=p.stdout.trimEnd().split('\n');assert.equal(rows.length,outputs.length);
 let differences=[];
 for(let i=0;i<rows.length;i++)if(rows[i]!==outputs[i]){
   const a=new Set(rows[i].split(';')),b=new Set(outputs[i].split(';'));
   differences.push({fen:labels[i],rustOnly:[...a].filter(x=>!b.has(x)).slice(0,2),jsOnly:[...b].filter(x=>!a.has(x)).slice(0,2)});
 }
 assert.equal(differences.length,0,JSON.stringify(differences.slice(0,5),null,2));
}
console.log({backranks:count,positions,transitions,castles,adversarial,oraclePositions:inputs.length,oracleTransitions,realGamePositions});
