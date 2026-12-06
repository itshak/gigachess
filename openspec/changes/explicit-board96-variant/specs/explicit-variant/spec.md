## ADDED Requirements
### Requirement: Explicit variant
The native board SHALL preserve an explicit standard or chess960 variant
independently of castling rights. Standard SHALL reject incompatible active
rights. Existing FEN inference and Board96 v1 SHALL be unchanged.
#### Scenario: Castling-free FEN
- **WHEN** either variant is requested for the same castling-free FEN
- **THEN** only the existing variant byte differs; binary, replay and undo retain it.
