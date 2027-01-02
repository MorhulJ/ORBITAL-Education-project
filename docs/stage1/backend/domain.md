# Stage 1.0 · Domain and persistence proposal

**Review copy only.** The [host and dependency matrix](../../ARCHITECTURE.md#host-and-modules), [ADR 0003](../../adr/0003-module-boundaries.md), [ADR 0004](../../adr/0004-postgresql-and-data-ownership.md) and [ADR 0008](../../adr/0008-authentication-and-authorization.md) govern implementation. [Open decisions](README.md) must be resolved before use. The diagrams show proposed logical records. No new tables, references or grants exist.

## Ownership and calls

```mermaid
flowchart LR
  Host["Orbital.Api · named workflows"] --> I["Identity"]
  Host --> C["Classrooms"]
  Host --> L["Lessons"]
  Host --> P["Progress"]
  Host --> G["Guide · unchanged"]
  P -->|ClassAccess| C
  P -->|PublishedLessons| L
  G -. GuidePolicy .-> C
  G -. AssessmentContext .-> P
  I --> i[("identity")]
  C --> c[("classrooms")]
  L --> l[("lessons")]
  P --> p[("progress")]
  G --> g[("guide")]
```

Host arrows denote composition and future coordination. Only registration exists today. Inter-module arrows show allowed owner contract families, with Guide deferred. Keep one Minimal API host, internal handlers and mappings in the owning module, one vertical slice per use case under `Features/<UseCase>/`. Neither the host nor another owner queries a module's tables. No shared entities, service locator, friend access, cross-schema joins, foreign keys or shared transaction.

```mermaid
erDiagram
  Principal ||--o{ Session : owns
  Principal ||--o{ Credential : authenticates
  Classroom ||--o{ Membership : reserves
  Classroom ||--o{ CodeWindow : rotates
  Membership ||--o{ Recovery : authorizes
  Lesson ||--o{ Publication : versions
  Publication ||--|{ Step : freezes
  Step ||--o| PrivateRule : evaluates
  Step ||--o{ Hint : orders
  Assignment |o--o{ Attempt : pins
  Attempt ||--o{ Event : orders
  Event ||--o| Answer : records
  Event ||--o| HintOpen : reveals
  Event ||--o| Observation : reports
  Attempt ||--o| Result : finalizes
```

Each disconnected component is a separate schema. Cross-owner links below are opaque IDs checked by the owner. Use UUID keys internally, opaque wire strings except explicit client UUIDs, UTC instants (`timestamptz`), required columns unless noted, local FKs with explicit deletion behavior, unique constraints and indexes on parent IDs. Never accept the acting principal, role, ownership, scores or timestamps of receipt from the client.

| Owner | Logical storage and invariants |
|---|---|
| Identity | ASP.NET Core Identity principal, normalized unique issued username or verified adult sign-in identifier, credential hashes and role assignments. Adult and pupil profiles are disjoint. A pupil has one immutable classroom and membership binding, unique per membership, no email. Reuse Identity stores and token providers where applicable. Session stores opaque reference digest, subject, issue/expiry, security epoch and optional revocation time. Reject revoked, expired, restricted or disabled access on every protected request. Persist single-use verification/reset state without plaintext secrets. |
| Classrooms | Classroom has owner subject, title, state and revision. Membership has class FK, normalized first-name key, display spelling, access method, nullable provisional subject ID and state. Unique (class, name key) across reserved and active records, unique non-null student subject. Keep names here and compose student display at the host. Recovery references the matching membership and window and holds request, browser-binding digest, expiry, approval and consumption. Each code window stores a keyed lookup digest, validity interval and optional closure. Enforce a single unclosed window per class and unique active digest, explicitly closing expired rows before reissue. Only the owner receives the new code on opening. |
| Lessons | Lesson has stable ID and current revision reference. Publication fixes lesson FK, positive revision unique within lesson, format version, state, reviewer, release time and versioned evaluation rules. For each version, unique step ID and ordinal, nonempty bilingual text, typed options unique within step, allowed view/goal, bounded integer points. PrivateRule and ordered hints belong to a particular version and step. Enforce 1–3 unique hint ordinals when present. Never update historical content in place. Archive affects discovery and new eligibility, retain referenced revisions. |
| Progress | Assignment has classroom, creator, immutable lesson/version IDs, attempt policy and nullable due time. Attempt has client UUID, subject, classroom, nullable local assignment FK, version, next sequence, state and server times. For assigned work enforce matching class/version via composite local FK. Unique active slot per assignment and subject. For single policy reserve a unique (assignment, subject) slot through submission. Independent practice has a null assignment and separate history. Adult practice has no classroom. Student practice retains its classroom binding for access checks and erasure. |
| Progress events and results | Unique (attempt, sequence), one event kind per row, client answer UUID unique within subject and unique (attempt, question). Unique (attempt, step, hint ordinal). Allow repeated task checks, count a match once. Result PK is attempt ID, with immutable grading revision, totals, hint count, server submission time and late flag. Check 0 ≤ reported task points ≤ earned ≤ possible. Index by class, assignment, subject and submitted time with ID tie-breaker. Derive current best separately from the original receipt. |

Serialize class creation on an owner quota row and enrollment on the classroom row. Count reservations before enforcing 10 classes per teacher and 40 pupils per class. Check active window, name and capacity in the same transaction. Use an explicit Unicode normalization policy across all writers. Enforce uniqueness in PostgreSQL even under concurrent requests. A count followed by an unlocked insert is insufficient.

## Operations across owners

- **Progress → Classrooms.ClassAccess** asks about an authenticated subject, classroom and required action (assign, participate or view results). Return a decision and scope revision only. Filter results within that authorized class. No roster dump. **Progress → Lessons.PublishedLessons** resolves a publication, reads its safe projection, obtains one eligible hint or requests evaluation of validated evidence against a fixed version. Only return a bounded decision and awarded/possible points to Progress. Keep private rules in Lessons. No grading information to Guide.
- **Host surface needs approval.** Today [BoundaryTests](../../../server/tests/Orbital.ArchitectureTests/BoundaryTests.cs) allow host registration edges, and a single exported registration entry point per implementation. Propose minimal, explicitly enumerated Api → owner Contracts edges as each real consumer appears. Keep thin host adapters using constructor-injected interfaces and internal owner slices. Distinguish host-only operations from the narrower inter-module interfaces. Review with both developers and record the decision before changing the matrix or tests. Add positive and negative member/call-site tests including allowed assembly with forbidden operation, unused reference and grading leakage. No blanket dependency permission.
- **Join.** Host creates an internal workflow ID. Classrooms durably reserves a seat/name for a valid code, Identity provisions a disabled scoped subject, Classrooms activates membership, Identity enables access, then the host issues a new session after a fresh membership check. Each owner persists step and deduplication state locally. Retry interrupted steps by workflow ID. On timeout compensate inactive provisioning and release the reservation. A lost browser response never authorizes a second claimant by name. Check the existing session or use recovery.
- **Transfer.** During an open window create a short-lived challenge for an existing code member. Bind it to the requesting browser. A generic receipt also covers unknown names. The owner compares the displayed challenge in person and approves that specific request. Completion consumes approval once, rejects mismatched devices and expired or invalidated requests, rotates the Identity epoch and revokes old sessions before issuing the replacement. Fail closed during a partial transfer. Require a fresh challenge if the binding is lost. Issued accounts use a teacher reset instead. Neither flow discloses an existing credential.
- **Deletion.** Require recent adult authentication. Proposed self-delete precondition is explicit prior deletion of owned classes, pending approval. Classrooms locks admission, invalidates challenges, marks the target closing and starts durable cleanup. Immediately deny affected access, including replay. Revoke Identity sessions, fence Progress writes, erase scoped events, results, receipts, practice and assignments as applicable, erase the scoped Identity records and finally purge memberships and class data. On member removal preserve unrelated pupils and assignments. For class deletion cover every created account. Include other owner data as those modules acquire it. Adult self-deletion disables the subject, revokes all access, cleans dependent data then erases Identity records. No implicit transfer of ownership.
- **Failure model.** Store workflow cursor and outstanding acknowledgements with the initiating owner, resume from a named host worker, retry idempotent steps and alert on stalled work. Use local inbox uniqueness and minimal identifiers. Each affected owner serializes a closure fence with writes on the same scope key. Reject stale generations after closure and sweep earlier writes before acknowledging. A cross-module permission check alone cannot prevent a concurrent late commit. Recheck access before releasing receipts. Return 202 only after durable acceptance. Never report erasure completed until all owners confirm. Approve purge intervals for fences, logs and backups and reapply deletions after restore before reopening traffic.

## First migration gate per module

1. Keep internal scoped contexts, separate connection settings and schema-local `__EFMigrationsHistory` for identity, classrooms, lessons, progress and guide. Guide needs no Stage 1 migration. Use local constraints even for Identity framework tables. Keep provider settings out of the client.
2. Generate one owner-specific EF migration and reviewed script at a time after policy approval. Prefer additive changes and backfill, validate before tightening constraints. Apply as `orbital_<schema>_migrate` through a dedicated release step. Runtime `orbital_<schema>_app` receives required DML only. No startup DDL, shared owner password or migration access from HTTP.
3. Test nonempty expected EF mappings, including joins, split tables, sequences, indexes, history and generated SQL. Reject foreign schema operations and review raw SQL. Migrate a clean disposable database and an earlier synthetic revision. Repeat role, grant, forbidden read/write, concurrency, backup, restore and replay checks from the [local database procedure](../../../server/postgres/README.md).
4. Rehearse rollback with compatible binaries or a verified restore before destructive changes. Obtain owner decisions on operators, key custody, backup encryption, retention, deletion reconciliation, recovery objectives and restore drills. Existing synthetic privilege tests prove none of the future business mappings.
