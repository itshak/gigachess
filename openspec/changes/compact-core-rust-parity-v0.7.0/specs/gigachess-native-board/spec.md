## MODIFIED Requirements

### Requirement: Stateful In-Place Move Execution with Undo
The native Board SHALL support direct stateful packed moves2 execution, checked/trusted transitions and independent compact undo or snapshot restoration. Exact signatures SHALL be selected for native performance and documented with migration, not required to preserve legacy Undo objects.

#### Scenario: Playing and undoing a 16-bit packed move
- **WHEN** a legal packed move is played and undone through the native API
- **THEN** full state including caches is restored exactly without a legacy Board conversion.

### Requirement: Zero-Allocation Legal Move Generation Buffer
The native API SHALL provide caller-owned packed u16 buffer generation with explicit count and a non-allocating visitor or equivalent iteration primitive, with independent ownership.

#### Scenario: Writing legal moves into a reusable Uint16Array buffer
- **WHEN** the caller supplies a sufficient reusable buffer
- **THEN** exact legal moves and count are returned without per-move allocation.

#### Scenario: Visitor iteration via forEachLegalMove
- **WHEN** a caller uses the documented native visitor or equivalent iteration primitive
- **THEN** each legal packed move is exposed without per-move object allocation or unrelated state corruption.

### Requirement: Direct Zobrist and Check Status Access
The native API SHALL provide cached Polyglot and check status queries and an explicit readiness/cache validity contract, without scanning or allocation on the warm hot path.

#### Scenario: Instant O(1) query of checkers and incremental hash
- **WHEN** a valid native Board is queried after a legal transition
- **THEN** its hash and check status agree with full recomputation.

### Requirement: Lazy On-Demand String Projections
Native FEN/SAN/UCI parse/render SHALL operate directly on authoritative state, produce correct notation and not mutate on rendering.

#### Scenario: Generating SAN, UCI, and FEN strictly on-demand
- **WHEN** a caller requests notation for a position or move
- **THEN** the correct string is returned without legacy Board conversion.

### Requirement: Ambiguous SAN Is Reported With Its Candidates
Native SAN parsing SHALL distinguish ambiguity from illegality and expose each matching packed move; exact method names may evolve with migration.

#### Scenario: An ambiguous SAN names the moves it could mean
- **WHEN** SAN Nc3 matches two knights
- **THEN** both packed candidates and the ambiguity are exposed, and no arbitrary move is chosen.

#### Scenario: A refusal distinguishes "ambiguous" from "no such move"
- **WHEN** native SAN parsing receives an ambiguous and an illegal SAN
- **THEN** the documented result distinguishes the two errors.

#### Scenario: A resolved SAN yields exactly one candidate
- **WHEN** SAN identifies one legal move
- **THEN** the candidate list contains exactly that packed move.

#### Scenario: Promotion moves keep their piece through candidate identity
- **WHEN** SAN explicitly names Q/R/B/N promotion
- **THEN** the distinct packed move is returned; a missing promotion role is not guessed.

### Requirement: Canonical initial position reuse SHALL preserve independent board ownership
A private canonical start template MAY be used. Each Board SHALL own independent authoritative state; no arbitrary FEN cache, stale hash, mutable alias, or corrupt root. Legacy field reference identity and subclass hooks are not required.

#### Scenario: First construction is arbitrary FEN
- **WHEN** an arbitrary FEN and multiple start boards are constructed and one mutated
- **THEN** others remain unchanged and exact state/cache parity holds.
