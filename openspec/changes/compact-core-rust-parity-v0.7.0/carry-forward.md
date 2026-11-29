# Historical scope consolidation
Original proposals, specs, task checklists and evidence are preserved unedited
under docs/research/superseded-openspec. Their unfinished tasks are replaced
by the new checklist, not declared completed. Completed v0.6 research is
baseline evidence, not evidence that v0.7 gates pass.

| Previous change / unresolved scope | New tasks |
|---|---|
| correctness-and-perft-experiments: independent hosts, browser UI load, isolated workspaces | 4.1, 6.5, 7.1–7.3 |
| dual-engine-hardening: cold/warm, 960, corruption limits, browser/Node/Bun/Deno, API/declarations | 1.3, 5.3, 6.2–6.7, 7.1–7.3 |
| dual-engine-hardening: drumevp/new peers, leaf/pin/EP, PGN streaming, stale UltraChess import, advertising and adoption | 4.2–4.6, 5.3, 7.4–7.6, 8.3 |
| js-movegen-competition: unfinished old candidate/PR and release decision | 1.1–1.2, 7.5–7.6, 8.2–8.5 (old v0.6 publication is historical; verify installed baseline) |
| js-movegen-competition: perft wins, radical kernel, all comparable peers, independent CPU/Mac/browser and official gates | 4.1–4.6, 6.1, 7.1–7.6, 8.2 |
| js-movegen-competition: npm publication verification | 1.1, 8.5 |

Earlier absolute ban on GitHub CI for performance experiments is superseded
by the owner's authorization for this public repository. No correctness or
wire-format requirement is removed. Prior unconditional "beat all peers"
targets remain research objectives, not a license to misreport results.
