## MODIFIED Requirements

### Requirement: Canonical initial position reuse SHALL preserve independent board ownership

A private, bounded canonical start-position template MAY be prepared on
first ordinary Board construction. Each returned Board SHALL own mutable
bitboards, king coordinates and checkers independently. The template SHALL
not retain user FENs or returned move lists. Cold and loaded hash behavior,
existing loadFen references, subclass initialization, exact legal move
order, and public undo/castling semantics SHALL remain correct unless a
JS-only API change is explicitly accepted under the performance and
migration gate. Independent ownership and chess correctness SHALL never
be relaxed.

#### Scenario: First construction is arbitrary FEN
- **WHEN** the caller constructs an arbitrary valid FEN before startpos,
  then constructs several initial boards and mutates one
- **THEN** all other boards remain unchanged, initial hashes match the
  canonical contract and the first arbitrary position has exact legal moves.
