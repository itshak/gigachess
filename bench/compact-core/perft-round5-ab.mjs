// Isolate shared-mask perft, hoisted attacker masks, paired writes and XOR.
// Generated from the original MIT prototype; no runtime feature toggles.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Board,ensureMagicTablesLoaded} from '../../dist/reference/legacy.js';
const {compactPerft}=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2])).href):await import('../../dist/perftCompact.js');
import {sharedPerftHoisted} from './perft-shared-hoisted.mjs';
await ensureMagicTablesLoaded();
if(process.argv[2])await (await import(pathToFileURL(resolve(process.argv[2],"../attacks.js")).href)).ensureMagicTablesLoaded();
const src=readFileSync(new URL('./perft-shared-hoisted.mjs',import.meta.url),'utf8');
const dir=resolve('tmp/perft-round5');mkdirSync(dir,{recursive:true});
function replace(s,a,b){assert(s.includes(a),a);return s.replace(a,b);}
function build(kind){
 let s=src;
 // Keep role/color intersections outside repeated king destination tests.
 if(kind.includes('masks')){
   const a=s.indexOf('function attacked('),b=s.indexOf('function generate(',a);
   const old=s.slice(a,b);
   let attack=old.replace('function attacked(bb, target, enemy, occ, removedPawnLo = 0, removedPawnHi = 0) {\n    const enemyLo = bb[W + enemy / 6], enemyHi = bb[W + enemy / 6 + 1];','function attackedMasks(m, target, us, occ, removedPawnLo = 0, removedPawnHi = 0) {').replace('(1 - enemy / 12)','us');
   const map={P:'p',N:'n',K:'k',B:'b',R:'r',Q:'q'};
   for(const [r,f] of Object.entries(map)){
     attack=attack.replaceAll('(bb['+r+'] & enemyLo)','m.'+f+'Lo').replaceAll('(bb['+r+' + 1] & enemyHi)','m.'+f+'Hi');
   }
   assert(!attack.includes('bb['));
   s=s.slice(0,a)+old+attack+s.slice(b);
   const start='    const occ = { lo: ownLo | enemyLo, hi: ownHi | enemyHi }, ks = s.king[us];';
   s=replace(s,start,start+'\n    const masks={'+Object.entries(map).flatMap(([r,f])=>[f+'Lo:bb['+r+']&enemyLo',f+'Hi:bb['+r+'+1]&enemyHi']).join(',')+'};');
   const i=s.indexOf('function generate('),j=s.indexOf('function play(',i);
   const g=s.slice(i,j).replaceAll('attacked(bb, to, enemy, ko)','attackedMasks(masks, to, us, ko)').replaceAll('attacked(bb, offset + 5, enemy, ko)','attackedMasks(masks, offset + 5, us, ko)').replaceAll('attacked(bb, offset + 6, enemy, ko)','attackedMasks(masks, offset + 6, us, ko)').replaceAll('attacked(bb, offset + 3, enemy, ko)','attackedMasks(masks, offset + 3, us, ko)').replaceAll('attacked(bb, offset + 2, enemy, ko)','attackedMasks(masks, offset + 2, us, ko)').replaceAll('attacked(bb, ks, enemy, eo, bitLo[cap], bitHi[cap])','attackedMasks(masks, ks, us, eo, bitLo[cap], bitHi[cap])');
   s=s.slice(0,i)+g+s.slice(j);
 }
 if(kind.includes('xor')){
  s=replace(s,'    bb[idx] &= ~fl;\n    bb[idx + 1] &= ~fh;\n    bb[final] |= tl;\n    bb[final + 1] |= th;\n    bb[ownOcc] = (bb[ownOcc] & ~fl) | tl;\n    bb[ownOcc + 1] = (bb[ownOcc + 1] & ~fh) | th;',`    if(promo){bb[idx]&=~fl;bb[idx+1]&=~fh;bb[final]|=tl;bb[final+1]|=th;}
    else{bb[idx]^=fl|tl;bb[idx+1]^=fh|th;}
    bb[ownOcc]^=fl|tl;bb[ownOcc+1]^=fh|th;`);
  // specialize capture scan to the occupied half
  s=replace(s,`            for (let r = 0; r < 12; r += 2) {
                if (((bb[r] & cl) | (bb[r + 1] & ch)) !== 0) {
                    bb[r] &= ~cl;
                    bb[r + 1] &= ~ch;
                    break;
                }
            }`,`            const half=cap>>>5,bit=1<<(cap&31);
            for(let r=half;r<12;r+=2)if(bb[r]&bit){bb[r]&=~bit;break;}`);
 }
 if(kind.includes('pair')){
   s=replace(s,`                        while (ts) {
                            const to = h * 32 + 31 - Math.clz32(ts & -ts);
                            ts &= ts - 1;
                            out[count++] = from | (to << 6) | (role << 16);
                        }`,`                        const base=from|(role<<16),off=h*32+31;
                        while(ts){
                            const first=off-Math.clz32(ts&-ts);ts&=ts-1;
                            out[count++]=base|(first<<6);
                            if(ts){const second=off-Math.clz32(ts&-ts);ts&=ts-1;out[count++]=base|(second<<6);}
                        }`);
 }
 if(kind.includes('manualcopy')){
    s=replace(s,'    bb.set(s.bb);\n    t.king.set(s.king);','    for(let i=0;i<16;i++)bb[i]=s.bb[i];\n    t.king[0]=s.king[0];t.king[1]=s.king[1];');
 }
 const path=resolve(dir,kind+'.mjs');writeFileSync(path,s);return import(pathToFileURL(path).href).then(m=>m.sharedPerftHoisted);
}
const configs=[{name:'control',fn:compactPerft},{name:'shared-hoisted',fn:sharedPerftHoisted}];
for(const kind of ['masks','xor','masks-xor','masks-xor-pair','masks-xor-pair-manualcopy'])configs.push({name:kind,fn:await build(kind)});
const positions=[];
for(const file of ['perftsuite.epd','wac_150.epd'])for(const line of readFileSync(new URL('../data/'+file,import.meta.url),'utf8').trim().split(/\r?\n/)){
 const b=new Board(line.trim().split(/\s+/).slice(0,4).join(' ')+' 0 1');
 const expected=compactPerft(b,3);if(expected===undefined)continue;
 for(const c of configs)assert.equal(c.fn(b,3),expected,c.name+' '+b.toFen());
 positions.push(b);
}
const lanes={mixed:[positions,3],start:[[new Board()],5],kiwipete:[[new Board('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1')],4],endgame:[[new Board('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1')],5],promotion:[[new Board('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1')],4]};
const med=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)],result={positions:positions.length,lanes:{}};
for(const [name,[boards,depth]] of Object.entries(lanes)){
 const expected=boards.reduce((n,b)=>n+compactPerft(b,depth),0),raw=configs.map(()=>[]);
 function run(i){const start=performance.now();let n=0;for(const b of boards)n+=configs[i].fn(b,depth);const elapsed=performance.now()-start;assert.equal(n,expected,configs[i].name);return elapsed;}
 for(let i=0;i<configs.length;i++)run(i);
 for(let j=0;j<configs.length*2;j++){const o=configs.map((_,i)=>(i+(j>>>1))%configs.length);if(j&1)o.reverse();for(const i of o)raw[i].push(run(i));}
 result.lanes[name]={depth,nodes:expected,results:Object.fromEntries(configs.map(({name},i)=>[name,{speedup:med(raw[0])/med(raw[i]),raw:raw[i]}]))};
}
console.log(JSON.stringify(result,null,2));
