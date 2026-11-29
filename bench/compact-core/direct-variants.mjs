// Generate isolated compact payload variants from the single reference kernel.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as core104 from './direct-core.mjs';
const src=readFileSync(new URL('./direct-core.mjs',import.meta.url),'utf8');
function replace(s,a,b){assert(s.includes(a),a);return s.replace(a,b);}
async function create(bytes){
  let s=src;
  s=replace(s,'new Uint32Array(26)','new Uint32Array('+bytes/4+')');
  s=replace(s,'  w[PROMOTED]=b.promoted.lo;w[PROMOTED+1]=b.promoted.hi;return w;','  if((b.promoted.lo|b.promoted.hi)!==0)return null;return w;');
  s=replace(s,'  b.promoted.lo=w[PROMOTED];b.promoted.hi=w[PROMOTED+1];','  b.promoted.lo=0;b.promoted.hi=0;');
  s=s.replaceAll('clear(w,PROMOTED,from);','').replaceAll('clear(w,PROMOTED,rf);','').replaceAll('clear(w,PROMOTED,capSq);','');
  if(bytes===88){
    s=replace(s,'HALF=20,FULL=21,META=22','HALF=20,FULL=20,META=21');
    s=replace(s,'x<0xffffffff','x<65535');
    s=replace(s,'w[HALF]=b.halfmoves;w[FULL]=b.fullmoves;','w[HALF]=(b.halfmoves&65535)|(b.fullmoves<<16);');
    s=replace(s,'b.halfmoves=w[HALF];b.fullmoves=w[FULL];','b.halfmoves=w[HALF]&65535;b.fullmoves=w[FULL]>>>16;');
    s=replace(s,'if(w[HALF]===0xffffffff||w[FULL]===0xffffffff)return false;','const half=w[HALF]&65535,full=w[FULL]>>>16;if(half===65535||full===65535)return false;');
    s=replace(s,'w[HALF]++;w[FULL]++;','w[HALF]=(half+1)|((full+1)<<16);');
    s=replace(s,'w[HALF]=role===0||capture>=0?0:w[HALF]+1;w[FULL]+=us;','w[HALF]=(role===0||capture>=0?0:half+1)|((full+us)<<16);');
  }
  const dir=resolve('tmp/direct-core-variants');mkdirSync(dir,{recursive:true});
  const path=resolve(dir,'core'+bytes+'.mjs');writeFileSync(path,s);
  return import(pathToFileURL(path).href);
}
export const variants=[{name:'104',bytes:104,api:core104},{name:'96',bytes:96,api:await create(96)},{name:'88',bytes:88,api:await create(88)}];
