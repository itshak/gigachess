## ADDED Requirements

### Requirement: Compact board candidates SHALL preserve complete logical state
The implementation SHALL evaluate 104, 96 and 88 byte payload hypotheses, scalar fields and arena storage against the released JS baseline. It SHALL distinguish actual payload, retained heap and sidecar costs, and select a measured winner without sacrificing supported state or ownership.

#### Scenario: Copy and restore full state
- **GIVEN** a position with Chess960 rights, EP, clocks, promoted metadata and cached keys
- **WHEN** a candidate board is copied, changed and restored
- **THEN** all supported state roundtrips without truncation or aliasing
- **AND** the published byte count includes an explicit accounting of additional storage.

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
