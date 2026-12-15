# gigachess-native-replay-parity Specification

## Purpose
TBD - created by archiving change port-rust-native-replay-performance. Update Purpose after archive.

## Requirements

### Requirement: Shared playable state and variant SHALL agree with the corrected Rust contract
Board96 v1, moves2, explicit Standard/Chess960, canonical rook origins,
u16 saturating clocks, Polyglot and legal-EP repetition SHALL remain
identical to the pinned Rust peer. Native playable boundaries SHALL reject
impossible EP, off-home-rank rights and invalid position state. Editor-only
setup values SHALL NOT bypass playable validation.

#### Scenario: Authoritative variant survives absent rights
- **GIVEN** a castling-free or standard-looking Chess960 FEN with authoritative Chess960 metadata
- **WHEN** constructing, cloning, replaying, serializing or importing the game and its variations
- **THEN** variant byte 78 remains Chess960, independently of the rights and hash
- **AND** explicit Standard accepts only conventional active rights, including when an inactive king has moved.

#### Scenario: Three occupancies in castling
- **GIVEN** a Chess960 castle with a stationary, overlapping or swapping king/rook, or an original king under attack
- **WHEN** checking the word, generating moves or replaying a checked record
- **THEN** start safety uses original occupancy, transit uses vacated king and original rook, destination uses final relocated pieces
- **AND** every path agrees with independent legal-move oracles.

#### Scenario: Null and EP boundaries
- **GIVEN** legal or illegal analysis passes, phantom/pinned/noncapturable EP, and saturated clocks
- **WHEN** importing, playing, undoing or exporting
- **THEN** null in check is refused, valid null consumes one ply and increments fullmove only after Black; EP metadata and legal capture identity match Rust
- **AND** full coherent snapshots and distinct Polyglot/repetition semantics are preserved.

### Requirement: Checked input and notation boundaries SHALL be deterministic
Checked moves2, SAN and strict database movetext entry points SHALL reject
malformed words, illegal actions and incomplete records with stable error
location and documented precedence. Existing tolerant adapter APIs SHALL
retain documented tolerance and not masquerade as full checked validation.

#### Scenario: Exact little-endian view
- **GIVEN** identical words in Uint16Array or Uint8Array views with odd or even byte offsets
- **WHEN** decoding or replaying a checked record
- **THEN** the same words and result are observed without reading outside the range
- **AND** an odd byte length is rejected instead of truncated; errors never expose partial success as a valid full record.

#### Scenario: Attached PGN tokens and malformed export
- **GIVEN** attached move numbers, comments, NAGs, nested variations, zero-spelled castles and invalid SAN or moves2
- **WHEN** strictly importing or rendering a mainline or a full tree under its declared scope
- **THEN** valid output matches the corresponding Rust contract and annotations remain intact where requested
- **AND** malformed delimiters, incomplete words and illegal moves are rejected before trusted formatting, without changing existing adapter error conventions.

### Requirement: Demand-specific replay SHALL preserve scope and ownership
Full-state, position-only, event-only/projection, checked prefix and
whole-record checked observation SHALL be distinguished. Public existing
Board APIs SHALL expose coherent state. Internal cache-skipping state
SHALL NOT escape as a normal Board or be used by a cache-dependent legality
query without deliberate refresh. Exact API names depend on measured selection.

#### Scenario: Observe a prefix or fully validate
- **GIVEN** a match followed by an illegal suffix
- **WHEN** the prefix-only lane stops at that match
- **THEN** it reports only the checked prefix, not a certificate of the record
- **WHEN** whole-record observation stops at the same match
- **THEN** suffix validation continues without predicate calls and reports the invalid suffix
- **AND** provisional results are not committed on error or cancellation.

#### Scenario: Repeated certified replay with mutable JavaScript inputs
- **GIVEN** caller-owned bytes, a mutable start board, aliased views or callback reentrancy
- **WHEN** validating once and subsequently replaying
- **THEN** only an exact privately owned immutable snapshot or equivalent proven ownership boundary can grant durable admission
- **AND** mutation, resize/detach, shared-memory writes, or changing the start cannot silently reuse a proof; no writable internal state is exposed.

#### Scenario: Cancellation and endpoints
- **GIVEN** an empty record or a nonempty record and callback/poll failure
- **WHEN** observing positions or move events
- **THEN** position observation includes the initial endpoint, post-move events are one-based with no fake ply-zero event, stop and validation counts are explicit
- **AND** cancellation is distinct from malformed input and consumer error; callbacks cannot corrupt the outer scan or unrelated boards.

### Requirement: Native move facts SHALL match the shared Rust definitions
Checked and explicitly trusted facts SHALL identify original encoded word,
mover and actual square/role changes, without requiring notation or full
position snapshots per ply.

#### Scenario: Special and ordinary facts
- **GIVEN** ordinary capture, en passant, promotion, Chess960 castle or null
- **WHEN** obtaining legal facts or replaying validated events
- **THEN** EP victim square, promotion resulting role, actual king/rook endpoints, original moves2 and side match Rust vectors
- **AND** null is a valid separate action, not a malformed or empty piece fact.

### Requirement: Adoption SHALL be justified by equivalent measured work
All proposed kernels SHALL have independent correctness and paired
performance evidence against exact npm and source baselines. Cold,
warm, allocation, admission, callback, output and full-state scopes
SHALL be reported separately. Reject adverse or inconclusive variants.

#### Scenario: Candidate qualification
- **GIVEN** same corpus, same validation scope, exact output digest/counts and paired A/A2/B samples
- **WHEN** an optimization is proposed for production
- **THEN** raw measurements and confidence intervals establish improvement without silently weakening existing public primitives or official gates
- **AND** no research-only Rust numbers, native SCID leadership or JS competitor cached results are substituted for a JavaScript measurement.
