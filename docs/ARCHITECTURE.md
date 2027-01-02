# ORBITAL architecture

[Requirements](TZ.md) · [Plan](../PLAN.md) · [Status](../PROGRESS.md) · [HTTP contracts](API.md) · [Decisions](adr/)

The browser is the working product. The new API is a separately runnable foundation. It includes [local Identity](STAGE-1.1.md) and its first migration. No real school records or connected providers. Sections marked **target** define approved direction for future work. Approval of architecture does not change TZ.

## System context

```mermaid
flowchart LR
    User[Guest / pupil / teacher] --> Client[React and persistent Three.js scene]
    Pages[GitHub Pages] -->|static demo| Client
    Client -. future same-origin HTTPS .-> Api[ASP.NET Minimal API]
    Api --> Identity
    Api --> Classrooms
    Api --> Lessons
    Api --> Progress
    Api --> Guide
    Progress -->|ClassAccess| Classrooms
    Progress -->|PublishedLessons| Lessons
    Guide -->|GuidePolicy| Classrooms
    Guide -->|AssessmentContext| Progress
    Lessons -. reviewed narration .-> TTS[Private TTS service]
    Guide -. approved filtered requests only .-> AI[Optional IChatClient adapter]
```

## Host and modules

One .NET 10 process composes five implementation assemblies. Each exposes a public registration method and an internal EF Core context. Npgsql uses an owner-specific connection configuration, default schema and migration history table. No secrets or database needed for liveness. Infrastructure lives in each module's Infrastructure/Persistence. Future features live under Features/UseCase with a focused endpoint, request/response, validation and handler. Keep related small functions together. Extract domain invariants when reused. Do not add empty contract or SharedKernel projects.

| Owner | Schema | Ownership and intended operations |
|---|---|---|
| Identity | identity | Identity users, credentials, roles, session lifecycle, recovery. Host-facing account and session operations. |
| Classrooms | classrooms | Classes, memberships, code windows, roster import and policy. ClassAccess, GuidePolicy and enrollment operations. |
| Lessons | lessons | Lessons, immutable versions, steps, private answer definitions, copy grants, reviewed drafts and audio metadata. PublishedLessons supplies safe projections and private evaluation. |
| Progress | progress | Assignments, attempts, answers, hints, lab reports, marks, awards and replay receipts. AssessmentContext exposes restrictions only. |
| Guide | guide | Scoped messages, quota counters, output validation, reporting and fallback. Host-facing question and draft requests. |

**Target matrix.** Row calls column. The four allowed edges are reserved. There are currently zero cross-module references.

| Caller / owner | Identity | Classrooms | Lessons | Progress | Guide |
|---|---|---|---|---|---|
| Identity | own | — | — | — | — |
| Classrooms | — | own | — | — | — |
| Lessons | — | — | own | — | — |
| Progress | — | ClassAccess | PublishedLessons | own | — |
| Guide | — | GuidePolicy | — | AssessmentContext | own |

Progress checks membership and version eligibility before recording results. Guide checks the class policy and current assessment restrictions without receiving grading data. The named owner defines the minimal interface and immutable DTOs in its own Orbital.Name.Contracts assembly when first consumed. Contracts have no implementation references. No other module reads a foreign context, table or entity. No transitive access through a general service locator. Only Orbital.Api wires all modules.

Use direct contract queries for immediate decisions. Coordinate joins, teacher drafts and deletion in named host workflows. For example, reserve a class place, provision a scoped identity, activate membership, then issue the session. Retry by operation ID and expire abandoned reservations. Keep transactions local to each owner. Track critical cross-owner cleanup durably and retry it. Reserve in-process events for optional follow-up. No broker. SharedKernel requires a demonstrated shared primitive and review.

**Enforcement (S0-13).** [Boundary tests](../server/tests/Orbital.ArchitectureTests/BoundaryTests.cs) inventory production projects under `server/src`. A dedicated contracts project must belong to one of the five owners and use its exact `Orbital.Name.Contracts` project and assembly name. It receives no outgoing project edges. Implementation assemblies export just their own static module class and registration extension. A namespace ending in `.Contracts` grants no exception. Compiled module references and friend attributes are checked separately.

[SDK evaluation](../server/tests/Orbital.ArchitectureTests/ProjectEvaluation.cs) inspects Debug and Release `ProjectReference` items after props, targets and conditions, including unused references. MSBuild's full paths must match inventoried projects, with Windows case folding and ordinal comparison on Linux. Literal direct declarations also retain their original check. Items created only during target execution fall outside this evaluation. Review custom build targets and extend the configuration matrix before introducing new target frameworks or configurations.

Host tests verify the five internal contexts, scoped lifetimes, distinct connection settings, provider, default schema and migration history. The [S0-10 disposable PostgreSQL check](../server/postgres/README.md) exercises runtime and migration privileges, denied foreign reads and writes, owner-only history fixtures and logical restore. A separate [Identity lifecycle test](../server/tests/Orbital.IntegrationTests/IdentityDatabaseTests.cs) applies the real migration as its owner, tests the runtime login, denied access and restoration. Other owner models remain empty.

**Stage 1.1.** [AddIdentityModule](../server/src/Modules/Identity/IdentityModule.cs) is still the only Identity export. Internal handlers register a framework route delegate at composition time. The host invokes delegates once, installs authentication, authorization, rate limits and mutation protection and describes the browser protocol in Development OpenAPI. No project reference exceptions, foreign queries, new contract assembly or service lookup in handlers. Unclassified endpoints are denied. Only explicit anonymous routes are public.

**Continuing enforcement (B10-S04 and B10-S05).** Identity now has [mapping and migration checks](../server/tests/Orbital.IntegrationTests/IdentityPolicyTests.cs). Repeat them as each remaining owner gains a migration. Contract-operation checks await the first consumer. Obtain human approval for ownership, hosting, retention and recovery.

- **Entity mappings.** At the first business migration per owner, require a nonempty expected set of relational mappings. Check each table, including owned, join and split mappings, and each migration operation and generated SQL for owner-only schemas, history and grants. Run the migration as its migration role, then repeat privilege and restore tests with real schema structure and synthetic data. Review raw SQL explicitly.
- **Contract operations.** At first contract use, test members and call sites against the matrix above. Progress may use only ClassAccess and PublishedLessons. Guide may use only GuidePolicy and AssessmentContext. Add negative tests for other operations on an allowed assembly and for grading or answer data reaching Guide. Assembly references alone cannot prove these restrictions.

## Client and simulation

The [client](../client/src) now follows page-first Feature-Sliced Design. See [0009](adr/0009-feature-sliced-client.md) for public APIs and [0010](adr/0010-typescript-native-api.md) for native module resolution. Both document S0-12 implementation pending human ADR acceptance.

- App owns the React root, composition, URL synchronization, provider and persistent shell. The Explore and Sandbox routes render UI over one World. The viewport widget owns rendering, camera control, the runtime context contract and scene host. The catalogue widget is independent.
- An entity owns one Simulation and its typed UI commands. React observes cached channel snapshots through the entity's separate React entry. The provider publishes the existing World handle on readiness. Frame-rate vectors stay outside React. Selection, camera tools and the editor use existing accessors and commands. There is no second simulation clock.
- Cross-layer imports use explicit `@/` public entry points. Independent slices cannot import each other on the same layer. Shared holds pure physics, astronomy, UI primitives, localized dictionaries and asset paths. Each scientific library is self-contained and compiles without DOM. Camera and renderer code cannot import React or learning features. The offline artwork generator lives in client/tools.
- Preserve Intl formatting, language preference, the `orbital.systems.v1` local store and snapshot v1. An origin change still requires explicit export and import.
- The [Sandbox library](../client/src/pages/sandbox/model/savedSystems.ts) owns collection parsing, record boundaries and conditional writes. Shared physics validates individual v1 snapshots and never sees browser storage. Invalid records retain their original JSON for download. The panel requires a second action to delete a record or reset a malformed document. It rejects a changed source before writing. This comparison cannot make concurrent tabs transactional.
- Generate translated draft names only on creation, duplication and untouched type changes. Keep stored names intact. Shared i18n formats readings after measurement. Display text must never be parsed as numerical state.
- SceneHost observes panel geometry on resize and interface changes. World caches marker widths, checks the projected hit areas against those rectangles and hides obstructed labels. The catalogue remains available. Measurements do not add a frame loop. Dispose observers and event listeners with the world.

### Scientific boundaries

Keep [SANDBOX](../SANDBOX.md), [PRECISION](../PRECISION.md), [ASTRONOMY](../ASTRONOMY.md) and [MATERIALS](../MATERIALS.md) authoritative for numerical and visual assumptions.

| Boundary | Contract |
|---|---|
| Sandbox.advance | Simulated seconds, binary64 CPU values, positions and radii in Mm, velocity km/s, acceleration km/s², Earth masses. Right-handed XYZ, Y up, XZ placement. Four-second ticks with bounded substeps. |
| Integrator.step | Newtonian pair forces, force-gradient integration and swept spherical contacts. Merges conserve mass, volume and linear momentum. Future assessment evidence must use ordered solver events, never mass-change artwork. |
| Sandbox.predict | Integrate copies under a bounded horizon. Drafts and paths never count as measured history. Record actual duration if shortened. |
| measure | Energy and momenta in SI, center in Mm. Future readings carry tick, body IDs, frame, units, uncertainty and formula version. Validate finite inputs and use tolerance, not formatted strings. |
| Explore | UTC days since 2026-01-01, catalog km, kg, AU and hours as specified in astronomy.ts. Map ecliptic (X,Y,Z) to (X,Z,−Y). Dated eight-planet model 1800–2050, illustrative satellite phases. No measurement from compressed layout or pixel positions. |

The [dated Earth pole](../ASTRONOMY.md#earth-seasons-in-by-date-mode) is computed in client/src/shared/lib/astronomy/orbits.ts. The scene consumes its unit vector. Signed solstice and equinox tests cover both display scales. S0-02 added post-interaction resize regression coverage. Before grading require formula fixtures across client/server, including mass-ratio assumptions, near-zero tolerances and sampling error.

## Guide and privacy · target

Local bilingual facts, simple commands and sequential reviewed hints work without a provider. Server flow is authorization → class policy and assessment restrictions → quota → privacy filtering → prompt construction → IChatClient → strict response and command validation. Use scoped history with teacher visibility notice and erasure. Keep model integration, speech, logs and command execution distinct.

Never transmit keys, identifying text, credentials, answer keys, private work, unrestricted scene names or database rows to models. If privacy cannot be assured, keep the request local. Do not enable providers until the responsible adult verifies eligibility for minors, school approval, retention, voice rights and applicable terms. Disable microphone by default. Limit approved AI history to at most 12 months and honor earlier erasure. No automatic tools, file access, raw HTML or arbitrary model code. See [API](API.md) for policy.

## Verification and release

For each client build the [distribution plugin](../client/tools/notices.mjs) checks rendered module IDs and emits application and third-party notices. Review new runtime packages, fonts and embedded code before accepting a dependency change. See the [release inventory](s0-11/disclosure.md#stage-072-release-inventory) and [S0-14 evidence](S0-14.md).

Node tests cover orbital math, RK4 comparisons, collisions, snapshots, previews, clocks and framing. Preserve the original test files. Use the commands in [AGENTS](../AGENTS.md) and [browser checks](PROMPTS.md#browser-acceptance). Add unit tests with the first domain behavior. CI requires the disposable database role and restore test. The [quality policy](adr/0011-quality-gates.md) and [verification report](S0-12.md) describe the additional checks. Production security, offline and load coverage remain subject to PLAN.

CI checks both stacks on PRs and non-main branch pushes. On main the Pages workflow calls that same CI workflow, packages client/dist and waits for client, server and workflow validation before deploying. Only the deploy job has Pages write and OIDC. Keep the Pages base /ORBITAL-Education-project/. Manual deployment is restricted to main. No backend secrets or server artifacts go into the frontend bundle.

Target school deployment uses Compose, an HTTPS origin with SPA fallback excluding API and asset paths, private API, PostgreSQL, audio storage and separate TTS. Build the school frontend for its host base. Verify backup restoration for database and files and rehearse a local copy. This deployment is future work.
