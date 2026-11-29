## ADDED Requirements

### Requirement: Performance selection SHALL be reproducible and cross-platform
All variants and the final combined implementation SHALL be compared against pinned v0.6.0 and eligible peers using repeated balanced, equivalent workloads. Final validation SHALL cover Linux, Windows, macOS, Node and Chromium/Firefox/WebKit, including browser UI load and cold startup. Missing required environments SHALL be reported and shall not be silently waived.

#### Scenario: Candidate selection
- **GIVEN** competing state layouts and kernels
- **WHEN** choosing the production combination
- **THEN** raw results, platform metadata, correctness outputs, memory/GC evidence and regressions are retained
- **AND** the thresholds and exception policy in design.md are applied.

### Requirement: Pre-1.0 API breaks SHALL require performance evidence and migration
Public API compatibility SHALL be preserved unless an explicitly documented, measured material improvement justifies a narrow break. The change SHALL preserve rules, wire and key semantics and provide migration guidance and downstream verification.

#### Scenario: Mutable Board field conflicts with optimized storage
- **GIVEN** a compatibility-preserving and a proposed breaking design
- **WHEN** evaluating the alternative
- **THEN** both are benchmarked with equivalent work, any proposed break is justified and accepted, and existing consumers receive documented migration steps
- **AND** no change silently detaches mutable references.

### Requirement: Version 0.7.0 SHALL pass release gates before publication
All correctness, official performance gates, competitive comparisons, shared fixtures, API migration and package smoke checks SHALL pass or receive the explicit documented performance-only exception permitted by the design. Marketing SHALL state scope and actual measured results.

#### Scenario: Release acceptance
- **GIVEN** a selected production candidate
- **WHEN** preparing the npm release
- **THEN** all required CI, compatibility and correctness evidence is recorded, package metadata and docs are updated, and the release is published only after acceptance
- **AND** registry installation and GitHub release are verified.
