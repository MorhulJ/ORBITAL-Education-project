# ORBITAL architecture

[Requirements](TZ.md) · [Plan](../PLAN.md) · [Status](../PROGRESS.md) · [HTTP contracts](API.md) · [Decisions](adr/)

The browser is the working product. The new API is a separately runnable foundation. It has no school records, migrations or connected providers. Sections marked **target** define approved direction for future work. Approval of architecture does not change TZ.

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

| Owner | Schema | Future data, behavior and public operations |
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

**Enforcement.** ArchitectureTests inspect project references including unused ones, enforce an acyclic allow-list, inspect compiled module references, restrict public types and forbid friend assemblies. IntegrationTests resolve the actual contexts and check schema, provider and migration-history options. A schema alone cannot enforce database privileges. The [S0-10 disposable PostgreSQL check](../server/postgres/README.md) verifies scoped connections, runtime and migration roles, denied foreign reads and writes, owner-only history fixtures and a logical restore. The test uses synthetic tables. Review real migrations and grants before business data, and obtain human approval for ownership, hosting and retention.

## Client and simulation

Current paths are under [client/src](../client/src). App owns one Simulation and mounts World, which runs the frame loop, camera, scene and picking. Simulation advances independent Explore and Sandbox clocks. Sandbox owns the mutable physical state. Existing controls and scene share types, and the React root still receives periodic HUD refresh requests. Keep the current behavior until the corresponding PLAN tasks.

**Target dependency direction**

- app composes routes, pages, runtime and a single persistent scene. Pages compose feature entry points. Features own UI workflows and call typed API and simulation interfaces. Shared utilities, dictionaries and transport never import features.
- Simulation owns clocks, commands, authoritative bodies and observations. Rendering and camera consume simulation views and neutral target geometry. Three.js never decides grades. UI submits commands and reads results without implementing equations.
- Pure physics and astronomical computation remain free of React, DOM and Three.js. Client architecture tests use TypeScript resolution, import graph checks and a separate no-DOM science compile. The offline artwork generator is a Node tool. Existing UI deep imports and camera/scene type sharing still need incremental cleanup.
- Move writers behind commands before switching each UI reader to useSyncExternalStore. Publish cached immutable channel snapshots only on meaningful changes. Selection and faults are immediate. Time and numeric HUD values are sampled. Keep transient input strings local. Keep frame-rate vectors outside React, assess tasks at committed simulation ticks, and unsubscribe on unmount.
- Keep one route-independent renderer. Translate labels, accessibility text, errors and catalog content through typed uk/en dictionaries with Intl. Preserve existing browser saves under `orbital.systems.v1` and snapshot v1 exchange. Origin changes require explicit export/import.

### Scientific boundaries

Keep [SANDBOX](../SANDBOX.md), [PRECISION](../PRECISION.md), [ASTRONOMY](../ASTRONOMY.md) and [MATERIALS](../MATERIALS.md) authoritative for numerical and visual assumptions.

| Boundary | Contract |
|---|---|
| Sandbox.advance | Simulated seconds, binary64 CPU values, positions and radii in Mm, velocity km/s, acceleration km/s², Earth masses. Right-handed XYZ, Y up, XZ placement. Four-second ticks with bounded substeps. |
| Integrator.step | Newtonian pair forces, force-gradient integration and swept spherical contacts. Merges conserve mass, volume and linear momentum. Future assessment evidence must use ordered solver events, never mass-change artwork. |
| Sandbox.predict | Integrate copies under a bounded horizon. Drafts and paths never count as measured history. Record actual duration if shortened. |
| measure | Energy and momenta in SI, center in Mm. Future readings carry tick, body IDs, frame, units, uncertainty and formula version. Validate finite inputs and use tolerance, not formatted strings. |
| Explore | UTC days since 2026-01-01, catalog km, kg, AU and hours as specified in astronomy.ts. Map ecliptic (X,Y,Z) to (X,Z,−Y). Dated eight-planet model 1800–2050, illustrative satellite phases. No measurement from compressed layout or pixel positions. |

The [dated Earth pole](../ASTRONOMY.md#earth-seasons-in-by-date-mode) is computed in client/src/data/orbits.ts. The scene consumes its unit vector. Signed solstice and equinox tests cover both display scales. The post-interaction resize defect remains tracked in PLAN. Before grading require formula fixtures across client/server, including mass-ratio assumptions, near-zero tolerances and sampling error.

## Guide and privacy · target

Local bilingual facts, simple commands and sequential reviewed hints work without a provider. Server flow is authorization → class policy and assessment restrictions → quota → privacy filtering → prompt construction → IChatClient → strict response and command validation. Use scoped history with teacher visibility notice and erasure. Keep model integration, speech, logs and command execution distinct.

Never transmit keys, identifying text, credentials, answer keys, private work, unrestricted scene names or database rows to models. If privacy cannot be assured, keep the request local. Do not enable providers until the responsible adult verifies eligibility for minors, school approval, retention, voice rights and applicable terms. Disable microphone by default. Limit approved AI history to at most 12 months and honor earlier erasure. No automatic tools, file access, raw HTML or arbitrary model code. See [API](API.md) for policy.

## Verification and release

Node tests cover orbital math, RK4 comparisons, collisions, snapshots, previews, clocks and framing. Preserve the original test files. Use the commands in [AGENTS](../AGENTS.md) and [browser checks](PROMPTS.md#browser-acceptance). Add unit tests with the first domain behavior. Real database, security, offline, browser and load gates follow PLAN.

CI checks both stacks on PRs and non-main branch pushes. On main the Pages workflow calls that same CI workflow, packages client/dist and waits for both jobs before deploying. Only the deploy job has Pages write and OIDC. Keep the Pages base /ORBITAL-Education-project/. Manual deployment is restricted to main. No backend secrets or server artifacts go into the frontend bundle.

Target school deployment uses Compose, an HTTPS origin with SPA fallback excluding API and asset paths, private API, PostgreSQL, audio storage and separate TTS. Build the school frontend for its host base. Verify backup restoration for database and files and rehearse a local copy. This deployment is future work.
