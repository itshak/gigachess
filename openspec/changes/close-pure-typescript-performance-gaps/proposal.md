## Why

GigaChess 0.8.0 has independently qualified strong pure-JS/TS throughput and native replay. The final five-platform matrix nevertheless identifies specific losses against drumevp's TypeScript engine, particularly macOS endgame perft and promotion perft. A separate 0.9.0 program will close practical gaps without destabilizing 0.8.0 or weakening chess correctness.

## What Changes

- Establish a reproducible, source-pinned competitive research and provenance ledger for drumevp/chess-engine.
- Isolate causes of performance gaps; screen independent or permissively licensed adaptations for Board96, including reusable traversal state and optional cached legal-move queries.
- Compare equivalent fresh/cached outputs, state maintenance contracts and real workloads; preserve full-featured replay and rule semantics.
- Require independent correctness, performance, consumer and package qualification before selecting a 0.9.0 candidate.
- Update public benchmark claims and documentation using complete positive and negative results.

## Capabilities

### New Capabilities

- `gigachess-pure-typescript-performance-leadership`: equivalent competitive workloads, provenance, bounded optimization, correctness and release qualification.

### Modified Capabilities

None. Existing rule, replay, Board96 and API contracts remain binding; any proposed semantic changes require a separate reviewed specification.

## Impact

GigaChess TypeScript runtime, benchmarking lab, qualification workflows, README and package release documentation; consumers GigaBoard, ChessCoachPal and BlindBase. No WASM or runtime dependency introduced. No change to shared Board96 bytes or moves2 encoding. 0.8.0 publication and migration are independent of this work.
