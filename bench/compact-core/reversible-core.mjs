// Research-only reversible compact mutation. Caller owns depth-indexed
// storage; no globals, escaping scratch or public Undo aliasing.
const W=12,P=0,R=6,K=10;
const lo=Int32Array.from({length:64},(_,s)=>s<32?1<<s:0);
const hi=Int32Array.from({length:64},(_,s)=>s>=32?1<<(s-32):0);
function roleAt(w,s){const h=s>>>5,b=1<<(s&31);for(let r=0;r<6;r++)if(w[r*2+h]&b)return r;return -1;}
function toggle(w,i,f,t){w[i]^=lo[f]|lo[t];w[i+1]^=hi[f]|hi[t];}
function clear(w,i,s){w[i]&=~lo[s];w[i+1]&=~hi[s];}
function put(w,i,s){w[i]|=lo[s];w[i+1]|=hi[s];}
export function makeWorkspace(api,root,depth,mode='delta'){
  const words=root.length,meta=words===22?21:22,tail=words-16,stride=mode==='delta'?tail+1:words;
  const arena=new Uint32Array(depth*stride);
  const views=mode==='copy-view'?Array.from({length:depth},(_,i)=>arena.subarray(i*stride,(i+1)*stride)):null;
  function make(w,word,ply){
    const off=ply*stride;
    if(mode!=='delta'){
      arena.set(w,off);
      return api.playStandard(w,word,true);
    }
    for(let i=0;i<tail;i++)arena[off+i]=w[16+i];
    let info=word;
    if(word!==65535){
      const m=w[meta],us=m&1,own=W+us*2,enemy=W+(1-us)*2,rights=(m>>>1)&15,ep=((m>>>5)&127)-1;
      const f=word&63,t=(word>>>6)&63,role=roleAt(w,f),rank=us?56:0;
      let castle=0,cap=-1,capSq=t;
      if(role===5&&f===rank+4){
        if((rights&(1<<(us*2)))&&(t===rank+6||t===rank+7))castle=1;
        else if((rights&(2<<(us*2)))&&(t===rank+2||t===rank))castle=2;
      }
      if(!castle){
        if(role===0&&t===ep&&(f&7)!==(t&7))capSq=t+(us?8:-8);
        if((w[enemy]&lo[capSq])|(w[enemy+1]&hi[capSq]))cap=roleAt(w,capSq);
      }
      info|=(role<<16)|((cap+1)<<19)|(capSq<<22)|(castle<<28);
    }
    arena[off+tail]=info;
    return api.playStandard(w,word,true);
  }
  function unmake(w,ply){
    const off=ply*stride;
    if(mode==='copy-view'){w.set(views[ply]);return;}
    if(mode==='copy-loop'){for(let i=0;i<words;i++)w[i]=arena[off+i];return;}
    const info=arena[off+tail],word=info&65535;
    if(word!==65535){
      const m=arena[off+meta-16],us=m&1,own=W+us*2,enemy=W+(1-us)*2;
      const f=word&63,t=(word>>>6)&63,promo=word>>>12,role=(info>>>16)&7,cap=((info>>>19)&7)-1,capSq=(info>>>22)&63,castle=(info>>>28)&3;
      if(castle){
        const rank=us?56:0,rf=rank+(castle===1?7:0),rt=rank+(castle===1?5:3),kt=rank+(castle===1?6:2);
        toggle(w,K,f,kt);toggle(w,R,rf,rt);toggle(w,own,f,kt);toggle(w,own,rf,rt);
      }else{
        if(promo){clear(w,promo*2,t);put(w,role*2,f);}
        else toggle(w,role*2,f,t);
        toggle(w,own,f,t);
        if(cap>=0){put(w,cap*2,capSq);put(w,enemy,capSq);}
      }
    }
    for(let i=0;i<tail;i++)w[16+i]=arena[off+i];
  }
  return {make,unmake,strideBytes:stride*4,workspaceBytes:arena.byteLength};
}
