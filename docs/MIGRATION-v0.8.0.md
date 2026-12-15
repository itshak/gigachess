# GigaChess 0.8.0 migration (unpublished candidate)

Board96 remains the sole native playable board. The 96-byte wire layout,
canonical numeric moves2 and little-endian byte representation do not change.

## Native Board

Use `Board.fromFen(fen)` or `Board.fromFenWithVariant(fen, "chess960")`
when variant identity is known, including castling-free positions and PGN
trees. The module exports `Color` (Black=0, White=1). Use singular
`halfmove` and `fullmove`; a null move increments fullmove only after Black.
Checked play rejects illegal moves; trusted play requires canonical moves.

## Replay

```ts
import { Board, ensureMagicTablesLoaded, ensureZobristLoaded } from "gigachess";
await Promise.all([ensureMagicTablesLoaded(), ensureZobristLoaded()]);
const start = Board.fromFen();
const words = Uint16Array.from([start.parseSan("e4")!]);
const end = Board.fromMoves2Checked(words);
const prepared = Board.prepareReplayStart(start.toFen(), "standard");
const record = prepared.admit(words);
const result = record.scan({
  kind: "events",
  observer(event, ply) { /* consume facts; ply 0 has no move event */ }
});
console.assert(result.board.toFen() === end.toFen());
```

Admission owns a private copy and certifies the exact start and moves.
Admission has a cost; use checked endpoint replay for a single untrusted
scan when appropriate. Trusted replay is not a substitute for validation.
Packed byte views are LE; unaligned views are supported, odd lengths and
unstable/shared buffers rejected at checked admission boundaries.

For logical position projection use
`record.scan({kind:"positions",out:new Uint32Array(20),observer})`.
The workspace is reused and is numeric, not the 96-byte wire representation.
Copy it to retain a position. Full snapshots remain available; returned
endpoints are coherent independent boards.

`Board.scanChecked` supports explicit prefix or full validation. Full
validation checks the unobserved suffix after observation stops; prefix
does not. Observer effects cannot be rolled back if a subsequent move fails.

## Analysis and notation

`moveEvent` checks legality; `moveEventTrusted` requires a valid move.
Native geometry includes geometric attackers, hypothetical occupancy,
absolute pins, legal capture origins and x-rays. Move and square SEE
provide exact score and threshold forms with legal/geometric modes.
Reachability is conservative, not a database planner. Keep full PGN tree
APIs for comments, variations and annotations; packed SAN conversion is
a separate boundary.

## Consumers

BlindBase and GigaBoard must update obsolete null-clock expectations.
ChessCoachPal should use native Board96 factories, checked play, singular
clock properties and native color convention. Retest with locked dependency
graphs before switching versions. Publication requires owner acceptance.
