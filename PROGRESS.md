# ORBITAL shared progress

**2026-12-28 · Phase B foundation implemented locally, awaiting independent review.** Stage 0 continues. [PLAN](PLAN.md) owns scope and dependencies. Confirm current status from source, history and fresh checks before starting.

| PLAN IDs | State | Owner / handoff |
|---|---|---|
| B01, B02, B03 | Local documentation, team rules, disclosure register, eight accepted decisions, PR checklist and confirmed MIT notice prepared. | Team to review privacy and attribution before publishing. |
| B04, B05 | Host, module wiring, schema configuration and architecture/integration tests verified locally. | Server reviewer to check scope and boundaries. |
| B06, B07 | Mechanical client relocation and import/type guardrails verified. | Client reviewer to confirm move and saved-system compatibility. |
| B08 | CI and deploy wiring implemented and locally linted. No remote run of these changes. | CI reviewer to observe first approved PR and main run. |
| B09 | Desktop and mobile viewport checks passed except the inherited resize defect. | Client area, S0-02. |
| B10 | Pending second-developer review. | Assign the other developer for each review group. No reviewer sign-off recorded. |
| S0-01 | Dated Earth pole and seasonal regression implemented locally on Yaroslav from c04f161. | Client and science review pending. See [reference checks](ASTRONOMY.md#earth-seasons-in-by-date-mode). |
| S0-02 | Sandbox post-interaction camera resize framing implemented locally on Denis from `cc549fb`. | Client review pending. Original tests, editor zoom and user orbit angle preserved. |

**Work in progress.** Local Phase B handoff on Yaroslav, base `145b86b`. No other developer assignment recorded here. Add one row per active ID, owner and branch. Preserve concurrent entries. No automatic staging, commits, push, merge or deployment.

## Current verification

- S0-02, 2026-12-28. Base `cc549fb` on `Denis`. Reproduced the resize defect first: `client/tests/resize.test.ts` failed 2/4 before the fix (`Aeris` at x=483.6 px on 390×844; zoomed `Solis` clipped on portrait resize), and browser reproduction on the unmodified build cut off `Aeris` and hid its label on 390×844 after dragging a paused Sandbox orbit. After updating `CameraRig` in `client/src/controls/camera.ts` to snap view offsets on viewport size change and analytically fit previously framed spheres along the user's preserved viewing direction/target with edge margin, `npm test` passed 64/64 (including the original 50 and 10 seasonal tests), `npm run test:architecture` passed (science compile + 2/2), `npm run build` succeeded (`index-DHVtzSGS.js`), and targeted Prettier passed on both changed files. Headless browser verification at `1440×900` → `390×844` → `844×390` → `1440×900` without Reset camera kept both `Solis` and `Aeris` meshes and labels visible across all viewports (390×844 `Aeris` label right edge 359.6 px; restored 1440×900 matched pre-resize label coordinates identically), with 0 console errors. Placement editor zoom controls verified on `1440×900` and `390×844` on the prior fix build before the final margin tweak (`padX`), not re-run in the browser after the `padX` tweak; unit editor zoom test passed on the final build. Physical mobile devices and non-Chromium browsers were not tested.

- S0-01, 2026-12-28. Before the fix all eight 2026 scene cases failed in both scales (June −0.149°, December +0.153°). After the fix all eight passed within 0.1°. Node 24.16.0 passed 60/60 client tests including the original 50, science compilation, 2/2 architecture checks, production build and targeted Prettier checks. Chrome 159 with software WebGL reopened all four UTC events in both scales at 1440×900 and 390×844 on the production build. No captured warnings, console errors or HTTP errors. The scene tests measured declination. The browser checks verified calendar and scale controls.

- Node 24 on Windows. Baseline and relocated client both passed all 50 tests and the production build. SHA-256 matched all 11 original test files including the reference and all 83 dist files. Science compilation and two architecture tests passed. The updated local Git hook passed without a commit.
- SDK 10.0.201. Restore and Release build passed with zero build warnings/errors. All eight architecture and three integration tests passed. Real startup checks returned the Vite page and API liveness. EF metadata was checked without contacting a database.
- An isolated candidate copy passed clean client installation, both builds and all suites. Deliberately importing scene from physics and referencing the Lessons implementation from Guide failed their respective checks there. Both edits were confined to the copy.
- Chrome 159, headless software WebGL, 1440×900 and 390×844. Explore, Earth, By date on 21 June 2026, Sandbox, third body creation, saving, reload, restore and return to Explore worked. All build resources served under the Pages base. Zero captured console warnings/errors. After camera drag and resize the planet disappeared. Reset restored it. Local evidence is in the private PhaseB-review/browser folder.
- actionlint 1.7.12 passed both workflows. Verified the client/dist input locally. GitHub-hosted execution, artifact transfer and remote publication remain untested for this change.

## Remaining work and known risks

- [ADRs 0001–0008](docs/adr/) are accepted. Module assemblies, internal contexts and public registration are in place. Contract projects start with actual consumers. Store migration, route changes, authentication, real providers, business endpoints and migrations remain future work.
- Next, B10 review, S0-01 review, S0-02 review. S0-03–08 cover the root refresh, screens, localization, accessibility, payload and physical devices. S0-09–11 cover provider, database and competition readiness. S1–S4 remain planned.
- **Before publication** review the authoritative TZ for planning details, confirm restricted prompt custody and run the remote checks only after authorization. No live PostgreSQL roles, physical device coverage, AI eligibility or load capacity verified.
- **Historical evidence** in [VERIFICATION](VERIFICATION.md) and Phase A predates this work. The prior main CI and Pages results cannot certify these local workflow changes.
