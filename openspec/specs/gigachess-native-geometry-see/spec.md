# gigachess-native-geometry-see Specification

## Purpose
TBD - created by archiving change port-rust-native-replay-performance. Update Purpose after archive.

## Requirements

### Requirement: Native geometry SHALL expose the corrected shared relations
Provide split32 native geometric attackers, defenders, role counts,
hypothetical occupancy, legal capture origins, between/line, absolute pins,
x-rays, single-blocker lines, newly uncovered attackers/checkers and legal
EP identity with the Rust semantics. Reuse existing internal attack tables;
public results SHALL not alias mutable scratch state.

#### Scenario: Hypothetical occupancy and pins
- **GIVEN** an original piece removed from hypothetical occupancy and a new blocker added
- **WHEN** calculating attackers and line relations
- **THEN** removed identities cannot attack, added blockers are not invented attackers, and geometric vs actual legal captures remain distinct
- **AND** same-square/unaligned lines and empty-target defenders match shared vectors.

### Requirement: Exact local exchange and threshold queries SHALL match Rust
Move/square SEE SHALL implement the target-local exchange model, default
and validated custom material values, legal and geometric modes, all capture
origins and underpromotions. Both sides may stop subsequent recaptures;
the first capture is forced. Return absence distinctly from zero/false.
Threshold queries SHALL equal exact score comparisons, not approximations.

#### Scenario: Capture semantics and threshold
- **GIVEN** a pinned recapture, EP, promotion capture, king capture safety case or no admissible capture
- **WHEN** exact and threshold exchange is queried
- **THEN** both modes agree with pinned Rust and independent small-tree oracle
- **AND** quiet moves, null, castling and king victims are not valid exchange inputs; thresholds outside score range remain exact.

### Requirement: Forward pruning SHALL be conservative
Home-pawn, material/pawn counts, aggregate role-deficit promotion budget
and active castling rook-origin reachability SHALL exclude only positions
proven impossible along a legal continuation. Do not encode temporal
query policy, storage indexes or variation navigation in the core.

#### Scenario: Reachable legal descendant
- **GIVEN** a legal game or variation starting from a coherent position
- **WHEN** testing each actual later position as the target
- **THEN** no earlier ancestor is declared unreachable
- **AND** differing variant identity or ambiguous input is not used to assert a castling proof; a single pawn cannot supply two independent promotion deficits.
