# ORBITAL implementation plan

[TZ](docs/TZ.md) owns requirements and dates. This is the only implementation roadmap. Check [PROGRESS](PROGRESS.md) for evidence and assignments. IDs stay stable when work moves. Commands below run in the named area unless qualified. CI paths start at repository root.

## Stage 0 · Phase B foundation

| ID | Area | Work and TZ section | Needs | Acceptance and verification |
|---|---|---|---|---|
| B01 | docs | Context and approved decisions §§10–11,16–17 | — | One unmodified TZ, eight accepted ADRs and one plan. Compare TZ SHA-256 to the review copy and follow all document links. |
| B02 | docs | Team workflow and disclosure §§14,17 | B01 | AGENTS, progress, prompt register, review templates and PR checklist distinguish evidence from reports. Walk through a read-only review using PROMPTS. |
| B03 | docs | MIT and attribution §15 | — | Compare LICENSE notice to the confirmed rights holders and trace README to independent asset credits. |
| B04 | server | Minimal API and module wiring §11 | B01 | SDK 10 solution starts without secrets. From server run `dotnet restore Orbital.sln`, `dotnet build Orbital.sln -c Release --no-restore`, then verify GET /api/health. |
| B05 | server | Isolation and host tests §§11.3,14.2 | B04 | Five internal scoped contexts have separate model and migration schemas. Project, visibility and dependency tests reject forbidden references. Run `dotnet test Orbital.sln -c Release --no-build`. |
| B06 | client | Mechanical relocation §§2,10.1 | B01 | Preserve paths, test sources, v1 saves and Pages base. Run `npm ci`, `npm test`, `npm run build`. Compare pre/post build and original test digests. |
| B07 | client | Science and dependency gates §§10–11,14 | B06 | Numeric core type-checks without DOM. Forbidden UI imports and cycles are detected. Run `npm run test:architecture`. |
| B08 | CI | Both stacks and Pages §§14–15 | B05, B07 | Lint both workflows with actionlint. Verify client/dist paths and deploy-only permissions. After approval, observe PR checks and the first main deployment separately. |
| B09 | client | Browser acceptance §§2.4,10,14 | B06, B07 | Run the [browser scenario](docs/PROMPTS.md#browser-acceptance) at both sizes. Record restore, assets, logs and inherited defects. |
| B10 | docs | Integration review §§14.2,17 | B02–B03, B05, B08–B09 | Second developer compares against intended base, reruns both stacks, checks privacy/credits and records a verdict in the PR. |

**Parallel work.** After B01, the server owner can take B04–05 while the client owner handles B06–07 and B09. B02–03 can proceed independently of code. Coordinate CI and path changes in B08. Both developers review the other's area. Ownership here describes a division of work, not a claim of authorship.

## Stage 0 · subsequent tasks, outside Phase B

| ID | Area | Work and TZ section | Needs | Acceptance and verification |
|---|---|---|---|---|
| S0-01 | client | Correct dated Earth orientation §2.4 | B07 | First reproduce with the scene transform test. At both scales June/December give ±23.4° and equinoxes near 0°. Agree tolerance, check other axes against cited references. Run `npm test`. |
| S0-02 | client | Resize after sandbox interaction §2.4 | B09 | Test a paused orbit, drag then resize 1440×900 → 390×844 → landscape. Both previously framed bodies stay visible without reset. Retest editor zoom. |
| S0-03 | client | Simulation subscriptions §10.1 | B07 | Stable snapshots and unsubscribe tests pass. Profiler shows a paused clock and unchanged toolbar do not rerender with frame ticks. |
| S0-04 | client | Screen split and persistent scene §10 | S0-03 | Route between existing modes, back and forward. One canvas and one frame loop remain. Reload a Pages subpath and check saves. |
| S0-05 | client | Ukrainian/English dictionaries §§10,12 | B06 | Key coverage tests, plural and UTC checks. Switch languages manually and by browser locale. Inspect labels, errors and accessible names. |
| S0-12 | client + server + CI | Stage 0.5.1 · Architecture Modernization & Quality Gates §§10–14 | B07, B08, S0-03–05, S0-07, S0-10 | Implemented locally after Stage 0.5 and before 0.6. [Review pending](docs/S0-12.md). Require FSD 2.x and no-DOM graph checks, stable TS 7+, type-aware Oxlint, Prettier, central analyzers, SARIF gate, actionlint, both Release/production builds, regression suites with disposable PostgreSQL, Pages paths and 15 MB / 5 s at 20 Mbit/s checks. Record evidence in PROGRESS. |
| S0-06 | client | Touch and accessible display §§10.3,12,14 | S0-04, S0-05, S0-12 | Operate using keyboard, board and phone. Verify 44 px targets, projector contrast, short motion and gesture handling. |
| S0-07 | client | Economy assets §§12,14 | B06 | Verify KTX2 fallback, on-demand maps, attribution and ≤15 MB economy set via cold network trace. Time first usable view at 20 Mbit/s against 5 s. |
| S0-08 | client | Device baseline §14 | S0-06, S0-07 | Record actual browsers, Android, iPhone, weak laptop and board/tablet. Measure 30/60 FPS targets and record failures. |
| S0-09 | server | Provider and voice selection §§5.8,7,13,19 | B01 | Responsible adult reviews terms, licenses, data flows and quotas. Compare pronunciation and bilingual 50-prompt evaluation with synthetic inputs only after authorization. Record outcome or block. |
| S0-10 | server | Persistence readiness §§11,13–15 | B05 | Agree ownership, retention and hosting. In disposable PostgreSQL test separate roles, denied foreign reads and restore procedure before business migrations. |
| S0-11 | docs | Competition readiness §§14,17,19 | B02 | Confirm dates, eligibility, disclosure requirements, evidence custody and subject reviewer with team. Record unresolved items. |
| S0-13 | server + CI · Stage 0.7.1 | Backend architecture hardening and infrastructure remediation §§11.3,14.2 | B05, B08, S0-10, S0-12 | Implemented locally, independent review pending. Enforce evaluated Debug/Release references, registration-only exports, scoped contexts and key ownership. Demonstrate rejected regressions, isolated PostgreSQL restore and mandatory non-incremental CI gates. Document migration and contract checks deferred until real use cases. |
| S0-14 | client + release · Stage 0.7.2 | Frontend remediation and final Stage 0 technical acceptance §§10,12,14,15 | S0-06–08, S0-12, S0-13 | Implemented and verified locally. Independent review and physical acceptance pending. Verify mixed and malformed v1 recovery, unobscured markers, bilingual readings and names, landscape editing, notices in Pages output, performance, integrated gates and a consolidated acceptance matrix. |

S0-01 and S0-02 can start independently. The server owner can assess S0-09 and S0-10 in parallel with client work. Coordinate changes to shared files first.

## Stage 1.0 · preparation and proposed breakdown for approval

[Backend review, decision gates and Denis handoff](docs/stage1/backend/README.md) · [Frontend preparation](docs/S1-00.md). S1-00 and S1-00B are companion preparation records. Stage 1.1 authorizes the [local Identity subset](docs/STAGE-1.1.md) of S1-02 and S1-03 only. The broader breakdown remains a proposal. Neither the S1 milestone, its existing dependencies nor TZ dates change. No Stage 0 sign-off or implementation authorization is implied.

| ID | Proposed lead | Deliverable | Needs | Acceptance evidence |
|---|---|---|---|---|
| S1-00 | Denis | Existing frontend design and guardrails | S0-14 integrated | Review client journeys and passing boundary fixtures alongside backend proposal. |
| S1-00B | Yaroslav | Backend architecture and API preparation | S0-13, S0-14, S1-00 integrated | Audit, owner diagrams, decision list, security matrix, offline OpenAPI and synthetic examples validate. Joint review pending. |
| S1-01 | Both owners | Record go/no-go and freeze first contract | Both preparations, S0-01–05 and S0-10 review, explicit Stage 0 gate decision | Resolve host access and policy decisions, sign off scope and contract revision. Record any limited sequencing exception explicitly. Stop if declined. |
| S1-02 | Yaroslav | Host boundaries and HTTP protocol (Identity subset implemented locally) | S1-01 | First real consumer only. Test allowed and forbidden calls, anonymous policy, antiforgery on JSON, sanitized errors and generated spec parity. |
| S1-03 | Yaroslav | Identity vertical slices (teacher and development admin implemented, student issuance pending classroom scope) | S1-02 | Owner migration checks, synthetic teacher confirmation, session rotation, issued login, mandatory password change, revocation and reset tested without provider traffic. |
| S1-04 | Yaroslav | Classes, admission and recovery | S1-03 | Two-owner denials, quotas, expiry, duplicate joins, interrupted provisioning and device-bound recovery tested. Resolve roster issuance timing. |
| S1-05 | Yaroslav with Denis and subject teacher | Lessons 1–3 and published projections | S1-02 | Review bilingual source, allowed views and tolerances. Test immutable revisions, old-version reads and absence of private fields. |
| S1-06 | Yaroslav | Assign and start or resume | S1-04, S1-05 | Check ownership, pinned versions, current membership, single-slot races, unlimited attempts and separation of practice. |
| S1-07 | Yaroslav | Events, evaluation and results | S1-06 | Lost responses, changed replay, one answer, repeated observations, ordered hints, late submissions, best score and two-class isolation tested. |
| S1-08 | Yaroslav | Removal and deletion across owners | S1-04, S1-07 | Test access cutoff, interrupted retries, late writes, complete purge and restore reconciliation using synthetic data before enabling destructive actions. |
| S1-09 | Denis | Mock transport, session, classroom and player UI | S1-01, approved fixture revision | Use S1-00 scenarios in both languages with explicit mock flag. No hidden real-service fallback, persistent school data or simulator regressions. |
| S1-10 | Both developers | Synthetic local integration and S1 review | S1-03–09 | Compare runtime OpenAPI to agreed contract. Execute teacher → assignment → code join → lessons → result, recovery, deletion, isolation, FE-S1-01–11, full quality gates and independent reviews. Record unresolved release gates. |

Each business slice starts with failing tests. Apply the [first-migration and contract checks](docs/stage1/backend/domain.md) to every affected owner at first use. The overview below remains authoritative for milestones.

## Stages 1–4 · milestones only

| ID | Area | Scope and TZ section | Needs | Acceptance and verification |
|---|---|---|---|---|
| S1 | server | Login, classes, lessons 1–3, player §§4–5,11,16 | S0-01–05, S0-10 | End-to-end teacher assignment, code join and lesson result. Test isolation with two classrooms, version pinning and one-answer limits. |
| S2 | client | Four labs, tools and teacher reports §§6,8,16 | S1 | Run all four experiments against formula fixtures, repeat numeric and manual grading, export a report. |
| S3 | client | Editor, guide and remaining course §§5,7,16 | S2, S0-09 | Teacher previews, publishes and shares a copy. Review 12 lessons in both languages. Run the 50 prompts, command denials and offline fallback. |
| S4 | server | Drafts, narration, offline sync, motivation and trials §§5,9,12–16 | S3, S0-08, S0-11 | Repeat §16.3 in both languages, reconnect without duplicates, test 200-student load, restore backups and review feedback from at least five pupils and one subject teacher. |

Follow §16.1 for scope cuts and freeze. Cross-area milestones need both developers. Keep §18 work deferred.
