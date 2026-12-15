// Browser-only native replay contracts; no Node APIs or polyfills.
export async function replayContract(url){
 const t0=performance.now(),api=await import(url),importMs=performance.now()-t0;
 const B=api.Board96,initial=B.fromFen(),firstMoves=initial.legalMoves().length;
 if(firstMoves!==20)throw Error("cold move count");
 const firstMs=performance.now()-t0;
 await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);
 const readyMs=performance.now()-t0,hex=b=>Array.from(b.toBinary(),x=>x.toString(16).padStart(2,"0")).join("");
 const games=[],ends=[];let seed=0x81954ae,plies=0,observations=0;
 for(let g=0;g<64;g++){
  const b=B.fromFen(),words=[];
  for(let i=0;i<80;i++){
   const legal=b.legalMoves().sort((a,b)=>a-b);if(!legal.length)break;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=legal[seed%legal.length];words.push(w);b.playTrusted(w);
  }
  games.push(Uint16Array.from(words));ends.push(hex(b));plies+=words.length;
 }
 const prepared=typeof B.prepareReplayStart==="function"?B.prepareReplayStart():null;
 if(prepared)for(let i=0;i<games.length;i++){
  const input=games[i].slice(),record=prepared.admit(input);input.fill(65535);
  if(hex(record.endPosition())!==ends[i])throw Error("owned endpoint");
  const b=B.fromFen();
  record.scan((snapshot,event,ply)=>{
   if(ply){const word=games[i][ply-1],expected=api.moveEvent(b,word);if(JSON.stringify(event)!==JSON.stringify(expected))throw Error("event");b.playTrusted(word);}
   if(hex(snapshot)!==hex(b))throw Error("snapshot");
   snapshot.loadFen(initial.toFen());observations++;
  });
  if(hex(b)!==ends[i])throw Error("scan endpoint");
  const stopped=B.scanChecked(games[i],(_,__,ply)=>ply<1);
  if(stopped.validatedPlies!==games[i].length||stopped.visitedPlies!==Math.min(1,games[i].length))throw Error("full suffix");
  let rejects=false;try{B.scanChecked(Uint16Array.of(games[i][0],0),(_,__,ply)=>ply<1);}catch{rejects=true;}
  if(games[i].length&&!rejects)throw Error("malformed suffix");
  const ctrl=new AbortController();let cancelled=false;
  try{record.scan(()=>{ctrl.abort(Error("stop"));},ctrl.signal);}catch(e){cancelled=e.message==="stop";}
  if(!cancelled)throw Error("cancellation");
 }
 for(let i=0;i<games.length;i++)if(hex(B.fromMoves2Checked(games[i]))!==ends[i])throw Error("checked replay");
 const run=()=>{let sink=0;for(const words of games)sink^=B.fromMoves2Checked(words).zobristLo;return sink;};
 for(let j=0;j<30;j++)run();
 const raw=[];let sink=0;
 for(let j=0;j<12;j++){const t=performance.now();for(let k=0;k<30;k++)sink^=run();raw.push(performance.now()-t);}
 return {importMs,firstMs,readyMs,firstMoves,plies,observations,prepared:!!prepared,ends,raw,sink};
}
