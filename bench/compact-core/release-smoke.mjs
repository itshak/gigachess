// Run from a clean installation or from this repo with the published
// package name self-reference. Works in Node, Bun and Deno.
import assert from 'node:assert/strict';
for(const spec of ['gigachess','gigachess/core','gigachess/fast','gigachess/chess960']){
  const api=await import(spec);
  assert.equal(api.BOARD96_SIZE,96);assert.equal(api.Color.White,1);
  const cold=api.Board.fromFen();
  assert.equal(cold.legalMoves().length,20);
  await Promise.all([api.ensureMagicTablesLoaded(),api.ensureZobristLoaded()]);
  const b=api.Board.fromFen(),start=b.zobristHex(),words=[];
  let seed=0x89162a32;
  for(let i=0;i<80;i++){
    const legal=b.legalMoves();if(!legal.length)break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const w=legal[seed%legal.length],san=b.toSan(w);
    assert(san.length);assert.equal(b.parseSan(san),w);
    words.push(w);b.playTrusted(w);
  }
  assert(words.length>=32);
  for(const checked of [false,true]){
    const result=api.Board[checked?'fromMoves2Checked':'fromMoves2Trusted'](Uint16Array.from(words));
    assert.equal(result.toFen(),b.toFen());assert.equal(result.zobristHex(),b.zobristHex());
  }
  assert.equal(start,'463b96181691fc9c');assert.equal(api.Board.fromFen().perft(4),197281);
}
const {Chess}=await import('gigachess/chessjs');
const c=new Chess();c.move('e4');c.undo();assert.equal(c.fen(),(await import('gigachess')).Board.fromFen().toFen());
for(const path of ['gigachess/core','gigachess/pgn','gigachess/chess960','gigachess/chessops','gigachess/chesstree']){
  await import(path);
}
console.log('Installed root/fast/compatibility package smoke passed');
for(const removed of ['gigachess/native96','gigachess/legacy','gigachess/reference']) await assert.rejects(import(removed));
