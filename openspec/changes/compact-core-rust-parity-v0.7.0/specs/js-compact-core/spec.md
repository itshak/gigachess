## ADDED Requirements

### Requirement: Native compact Board SHALL be the authoritative full-state representation
A directly operated Rust-shaped 96-byte Board SHALL be the first candidate for all native operations including Chess960. Compare other layouts without legacy accessor costs and select with representative performance and correctness evidence. No old object Board roundtrip or alternative authoritative rule engine SHALL remain. Setup/editor and private perft workspaces MAY have distinct state.

#### Scenario: Full-state native play
- **GIVEN** a supported standard or Chess960 position
- **WHEN** a caller plays, undoes, generates moves, replays or renders notation
- **THEN** operations use the selected native state directly, preserve exact caches and restore independent ownership
- **AND** no legacy Board conversion is needed.

### Requirement: Specialized transitions SHALL preserve full-state correctness
Ordinary role-specific transitions, exceptional moves, checked and trusted replay, and reversible operations SHALL share authoritative chess-state invariants. Hash-free paths SHALL be private to perft.

#### Scenario: Replay and undo
- **GIVEN** a valid moves2 sequence containing captures, special moves and null moves
- **WHEN** replayed through checked, trusted and reversible paths
- **THEN** full state and caches match at every ply and undo restores the prior position
- **AND** checked input rejects the first invalid word without exposing corrupted state.

### Requirement: Move generation and perft SHALL support independently benchmarked kernels
The library SHALL test fused geometry, pawn batches, paired emission, known-role mutation, compact perft state and fused child traversal, retaining only validated gains.

#### Scenario: Nested perft and caller buffers
- **GIVEN** a live board, caller-owned move list and nested visitor
- **WHEN** optimized movegen or perft runs
- **THEN** legal moves and reference counts match, independent buffers remain owned and the root state is unchanged.
