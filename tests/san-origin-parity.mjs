import assert from "node:assert/strict";
import {Board96,ensureZobristLoaded,ensureMagicTablesLoaded} from "../dist/index.js";
import {realCorpus} from "../bench/compact-core/real-corpus.mjs";
await Promise.all([ensureZobristLoaded(),ensureMagicTablesLoaded()]);
// Independent enumeration of legal pawn origins. Match the existing SAN
// grammar, including tolerant capture markers, rather than infer direction
// from the spelling. No parser candidate pruning in the oracle.
function expected(b,token,strict){
 const m=/^([a-h])?(x)?([a-h])([1-8])(?:=?([NBRQ]))?$/.exec(token);
 if(!m)return [];
 const [,file,cap,df,dr,prom]=m;if(!!file!==!!cap)return [];
 const to=(dr.charCodeAt(0)-49)*8+df.charCodeAt(0)-97,promo=prom?" NBRQ".indexOf(prom):0;
 const actual=b.colorAt(to)===1-b.turn||(b.epSquare===to&&!!file);
 if(strict&&!!cap!==actual)return [];
 return [...b.legalMoves()].filter(w=>b.roleAt(w&63)===0&&((w>>>6)&63)===to&&(w>>>12)===promo&&(!file||(w&7)===file.charCodeAt(0)-97)).sort((a,b)=>a-b);
}
const {games}=await realCorpus(256);let positions=0,queries=0;
function verify(b){
 positions++;
 for(const w of b.legalMoves()){
  if(b.roleAt(w&63)!==0)continue;
  const san=b.toSan(w).replace(/[+#]$/,""),to=(w>>>6)&63,sq="abcdefgh"[to&7]+(1+(to>>>3)),suffix=(w>>>12)?"="+" NBRQ"[w>>>12]:"";
  for(const token of new Set([san,sq+suffix,...Array.from("abcdefgh",f=>f+"x"+sq+suffix)]))
   for(const strict of [true,false]){assert.deepEqual([...b.parseSanCandidates(token,strict)].sort((a,b)=>a-b),expected(b,token,strict),b.toFen()+" "+token+" "+strict);queries++;}
 }
}
for(const words of games){const b=Board96.fromFen();for(let i=0;i<words.length;i++){if(i%13===0)verify(b);b.playTrusted(words[i]);}}
for(const fen of ["4k3/P7/8/3pP3/8/8/8/4K3 w - d6 17 42","k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1","1r5k/P7/8/8/8/8/8/7K w - - 0 1","4k3/8/8/8/8/8/p7/4K3 b - - 0 1"])verify(Board96.fromFen(fen));
console.log({positions,queries});
