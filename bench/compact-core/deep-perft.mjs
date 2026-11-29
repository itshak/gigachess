import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Board,ensureMagicTablesLoaded,ensureZobristLoaded} from '../../dist/reference/legacy.js';
import {Board96} from '../../dist/nativeBoard96.js';
await Promise.all([ensureMagicTablesLoaded(),ensureZobristLoaded()]);
const cases=[
 ['start',undefined,6,119060324],
 ['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',5,193690690],
 ['endgame','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',6,11030083],
 ['promotion','r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',5,15833292],
 ['tactical','rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',5,89941194],
 ['middlegame','r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',5,164075551]
];
const results={};
for(const [name,fen,depth,expected] of cases){
 const b=process.argv.includes("--native96")?Board96.fromFen(fen):new Board(fen),before=b.toFen(),key=b.zobristHex(),t=performance.now(),nodes=b.perft(depth);
 assert.equal(nodes,expected,name);assert.equal(b.toFen(),before);assert.equal(b.zobristHex(),key);
 results[name]={depth,nodes,ms:performance.now()-t};
}
console.log(JSON.stringify(results,null,2));
