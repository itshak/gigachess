## ADDED Requirements

### Requirement: Perft context ownership SHALL be isolated
Movegen and perft SHALL NOT overwrite castling plans, move buffers or live state of unrelated or nested contexts.

#### Scenario: Nested Chess960 analysis
- **GIVEN** two independent live contexts and a nested callback
- **WHEN** perft or movegen executes
- **THEN** all unrelated context state remains unchanged.

### Requirement: Perft SHALL preserve exact root state
Optimized recursive perft SHALL preserve pieces, turn, castling, EP, clocks, FEN, Polyglot, checkers and moves2 behavior. Public move execution SHALL maintain caches even when private perft skips them.

#### Scenario: Reference perft
- **GIVEN** a standard or Chess960 root with loaded or unloaded tables
- **WHEN** perft is executed repeatedly
- **THEN** reference node counts match and full root state is unchanged.

### Requirement: Perft measurements SHALL compare equivalent work
GitHub CI SHALL run independent host measurements with pinned runtimes, equivalent hash initialization/output and validated node counts before timing.

#### Scenario: Comparing kernels
- **GIVEN** baseline and optimized perft
- **WHEN** timings are collected
- **THEN** both use equivalent workload and cache contracts with recorded runner metadata.
