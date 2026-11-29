## ADDED Requirements

### Requirement: Shared Board96 v1 SHALL have a canonical portable encoding

The engines SHALL define Board96 v1 as a 96-byte little-endian position payload,
with version identification outside the payload. Offsets SHALL mirror the
released Rust v0.2.0 C layout on supported ABIs:

| Offset | Bytes | Field |
|---:|---:|---|
| 0 | 48 | Six u64 role masks P,N,B,R,Q,K |
| 48 | 16 | Black, White u64 occupancy masks |
| 64 | 2 | Black, White king squares |
| 66 | 4 | Original rook squares WK,WQ,BK,BQ |
| 70 | 1 | Turn: Black=0, White=1 |
| 71 | 1 | Rights mask WK=1,WQ=2,BK=4,BQ=8 |
| 72 | 1 | EP square or 255 for absent |
| 73 | 1 | Reserved zero |
| 74 | 2 | Halfmove clock u16 |
| 76 | 2 | Fullmove number u16 |
| 78 | 1 | Chess960 flag (0 or 1) |
| 79 | 1 | Reserved zero |
| 80 | 8 | Polyglot-compatible hash |
| 88 | 8 | Checkers bitboard |

Square numbering SHALL be a1=0 through h8=63. Missing castling rights SHALL
encode their rook byte as zero irrespective of stale internal metadata.
An active a1 rook is distinguished by the rights bit. Playable positions SHALL
have exactly one king per color and matching king coordinates; empty/editor
setup SHALL use an explicitly separate setup boundary, not an ambiguous
playable payload. Fullmove SHALL be 1..65535 and halfmove 0..65535; clock increments SHALL saturate at 65535, never wrap; undo SHALL restore
the exact previous values. Checked Board96 accepts a structurally valid playable state (including an
uncapturable but structurally valid EP target with the moved enemy pawn),
rejects missing kings, back-rank pawns, opposite check and invalid rights;
legacy permissive setup/editor metadata is outside this contract. Cold JS
encoding/decoding requires ready hash tables; warm caches are verified.
The canonical wire format SHALL NOT require direct native memory layout or
JS ArrayBuffer alignment, and SHALL NOT contain history, repetition caches,
promoted-editor sidecars, stale caches or uninitialized bytes.

#### Scenario: Byte-for-byte cross-language roundtrip
- **GIVEN** the same standard or Chess960 playable position in Rust and JS
- **WHEN** both encode Board96 v1
- **THEN** exactly 96 identical bytes are produced, including reserved bytes
- **AND** decoding in either language preserves position fields, clocks, legal moves, SAN, UCI, hashes and checkers without FEN conversion.

#### Scenario: Invalid or truncated external payload
- **GIVEN** an incorrect length, invalid enum, reserved byte, mask partition,
  clock, king, rights, EP or cached hash/checkers field
- **WHEN** checked decoding is requested
- **THEN** the decoder rejects it with a documented error and publishes no partial board
- **AND** checked decoding never transmutes arbitrary bytes into a Rust value or silently normalizes corrupted input.

#### Scenario: Aligned and unaligned transport
- **GIVEN** a valid Board96 v1 payload at an arbitrary buffer offset
- **WHEN** it is decoded on supported hosts
- **THEN** the same owned native state is produced
- **AND** fast little-endian paths and explicit endian fallbacks agree.

### Requirement: Native Board layout SHALL prioritize measured performance and interoperability

Rust v0.2.0's 96-byte aligned Board SHALL be the initial reference. JS SHALL
first implement a directly operated full-state 96-byte candidate with the
same fields and order, without legacy object views. A different physical
layout MAY be selected only on reproducible, representative benefits with
the reason and efficient Board96 bridge documented. Rust SHALL retain its
existing measured native layout unless a separately verified improvement
justifies changing it. Specialized internal perft/search workspaces MAY use
different layouts and skip only explicitly documented private caches.

#### Scenario: Selection between equally fast layouts
- **GIVEN** competing compact layouts with equivalent correctness and performance within measured noise
- **WHEN** choosing the production native Board
- **THEN** prefer the Rust-shaped 96-byte layout for both engines
- **AND** distinguish payload bytes, native alignment, and actual retained JS memory.

### Requirement: Native-first API evolution SHALL follow the shared versioning policy

Native APIs SHALL not be constrained by prior GigaChess native field layouts,
signatures, object aliases or adapter implementation details. Before 1.0,
incompatible native API changes MAY ship in a new minor when architecture or
performance benefits; after 1.0 they SHALL require a new major. Every version
SHALL include changelog and migration notes. Breaking releases SHALL document
affected APIs, old/new examples, safe upgrade and actual downstream tests.
The advertised JS chess.js/chessops adapter surfaces SHALL remain supported
as separate one-line-import boundaries without burdening the native engine.
Existing moves2, Polyglot, Chess960 and FIDE repetition semantics SHALL NOT
change unilaterally.

#### Scenario: Migration to a compact native Board
- **GIVEN** a legacy object-shaped API impedes a cleaner or faster native engine
- **WHEN** a pre-1.0 minor release replaces it
- **THEN** the new engine need not emulate the legacy native object
- **AND** its migration guide and adapter/downstream tests establish the supported new contract.

#### Scenario: Post-1.0 incompatible change
- **GIVEN** a stable 1.x or later public contract
- **WHEN** an incompatible change is proposed
- **THEN** it is released only in a new major version with migration documentation.

### Requirement: Downstream runtime positions SHALL use the authoritative GigaChess Board

CBVault and BlindBase Rust SHALL use the selected gigachess::Board;
GigaBoard and BlindBase JS SHALL use the selected native JS Board. They
SHALL not require a second legacy runtime engine, or FEN roundtrip merely
to exchange binary state. Compact on-disk codecs MAY remain independent
and SHALL decode directly into native state when feasible. Existing stored
data SHALL have verified migration/compatibility, independent of native API
semver. The tandem backend remains the authoritative application runtime;
frontend projection is not a second persistent source of truth.

#### Scenario: Downstream integration
- **GIVEN** a pinned candidate package/crate and existing moves2 and stored puzzle/game data
- **WHEN** the actual downstream adapters and native consumers are migrated
- **THEN** cross-language exchange, replay, undo, editing, notation and chess behavior pass
- **AND** neither an old dependency version nor a legacy native board silently remains in production.
