// Browser workload uses actual packaged API, not Node polyfills.
export async function runBrowser(apiURL,native96=false){
  const t0=performance.now(),api=await import(apiURL),importMs=performance.now()-t0;
  const create=fen=>native96?api.Board.fromFen(fen):new api.Board(fen);
  const apply=(b,w)=>native96?b.playTrusted(w):b.makeMove(w);
  const cold=create(),first=cold.legalMoves().length,firstMs=performance.now()-t0;
  if(first!==20)throw Error('cold legal count '+first);
  await Promise.all([api.ensureZobristLoaded(),api.ensureMagicTablesLoaded()]);
  const readyMs=performance.now()-t0,boards=[],games=[];
  let seed=0x193a71cd;
  for(let g=0;g<20;g++){
    const b=create(),words=[];
    for(let i=0;i<80;i++){const moves=b.legalMoves().sort();if(!moves.length)break;
      if(i%4===0)boards.push(b.clone());
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=moves[seed%moves.length];words.push(w);apply(b,w);
    }
    games.push({words:Uint16Array.from(words),fen:b.toFen(),hash:b.zobristHex()});
  }
  for(const g of games){const b=api.Board.fromMoves2Checked(g.words);if(b.toFen()!==g.fen||b.zobristHex()!==g.hash)throw Error('replay mismatch');}
  const start=create(),nodes=start.perft(4);
  if(nodes!==197281)throw Error('perft '+nodes);
  const sanWords=boards.map(b=>{const m=b.legalMoves();return m.length?Math.min(...m):null;});
  let sink=0;
  const workloads={
    movegen:()=>{for(const b of boards)sink+=b.legalMoves().length;},
    san:()=>{for(let i=0;i<boards.length;i++){const m=sanWords[i];if(m!==null)sink+=boards[i].toSan(m).length;}},
    fen:()=>{for(const b of boards)sink+=create(b.toFen()).legalMoves().length;},
    replay:()=>{for(const g of games)sink^=(native96?api.Board.fromMoves2Trusted(g.words):api.Board.fromMoves2(g.words)).zobristLo;},
    checked:()=>{for(const g of games)sink^=api.Board.fromMoves2Checked(g.words).zobristLo;},
  };
  const samples={};
  for(const [name,fn] of Object.entries(workloads)){
    for(let i=0;i<60;i++)fn();const raw=[];
    // Fixed repetitions give >100ms samples for fast operations on most
    // runners and eliminate 1ms timer quantization from the pilot.
    const reps=name==="movegen"?400:name==="san"?200:name==="fen"?120:200;
    for(let r=0;r<8;r++){const t=performance.now();for(let i=0;i<reps;i++)fn();raw.push((performance.now()-t)/reps);}
    samples[name]=raw;
  }
  // Use identical fixed units of chess work per frame with a small DOM
  // mutation and layout flush. Headless frame timing is not hardware UI.
  let tasks=[],obs=null;
  try{if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    obs=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));obs.observe({type:'longtask'});
  }}catch{}
  const el=document.createElement('div');el.style.cssText='width:320px;height:32px;position:absolute';document.body.append(el);
  const frames=[],cpu=[];let prior;
  await new Promise(resolve=>{function tick(ts){
    if(prior!==undefined)frames.push(ts-prior);
    prior=ts;const t=performance.now();
    el.textContent='position '+frames.length;el.style.width=(320+frames.length%10)+'px';sink+=el.offsetWidth;
    workloads.movegen();workloads.san();workloads.checked();
    cpu.push(performance.now()-t);
    if(frames.length<90)requestAnimationFrame(tick);else resolve();
  }requestAnimationFrame(tick);});
  await new Promise(r=>setTimeout(r,0));obs?.disconnect();el.remove();
  return {importMs,firstMs,readyMs,first,nodes,boards:boards.length,plies:games.reduce((n,g)=>n+g.words.length,0),digest:games.map(g=>g.hash).join(','),samples,frames,cpu,longTasks:obs?tasks:null,sink};
}
