import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import * as g from '../dist/index.js';
import {realCorpus} from '../bench/compact-core/real-corpus.mjs';
const oracle=process.env.GIGACHESS_MOVETEXT_ORACLE;
assert(oracle,'GIGACHESS_MOVETEXT_ORACLE required');
const cases=[],hex=x=>Buffer.from(x).toString('hex'),add=(f,t)=>cases.push([f,t]);
for(const t of [
 '', '*','1. e4 e5 2. Nf3 *','1.e4$1e5','1.e4{hi}e5','1.e4;hello\r\ne5','1.e4(e3(d3))e5',
 '1.e4{unicode ♟}e5','1.e4!?e5','1.e4$1{comment}(1.d4 d5 (1...Nf6))e5 2.Nf3 *',
 '1.Pe2e4 e7e5 2.Ng1f3','1.e4 e5 2.Nf3+','1.e4 e5 2.Nxf3',
 '1.e4}','1.e4 )','1.e4{unclosed','1.e4 (e3','1.e4$','1.e4 ($)','1.e4 e6 2.e5 h9','ZO','1.e4 e5 * 2.Nf3',
 '1.e4$146e5','1.e4{hello}$1(e3 (d3))e5; ignored\n2.Nf3!?*','1.e4 $x','1.e4 (e3 {unterminated'
])add(g.INITIAL_FEN,t);
for(const [fen,number] of [
 ['4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1','1.'],
 ['r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1','1...'],
 ['4k3/8/8/8/8/8/8/RK5R w AH - 0 1','1.'],
 ['rk5r/8/8/8/8/8/8/4K3 b ah - 0 1','1...']
])for(const t of ['O-O','0-0','OO','00','O-O-O','0-0-0','OOO','000'])for(const suffix of ['', '+','!'])add(fen,number+t+suffix+'$1*');
const {games}=await realCorpus(256);
for(const words of games.slice(0,100))add(g.INITIAL_FEN,g.moves2ToSanMovetext(g.INITIAL_FEN,words));
const input=cases.map(([f,t])=>hex(f)+'\t'+hex(t)).join('\n')+'\n';
const p=spawnSync(oracle,[],{input,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(p.status,0,p.stderr);
const outputs=p.stdout.trimEnd().split('\n');assert.equal(outputs.length,cases.length);
let passed=0,rejected=0;const mismatch=[];
for(let i=0;i<cases.length;i++){
 const [fen,text]=cases[i];let actual;
 try{actual='ok\t'+hex(g.parseMovetextToMoves2(fen,text));passed++;}catch(e){assert(e instanceof g.Moves2SanError);actual='err\t'+e.ply+'\t'+hex(e.token);rejected++;}
 if(actual!==outputs[i])mismatch.push({fen,text,expected:outputs[i],actual});
}
assert.equal(mismatch.length,0,JSON.stringify(mismatch.slice(0,6),null,2));
console.log({cases:cases.length,accepted:passed,rejected,realGames:100,exactOutputAndErrorParity:true});
