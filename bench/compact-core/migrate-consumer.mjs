// Qualification-only migrations against exact pinned public consumer source.
// Fail if source differs; never modify an actual production checkout.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const [consumer,root]=process.argv.slice(2);
function edit(path,replacements){
 const p=resolve(root,path);let s=readFileSync(p,"utf8");
 for(const [old,next] of replacements){assert.equal(s.split(old).length,2,path+": "+old);s=s.replace(old,next);}
 writeFileSync(p,s);
}
if(consumer==="gigaboard"){
 edit("packages/react/test/core/null-move.test.ts",[
 ["advances both clocks, incrementing the fullmove whoever passed","increments halfmove after either pass and fullmove after Black"],
 ["// White passes: a pass is a FULL move, so the number advances too.","// White passes: the fullmove number stays unchanged."],
 ["expect(afterWhite.fullmove).toBe(start.fullmove + 1);","expect(afterWhite.fullmove).toBe(start.fullmove);"],
 ["// Black passes: the same rule applies on the way back.","// Black passes: the fullmove number advances."],
 ["expect(afterBlack.fullmove).toBe(start.fullmove + 2);","expect(afterBlack.fullmove).toBe(start.fullmove + 1);"],
 ['expect(fields[5]).toBe("2"); // fullmove + 1','expect(fields[5]).toBe("1"); // White does not advance fullmove']
 ]);
}else if(consumer==="chesscoachpal"){
 edit("lib/chess-pgn-review.ts",[
 ["else board=new Board();","else board=Board.fromFen();"],
 ["state.makeMove(move);","if(!state.play(move))return false;"]
 ]);
 edit("lib/lichess-puzzles.ts",[
 ["board.fullmoves","board.fullmove"],
 ["(board.turn===1)","(board.turn===0)"],
 ["board.makeMove(move);plies++;awaitingSan=false;","if(!board.play(move))invalid(\"Illegal continuation move\");plies++;awaitingSan=false;"]
 ]);
}else throw Error("unknown consumer");
