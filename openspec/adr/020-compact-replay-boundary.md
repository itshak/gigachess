# ADR-020: Private compact replay and shared-mask perft boundary

Status: superseded as a target architecture by [ADR-021](021-native-first-performance-versioning-and-shared-board.md). Retained as candidate evidence, not a release decision.

Use an 88-byte full-state standard replay payload for eligible streams,
not a claimed 88-byte public object or Rust native ABI. Preserve mutable
Board fields and reference semantics. Unsupported inputs restart through
the reference on the untouched root. Separate private 64B perft role/
color masks and depth workspaces are hashless only within perft. Reject
compatible accessors and arena public Board replacements after measured
mutation/clone regressions. Keep full-copy and delta undo research
without changing public Undo. Reject the incremental PGN prototype on
throughput; document buffered chunk semantics. No runtime dependencies
or WASM. See compact-core release candidate evidence and migration.
