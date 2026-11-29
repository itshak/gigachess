## ADDED Requirements

### Requirement: Performance selection SHALL be reproducible and cross-platform
All variants and the final combined implementation SHALL be compared against pinned v0.6.0 and eligible peers using repeated balanced, equivalent workloads. Final validation SHALL cover Linux, Windows, macOS, Node and Chromium/Firefox/WebKit, including browser UI load and cold startup. Missing required environments SHALL be reported and shall not be silently waived.

#### Scenario: Candidate selection
- **GIVEN** competing state layouts and kernels
- **WHEN** choosing the production combination
- **THEN** raw results, platform metadata, correctness outputs, memory/GC evidence and regressions are retained
- **AND** the thresholds and exception policy in design.md are applied.

### Requirement: Native API SHALL evolve for performance and architecture under ADR-021
Pre-1.0 native API breaks MAY ship in a new minor for architecture or performance, without retaining old signatures or imposing an artificial minimum percentage gain for simplification. Post-1.0 incompatible public changes SHALL require a major. Every release SHALL include migration documentation. Separate chess.js/chessops adapters SHALL support their advertised surfaces.

#### Scenario: Removing legacy mutable fields
- **GIVEN** legacy mutable fields require conversion or accessor wrappers
- **WHEN** selecting a clean native API
- **THEN** remove or replace the legacy fields, document old/new migration, and verify actual consumers and adapters
- **AND** preserve chess and shared wire semantics.

### Requirement: Version 0.7.0 SHALL pass release gates before publication
All correctness, official performance gates, competitive comparisons, shared fixtures, API migration and package smoke checks SHALL pass or receive the explicit documented performance-only exception permitted by the design. Marketing SHALL state scope and actual measured results.

#### Scenario: Release acceptance
- **GIVEN** a selected production candidate
- **WHEN** preparing the npm release
- **THEN** all required CI, compatibility and correctness evidence is recorded, package metadata and docs are updated, and the release is published only after acceptance
- **AND** registry installation and GitHub release are verified.
