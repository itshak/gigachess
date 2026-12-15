// Separate V8 process per arm and lane; no shared inline caches.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2),names=args.map(a=>a.split('=')[0]);
assert.deepEqual(names,names.length===5?['A','A2','B','F','R']:['A','A2','B','F']);
const lanes=(process.env.PRIMITIVE_LANES??'legality,fenParse,fenWrite,binaryRead,binaryWrite,sanParse,sanWrite,perft').split(',');
const blocks=Number(process.env.REPLAY_BLOCKS??(names.length===5?40:32)),warmups=Number(process.env.PRIMITIVE_WARMUPS??(names.length===5?15:12));
assert(Number.isInteger(blocks)&&blocks>=4&&blocks%names.length===0);
assert(Number.isInteger(warmups)&&warmups>=4&&warmups%names.length===0);
let seed=0x6cc8123a;
function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)%n;}
function median(a){const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function interval(a){const e=[];for(let i=0;i<10000;i++)e.push(median(a.map(()=>a[rand(a.length)])));e.sort((a,b)=>a-b);return [e[250],e[9749]];}
function receive(p,request){return new Promise((resolve,reject)=>{
 const cleanup=()=>{p.off('message',ok);p.off('exit',bad);p.off('error',err);};
 const ok=m=>{cleanup();resolve(m);},bad=(code,signal)=>{cleanup();reject(Error('worker exited '+code+'/'+signal));},err=e=>{cleanup();reject(e);};
 p.once('message',ok);p.once('exit',bad);p.once('error',err);if(request)p.send(request);
});}
const results={};
for(const lane of lanes){
 const workers=[],metadata={},raw=Object.fromEntries(names.map(n=>[n,[]])),orders=[];
 try{
  for(const arg of args){
   const p=fork(fileURLToPath(new URL('./primitive-regression.mjs',import.meta.url)),[arg],{env:{...process.env,PRIMITIVE_WORKER:'1',PRIMITIVE_LANES:lane,PRIMITIVE_REPS_MULTIPLIER:process.env.PRIMITIVE_REPS_MULTIPLIER??'20'},stdio:['ignore','inherit','inherit','ipc']});
   workers.push(p);metadata[arg.split('=')[0]]=await receive(p);
  }
  for(const key of ['corpus','input','digest','count','reps'])assert.equal(new Set(Object.values(metadata).map(v=>v[key])).size,1,lane+' '+key);
  assert.equal(new Set(Object.values(metadata).map(v=>v.pid)).size,names.length);
  let base=[];
  for(let k=-warmups;k<blocks;k++){
   const rotation=(k+warmups)%names.length;
   if(rotation===0){base=names.map((_,i)=>i);for(let j=base.length-1;j>0;j--){const i=rand(j+1);[base[j],base[i]]=[base[i],base[j]];}}
   const order=base.map((_,i)=>base[(i+rotation)%base.length]);
   if(k>=0)orders.push(order.map(i=>names[i]));
   const samples=[];
   for(const i of order){const s=await receive(workers[i],'sample');assert(s.wallMs>0&&s.cpuMs>0);samples.push(s.sink);if(k>=0)raw[names[i]].push(s);}
   assert.equal(new Set(samples).size,1,lane+' timed sink');
  }
  const ratios={};
  for(const [ref,arm] of [['A','A2'],['A','B'],['A2','B'],['F','B'],...(names.length===5?[['A','R'],['A2','R'],['B','R'],['F','R']]:[])]){
   const a=raw[ref].map((x,i)=>x.wallMs/raw[arm][i].wallMs),c=raw[ref].map((x,i)=>x.cpuMs/raw[arm][i].cpuMs);
   ratios[arm+'/'+ref]={wallMedian:median(a),wallCI95:interval(a),cpuMedian:median(c),cpuCI95:interval(c)};
  }
  results[lane]={metadata,orders,raw,ratios};
 }finally{for(const p of workers){if(p.connected)p.send('stop');else p.kill();}}
}
console.log(JSON.stringify({blocks,warmups,method:'separate persistent V8 processes, shuffled Latin square, paired median bootstrap',results},null,2));
