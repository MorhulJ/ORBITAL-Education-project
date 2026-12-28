# AI assistance register

This register records assistance and known review status. A commit author does not establish who produced each line. The records below do not establish an individual developer's contribution or competition eligibility.

| Date and basis | Developer | Task or change | Tool and model | Prompt | Assistance | Human review or modification | Evidence |
|---|---|---|---|---|---|---|---|
| 2026-12-21, import commit | Team, individual split unverified | 5bbcdec | Codex, version unrecorded | R1 | Initial simulator, visuals, sandbox, physics upgrades and tests created with AI assistance | Individual changes and review not established | Historical notes in VERIFICATION and PRECISION. Original suite rerun in B06. |
| 2026-12-25, commit dates | Team, individual split unverified | c262a9f, 145b86b | Codex, version unrecorded | Pages patch application and CI setup, original discussion in restricted thread | Applied supplied Pages patch, assisted with CI and local hook | Authorship of supplied patch unverified | Historical main checks passed before this restructuring. |
| 2026-12-28, review artifact | Team, individual split unverified | Phase A | Codex, version unrecorded | R2 | Read specification and implementation, audited architecture, ran scientific and camera probes, proposed eight ADRs | Team confirmed all eight decisions in R3 | Historical 50/50, build passed. Seasonal and camera issues reproduced. |
| 2026-12-28, local work | Team, individual split unverified | B01–B09 | Codex, version unrecorded | R3 | Documentation, architecture checks, server foundation, client relocation, CI wiring, review templates and browser harness | Team confirmed the copyright line separately. Independent implementation review pending. | 50 original + 2 architecture client checks, 8 architecture + 3 integration server checks, builds, negative fixtures, Chrome and actionlint. See [results](../PROGRESS.md). |
| 2026-12-28, local work | Individual split unverified | S0-01 | Codex (GPT-6), Node, Chrome, Playwright | S0-01 request in project chat | Reproduced the dated Earth pole defect, checked USNO, JPL and IAU references, implemented the correction, tests and documentation. | Independent client and science review pending. | [Seasonal results](../ASTRONOMY.md#earth-seasons-in-by-date-mode) and [verification](../PROGRESS.md#current-verification). |
| 2026-12-28, local work | Denis branch (`cc549fb` base) | S0-02 | Antigravity (Gemini Helium High), Node 24.21.0, Vite preview, built-in browser subagent | S0-02 task request in project chat | Reproduced sandbox post-drag resize defect (TDD RED and browser), updated `CameraRig` resize framing and offset snapping, added `client/tests/resize.test.ts`, verified unit/architecture/build checks and desktop/mobile browser viewports. | Independent client review pending. | See [verification](../PROGRESS.md#current-verification). |
| 2026-12-28, local work | Denis branch (`8312e18` base) | S0-03 | Antigravity (Gemini Helium High), Node 24.21.0, headless Microsoft Edge (CDP React hook profiler), Vite dev | S0-03 task request in project chat | Profiled baseline rerenders, added TDD RED `client/tests/subscriptions.test.ts`, implemented channel-based frozen snapshot subscriptions in `client/src/state/model.ts` and `useSyncExternalStore` hooks in `client/src/hooks/useSimulation.ts`, updated `World` and UI components to subscribe narrowly, removed global `App` refresh, ran tests/architecture/build/Prettier and post-change profiling. | Independent client review pending. | See [verification](../PROGRESS.md#current-verification). |

## Restricted evidence

The custodian should retain the exact files outside Git. Names plus SHA-256 identify local evidence without disclosing account paths. R1 is a formatted transcript, not an exact full-history archive. The original private Codex conversation remains the source for earlier verbatim prompts and the license reply. Confirm completeness and model identities before competition submission.

| ID | Local restricted record | SHA-256 |
|---|---|---|
| R1 | ORBITAL-chat.md, early simulator conversation export | `fb77bc74ab1776ab70b487f2071d2c7d00184a9270ed5b2d01c5f355776f4a25` |
| R2 | PhaseB-review/phase-a-prompt.txt, original architecture request | `39e60ac0f8f887e6f8901177b892dc106c46bd1db0ed619c6fcb0774a6c2b69d` |
| R3 | PhaseB-review/phase-b-prompt.txt, approved foundation continuation | `b2c6e94c058664d5271e20874c9fa4c7c319c40b5120d5070df442c94d0da0e6` |

Original prompts and the Phase A report are restricted local artifacts. Do not place raw chat in this repository. Record future work with the same columns, an immutable prompt reference, known resources, actual human changes and verification. Use [templates](PROMPTS.md) only as starting points. Review disclosure with the team and redact private information before any authorized release.
