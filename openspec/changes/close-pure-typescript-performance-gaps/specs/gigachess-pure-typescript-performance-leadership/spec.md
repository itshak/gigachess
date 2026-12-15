## ADDED Requirements

### Requirement: Provenance-aware competitive research
The project SHALL record immutable competitor revisions, declared licenses, source attribution and adaptation boundaries before adopting external algorithms or code.

#### Scenario: MIT-declared implementation
- **WHEN** a drumevp component is considered for reuse
- **THEN** its specific source, copyright and license declaration SHALL be recorded, applicable MIT notices retained, and any separately licensed or unclear component excluded until resolved

#### Scenario: Restricted reference
- **WHEN** a restricted-license competitor is benchmarked
- **THEN** its code SHALL NOT be transferred into the GigaChess runtime

### Requirement: Equivalent competitive measurement
The project SHALL distinguish fresh generation, cached retrieval, count-only traversal, full-state execution, normalized outputs, startup and warmed execution, using pinned inputs and correctness digests.

#### Scenario: Comparing repeated queries
- **WHEN** cached legal-move retrieval is measured
- **THEN** matched hit/miss patterns SHALL be used for equivalent comparisons, and any cross-contract diagnostic SHALL be labeled

#### Scenario: Comparing WebAssembly
- **WHEN** UltraChess is benchmarked
- **THEN** both default and inline startup and warmed throughput SHALL be reported separately from pure JS/TS rankings, including unfavorable results

### Requirement: Bounded optimization preserving runtime contracts
The project SHALL retain 96-byte Board96 interchange, moves2 encoding, chess rule and API behavior, and zero runtime dependencies while evaluating performance candidates.

#### Scenario: Reusing traversal state
- **WHEN** an optimization changes move generation or recursive traversal
- **THEN** exact perft counts, complete reversible state where applicable, and standard/Chess960 boundary parity SHALL be verified

#### Scenario: Optional move-list cache
- **WHEN** a cache is adopted
- **THEN** every mutation, undo, clone, variant and special move SHALL preserve correctness, returned data SHALL not expose mutable cache ownership, and memory SHALL be bounded

### Requirement: Independently qualified release decision
The project SHALL independently review candidate correctness, provenance, raw performance evidence, consumer behavior and package identity before recommending 0.9.0 publication.

#### Scenario: Residual deficits
- **WHEN** a candidate retains significant regressions or adverse competitive signals
- **THEN** their scope, magnitude and practical impact SHALL be disclosed, and material exceptions SHALL require explicit reviewer and owner disposition

#### Scenario: Publishing claims
- **WHEN** release claims are updated
- **THEN** they SHALL accurately reflect the complete measured matrix and workload semantics and SHALL NOT imply untested universal superiority
