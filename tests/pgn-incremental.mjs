import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parsePgn,PgnParser,parsePgnStreaming} from '../dist/reference/legacy.js';
const fixtures=[
 '[Event "a \\"quote\\""]\n[Result "*"]\n{intro} 1.e4!? e5 $140 ( {lead} 1...c5?! (1... e6) ) 2.Nf3 ;line\r\n Nc6 *',
 '% ignored\n[Event "x"]\n% header escape\n1. e4%weird e5 ;comment\n {hi} 1/2-1/2',
 '1.e4!??!$1234{abc}1...e5(2.Nf3)0-1',
 '1. e4 {unclosed','1. e4 (1... c5','[Bad','[Bad]','1.e4 $','1.e4 )','1.e4 $x','1.e4 % no newline',
 '0-0 0-0-0 1/2-1/2foo 123...e4 1-0abc', '(1.e4 (2.e5)) e4 {} *', '', '  ','[Event "bad ] x"]',
];
let count=0;
for(const text of fixtures){
 const expected=parsePgn(text);
 assert.deepEqual(parsePgnStreaming(text),expected);
 for(let cut=0;cut<=text.length;cut++){
  const p=new PgnParser();p.feed(text.slice(0,cut));
  assert.deepEqual(p.finish(),parsePgn(text.slice(0,cut)));
  p.feed(text.slice(cut));assert.deepEqual(p.finish(),expected);count++;
 }
 const p=new PgnParser();for(const ch of text)p.feed(ch);assert.deepEqual(p.finish(),expected);count++;
}
const corpus=readFileSync(new URL('../bench/compact-core/real-256.pgn',import.meta.url),'utf8').split(/(?=^\[Event ")/m).filter(Boolean);
for(const pgn of corpus){
 const expected=parsePgn(pgn);
 for(const size of [1,3,16,257,4096]){
   const p=new PgnParser();for(let i=0;i<pgn.length;i+=size)p.feed(pgn.slice(i,i+size));
   assert.deepEqual(p.finish(),expected);count++;
 }
}
let seed=0x98f2ab3c;
const alphabet='0123456789 abcdeKQNRB.?!*(){}$;%-/\n\r\t[]';
for(let i=0;i<2000;i++){
 let s='';for(let j=0;j<40;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;s+=alphabet[seed%alphabet.length];}
 const p=new PgnParser();for(let j=0;j<s.length;j+=3)p.feed(s.slice(j,j+3));
 assert.deepEqual(p.finish(),parsePgn(s),JSON.stringify(s));count++;
}
const long='[Event "long"]\n1. e4 {'+'x'.repeat(250000)+'} '+('e5 Nf3 '.repeat(5000))+'*';
const p=new PgnParser();for(let i=0;i<long.length;i+=11)p.feed(long.slice(i,i+11));
assert.deepEqual(p.finish(),parsePgn(long));
const first=p.finish();assert(first.ok);first.value.moves.length=0;assert(p.finish().value.moves.length>10000);
console.log({chunkComparisons:count,longBytes:long.length,ownership:true});
