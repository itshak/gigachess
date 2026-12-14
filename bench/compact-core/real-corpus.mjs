// Bounded extraction from the repository-pinned CC0 Lichess PGN archive.
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {parsePgn,Board} from '../../dist/reference/legacy.js';
export async function realCorpus(limit=Number(process.env.REPLAY_GAMES??256)){
  assert(Number.isSafeInteger(limit)&&limit>0);
  const path=process.env.REPLAY_PGN;
  assert(path||limit<=256,"large corpus requires REPLAY_PGN");
  const input=createReadStream(path||new URL('./real-256.pgn',import.meta.url));
  const stream=input;
  const lines=createInterface({input:stream,crlfDelay:Infinity});
  const games=[],hash=createHash('sha256');let text='',seen=0,empty=0;
  function finish(){
    if(!text.trim())return;
    seen++;hash.update(text);
    const parsed=parsePgn(text);assert(parsed.ok,'PGN parse failed: game '+seen);
    const b=new Board(),words=[];
    for(const m of parsed.value.moves){const word=b.parseSan(m.san);assert(word!==null,'illegal SAN in game '+seen+': '+m.san);words.push(word);b.makeMove(word);}
    if(words.length)games.push(Uint16Array.from(words));else empty++;
  }
  try{
    for await(const line of lines){
      if(line.startsWith('[Event "')&&text.trim()){finish();if(seen>=limit)break;text='';}
      text+=line+'\n';
    }
    if(seen<limit&&text.trim())finish();
  }finally{lines.close();input.destroy();stream.destroy();}
  assert.equal(seen,limit);
  return {games,seen,empty,digest:hash.digest('hex')};
}
