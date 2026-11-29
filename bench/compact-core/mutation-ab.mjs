// Isolated, reproducible generated JS variants of the compiled Board.
// No production dispatch, module-global feature flag or runtime changes.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import * as control from '../../dist/reference/legacy.js';
const configs=['quiet-xor','capture-xor','checked-role','combined'];
const roles=['pawn','knight','bishop','rook','queen','king'];
const source=readFileSync(new URL('../../dist/reference/board.js',import.meta.url),'utf8');
const anchor='        this._clearSquare(from);\n        if (capturedSq >= 0) {';
const end='        let newCastling;';
const roleExpr=r=>roles.map((name,i)=>i===5?'this.king':r+' === '+i+' ? this.'+name+' : ').join('');
function variant(name) {
  let s=source;
  if (name!=='checked-role') {
    const begin=s.indexOf(anchor), stop=s.indexOf(end,begin);
    assert(begin>=0&&stop>begin);
    const capture=name!=='quiet-xor';
    const body=`        if (!captureUndo && from !== to && !isCastling && !isEnPassant && promoRole === null &&
          this.colorAt(from) === us && (capturedSq < 0 ${capture?'|| this.colorAt(to) === them':''})) {
            const fl = from < 32 ? 1 << from : 0, fh = from >= 32 ? 1 << (from-32) : 0;
            const tl = to < 32 ? 1 << to : 0, th = to >= 32 ? 1 << (to-32) : 0;
            const own = us === 0 ? this.white : this.black;
            const moving = ${roleExpr('movingRole')};
            if (capturedSq >= 0) {
                const enemy = us === 0 ? this.black : this.white;
                const captured = ${roleExpr('capturedRole')};
                enemy.lo &= ~tl; enemy.hi &= ~th;
                captured.lo &= ~tl; captured.hi &= ~th;
                this.occupied.lo &= ~fl; this.occupied.hi &= ~fh;
                this.promoted.lo &= ~tl; this.promoted.hi &= ~th;
            } else {
                this.occupied.lo ^= fl | tl; this.occupied.hi ^= fh | th;
            }
            own.lo ^= fl | tl; own.hi ^= fh | th;
            moving.lo ^= fl | tl; moving.hi ^= fh | th;
            this.promoted.lo &= ~fl; this.promoted.hi &= ~fh;
            if (movingRole === 5) this.kingSq[us] = to;
        } else {
`;
    s=s.slice(0,begin)+body+s.slice(begin,stop)+'        }\n'+s.slice(stop);
  }
  if(name==='checked-role'||name==='combined'){
    const before='if (!b._isLegalReplayWord(moves[i])) {';
    assert(s.includes(before));
    s=s.replace(before,'const role = b._validatedReplayRole(moves[i]);\n            if (role < 0) {');
    s=s.replace('b._makeMoveCore(moves[i], true, false);\n        }\n        return b;\n    }\n    /** Reject','b._makeMoveCore(moves[i], true, false, role);\n        }\n        return b;\n    }\n    /** Reject');
    s=s.replace('_isLegalReplayWord(word) {','_isLegalReplayWord(word) { return this._validatedReplayRole(word) >= 0; }\n    _validatedReplayRole(word) {')
    const start=s.indexOf('    _validatedReplayRole(word)'),stop=s.indexOf('    get board()',start);
    let val=s.slice(start,stop).replace('return isNullMoveLegal(this);','return isNullMoveLegal(this) ? 6 : -1;').replaceAll('return false;','return -1;').replace('return isLegalKnownRole(this, from, to, role);','return isLegalKnownRole(this, from, to, role) ? role : -1;');
    s=s.slice(0,start)+val+s.slice(stop);
    s=s.replace('_makeMoveCore(moveWord, updateHash, captureUndo = true) {','_makeMoveCore(moveWord, updateHash, captureUndo = true, knownRole) {');
    s=s.replace('const movingRole = this.roleAt(from);','const movingRole = knownRole ?? this.roleAt(from);');
  }
  const dir=resolve('tmp/mutation-variants',name);
  mkdirSync(dir,{recursive:true});
  cpSync(resolve('dist'),dir,{recursive:true});
  writeFileSync(resolve(dir,'board.js'),s);
  return import(pathToFileURL(resolve(dir,'index.js')).href);
}
const apis=[control,...await Promise.all(configs.map(variant))];
await Promise.all(apis.map(a=>a.ensureZobristLoaded()));
await Promise.all(apis.map(a=>a.ensureMagicTablesLoaded()));
const rows=readFileSync(new URL('../../tests/data/replay-state-v1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(l=>!l.startsWith('#'));
function snap(b){let p=b.toPosition();p.castling={...p.castling,white:[...p.castling.white],black:[...p.castling.black]};return p;}
for(const row of rows){
  const [kind,fen,san,hex,after,key]=row.split('\t'),word=parseInt(hex,16);
  const expected=control.Board.fromMoves2(Uint16Array.of(word),fen,kind==='960');
  for(const a of apis)for(const method of ['fromMoves2','fromMoves2Checked']){
    const b=a.Board[method](Uint16Array.of(word),fen,kind==='960');
    assert.deepEqual(snap(b),snap(expected),row);
  }
}
let seed=0x1b29c031;
const games=[];
const digest=createHash('sha256');
for(let g=0;g<96;g++){
  const bs=apis.map(a=>new a.Board()),words=[];
  for(let i=0;i<120;i++){
    const legal=bs[0].legalMoves(); if(!legal.length)break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const w=legal[seed%legal.length];words.push(w);digest.update(Uint8Array.of(w&255,w>>>8));
    bs[0].makeMove(w);
    const expected=snap(bs[0]);
    for(let j=1;j<bs.length;j++){bs[j]._makeMoveCore(w,true,false);assert.deepEqual(snap(bs[j]),expected,configs[j-1]);}
  }
  games.push({words:Uint16Array.from(words),state:snap(bs[0])});
}
for(const g of games)for(const a of apis)for(const method of ['fromMoves2','fromMoves2Checked'])assert.deepEqual(snap(a.Board[method](g.words)),g.state);
const plies=games.reduce((n,g)=>n+g.words.length,0), result={node:process.version,arch:process.arch,platform:process.platform,plies,digest:digest.digest('hex'),lanes:{}};
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
let sink=0;
for(const method of ['fromMoves2','fromMoves2Checked','makeMove']){
  const measure=(a,reps=5)=>{const start=performance.now();for(let r=0;r<reps;r++)for(const g of games){
    let b;
    if(method==='makeMove'){b=new a.Board();for(const w of g.words)b.makeMove(w);}
    else b=a.Board[method](g.words);
    sink^=b.zobristLo;
  }return (performance.now()-start)*1e6/(plies*reps);};
  for(const a of apis)measure(a,5);
  const samples=apis.map(()=>[]);
  for(let round=0;round<10;round++){
    const order=apis.map((_,i)=>(i+Math.floor(round/2))%apis.length);
    if(round%2)order.reverse();
    for(const i of order)samples[i].push(measure(apis[i]));
  }
  result.lanes[method]=Object.fromEntries(['control',...configs].map((name,i)=>[name,{speedup:median(samples[0])/median(samples[i]),raw:samples[i]}]));
}
result.sink=sink;
console.log(JSON.stringify(result,null,2));
