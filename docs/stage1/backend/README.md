# Stage 1.0 · Backend preparation for review

**S1-00B · 2027-01-02 · Proposal only.** Local preparation passes with remarks. Formal Stage 0 closure and Stage 1 feature work remain blocked. This package proposes no production change. [PLAN](../../../PLAN.md) is the only implementation roadmap. [TZ](../../TZ.md) owns requirements, including §§4–5, 11, 13 and 16.1.

| Review material | Use |
|---|---|
| [Domain and database diagrams](domain.md) | Ownership, constraints, named workflows, approval boundary and first migration checks |
| [HTTP and security matrix](http.md) | Role and resource checks, DTO semantics, enrollment, recovery, antiforgery, replay and grading |
| [Offline OpenAPI draft](openapi.json) | 34 paths, 39 operations, 49 component schemas. Reserved example origin. Do not target a live service. |
| [Synthetic fixtures](fixtures.json) and [checks](contract.test.mjs) | 50 examples for 29 operations, including negative responses. No credentials, production content or private answer keys. |
| [Denis's preparation](../../S1-00.md) and [current API](../../API.md) | Coordinate before adopting any mock, endpoint, field or policy. |

## Audit and sequencing decision

Reviewed local `Yaroslav` at `bf0483475c52ead4247688f850e870a834ed1319`, initially clean. Local tracking refs for origin/development and origin/Yaroslav agreed at inspection. The local development branch was behind. History contains the S0-13 hardening (`6d11c26`), S0-14 remediation (`50d30ad`) and Denis's S1-00 (`2d21922`, merged via PR 16). Integration in this checkout is verified. No remote refresh, hosted run or human sign-off inferred.

- [Program.cs](../../../server/src/Orbital.Api/Program.cs) composes five modules in a .NET 10 Minimal API host. Only health and Development OpenAPI exist. [Architecture](../../ARCHITECTURE.md) and accepted [ADRs 0001–0008](../../adr/) retain a modular monolith, internal vertical slices, per-owner PostgreSQL, science/UI separation, restricted Guide and same-origin Identity direction. There are no business entities, migrations, consumed contract assemblies or authentication endpoints.
- [Boundary tests](../../../server/tests/Orbital.ArchitectureTests/BoundaryTests.cs) and [MSBuild evaluation](../../../server/tests/Orbital.ArchitectureTests/ProjectEvaluation.cs) cover direct, imported, unused and conditional references in Debug and Release, compiled references and registration-only exports. Existing tests prohibit direct host references to Contracts. Resolve host orchestration explicitly before coding. Actual business schema mappings and operation-level restrictions remain future gates (B10-S04/S05).
- [Integration tests](../../../server/tests/Orbital.IntegrationTests/) exercise the host, five scoped internal contexts with distinct connection settings and per-schema histories. The [disposable probe](../../../server/postgres/README.md) tests separate runtime and migration roles, denied foreign access and logical restore using synthetic tables. Production grants, backups and data erasure are unverified.
- [CI](../../../.github/workflows/ci.yml) checks both stacks, including analyzer coverage, required PostgreSQL result validation and InspectCode severity. [Pages](../../../.github/workflows/deploy.yml) reuses checks before deploying the static client. No hosted backend or session support follows from a Pages deploy. The new offline documentation test runs manually. No workflow change.

| Gate | What remains open | Effect |
|---|---|---|
| Local technical base | S0-13 and S0-14 integrated. Local suites green. S0-01–05 reviews and S0-10 technical review remain. | Sufficient for this design and offline examples. No technical need for live student data or providers to run synthetic tests. |
| Formal entry | [S0-14 record](../../S0-14.md), second developer B10 and Stage 0 review including S0-12–14, human acceptance of ADRs 0009–0011, hosted checks and scope reconciliation. | No S1.1 coding by default. A green local run does not close these items. |
| Learning and devices | S0-01 science and content review, S0-06–08 actual desktop, weak laptop, Android, iPhone, tablet and classroom display or board evidence, both languages and performance targets. | Blocks acceptance claims and classroom readiness. No new device or teacher results here. |
| Provider and voice | [S0-09](../../s0-09/README.md) selection, rights, age eligibility, costs, data flows and authorized synthetic trial still open. | TZ §16.1 explicitly includes model and voice selection in Stage 0. Blocks formal closure even though the narrower S1 dependency list omits S0-09. No provider traffic allowed. |
| Deployment and real records | S0-10 operator, hosting, jurisdiction, access, retention, restore and deletion policy, school and responsible adult privacy decisions, HTTPS, key custody and operational drills. | Block production and real pupil processing. Disposable tests grant no authority to collect names. |
| Competition | [S0-11](../../s0-11/rules.md) route, dates, eligibility, supervisor, rights, disclosure and evidence custody need human confirmation. | Blocks formal submission. No entry, external disclosure or competition eligibility claim. |

**Proposal to owners.** Default to waiting for the outstanding prerequisites. If scheduling requires parallelism, explicitly record a time-limited exception for local synthetic work only after B10, foundational reviews, ADR disposition, ownership and first contract decisions. Name the exact deferred evidence, accountable people, expiry and stop conditions. Keep Stage 0 open. Do not waive any TZ requirement. Parallelize the reviewed client mock and server slices, and the lesson projection and identity work as shown in [PLAN](../../../PLAN.md). Stop before connecting real services, processing real data or claiming acceptance. No such exception is recorded here.

## Decisions requiring human approval

| Decision makers | Decision to record before the affected work |
|---|---|
| Both project owners | Choose strict sequencing or the limited exception above. Agree whether the host may reference enumerated owner Contracts, with tests for each operation. Approve API draft revision, 202 semantics beyond existing success conventions, paging, per-request bounds and change process. Record significant decisions by ADR. |
| Owners, responsible adult and school | Confirm one pupil per class binding, no automatic linking across classes, first-name collision handling and accessible alternatives. Approve proof of identity during pairing, challenge/reset lifetimes, same-device return on shared machines, session lifetime, password rules, lockout and shared-network rate limits. |
| Owners and school | Confirm member removal versus immediate erasure, adult deletion with owned classes, last-admin continuity, grade visibility for admin-owned classes, retention of replay evidence and deletion completion process. No broad admin gradebook by default. |
| Subject teacher and owners | Approve lesson 1–3 sources, units, date tolerances, practice history, guest hint/check experience, incomplete submission, task trust labels, feedback, ties, abandoned single attempts and offline lateness. The fixtures are UI samples only. |
| Owners and operators | Decide when issued-account provisioning and CSV import, real email delivery and Google sign-in enter scope. Credentials and one-time links require separate review. Preserve the TZ inventory and scope-cut process. No silent deferral or integration approval. |
| Adult, owners, school and supervisor | Resolve operational, device, model, voice and submission gates independently. No approval may be inferred from this proposal. |

## Integration handoff for Denis

Use [S1-00 §§5, 9–10](../../S1-00.md) for client ownership. Jointly agree the revision before building the mock. Keep transport in shared/api, runtime-decode unknown JSON, keep session and token in memory, cancel superseded reads and use explicit local mock selection only. Preserve FSD, the persistent canvas and loop, uk/en, v1 saves and static Pages guest behavior. Never fall back to mock saves after a real failure.

1. Look up a fixture by name. Its `operation` matches an OpenAPI operationId. Substitute `path` fields, use `request` as JSON and optional `requestHeaders` for concurrency. Return `status`, `headers` and optional `body` only. Mock cookies and token handling in memory. Do not send examples anywhere. Treat negative outcomes as separate scenarios. Simulate transport cancellation and network failure in the eventual fake transport.
2. **FE-S1-03/04/08** use teacher → createClass → open, then a separate guest → join → me. Check roster and classDetail. Try invalidCode, duplicate, cooldown, wrongRole, foreignClass, badCsrf, stale and serverError. The code expires at expiresAt. Join creates a session. An existing pupil uses requestRecovery → pairings → approve → resume, across the pupil and owner browsers. restricted models forced password change.
3. **FE-S1-05–08** use catalog → lesson1/2/3, assign → list → start → hint → observation → answer → resumeList → readAttempt → submit → afterSubmit → myResults or gradebook. Follow lessonId and versionId from the assignment even if the catalog has changed. Use activeAttemptId for resume, bestResult for current best and attemptLimit for new-start eligibility. The observation is a retry and the example submission is late. The sample score has no answer key behind it.
4. Test expired before submit, identical replay, changedReplay, repeatAnswer and singleLimit independently. Use unassigned for an empty dashboard. Check subject changes before replay. Guest startup and logout are separate states. Do not persist the mock roster.
5. **FE-S1-01/02/09–11** remain client integration checks. Synthetic responses do not verify navigation, accessibility, localization or rendering. At implementation compare the approved revision against generated Development OpenAPI and actual HTTP integration tests, including error cases, before switching the transport. Coordinate edits to PLAN, API, progress and disclosure with both developers.

## Local verification and limits

Run `node --test docs/stage1/backend/contract.test.mjs` from the root using Node 24. The five tests cover draft separation, references, access labels, antiforgery, fixture shapes, sequence, resume, replay, recovery and negative examples including unsolicited grade fields and nested target leakage. The focused checker handles the schema subset in use. It is not a full JSON Schema engine. Credentials and token flows are specified but excluded from concrete secret-bearing requests. The separate disposable Microsoft.OpenApi 2.13.0 parse returned 34 paths, zero errors and zero warnings.

The [repository procedure](../../../AGENTS.md) ran against a disposable snapshot of this base with cached dependencies. No server, client, workflow or package changes followed.

| Check | Actual local result |
|---|---|
| .NET SDK 10.0.201 tool and solution restore, non-incremental Release with reports | Passed, zero active errors and warnings. Coverage 8/8 projects, quality gate tests 3/3. |
| Compiler SARIF | 73 notes across test projects (SDK 1, Sonar 2, Meziantou 68, Roslynator 2). Existing in-source CA2000 ×2 and S2701 ×1 separate from active diagnostics. See [S0-12](../../S0-12.md). |
| Architecture and integration | 19/19 and 5/5, zero skipped. PostgreSQL enabled, named TRX validation passed. Disposable resources cleaned up. |
| ReSharper InspectCode 2026.3.2.1 / actionlint 1.7.12 | Severity gate passed, 21 notes, no warnings or errors. Workflow lint passed. |
| Client with Node 24.16.0 | Offline clean install, Prettier, Oxlint, strict TypeScript 7.1.2, 97/97 tests, 7/7 architecture tests including scientific isolation, bundle and notices passed. |
| Host smoke test | Disposable Release host on loopback in Development. Health returned 200 with status ok. Generated OpenAPI returned 200 and listed only health. GET /api/me, /api/lessons and /api/classes returned 404. Process stopped. |
| Proposal | Prettier passed for the new test. 5/5 offline tests. No application endpoint, business migration, real credential or live integration tested or introduced. |

No new browser run, physical device test, external provider, remote CI, production database or independent human review was part of this preparation.
