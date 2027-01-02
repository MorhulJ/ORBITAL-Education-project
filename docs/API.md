# ORBITAL API

## Implemented surface

Run the [server](../README.md#server) separately. No database is contacted by the endpoints. The simulator still works independently.

| Method and path | Result |
|---|---|
| GET /api/health | HTTP 200, JSON `{"status":"ok"}`. Process liveness only. |
| GET /openapi/v1.json | Generated OpenAPI document in Development only. |

Unknown routes use ProblemDetails when the caller accepts JSON. The public v1 document name does not add a URL segment to /api. No auth, business records, migrations, provider calls or grading endpoints exist yet.

## Stage 1.0 review copy

[Backend preparation and handoff](stage1/backend/README.md) includes a [draft OpenAPI document](stage1/backend/openapi.json), [security matrix](stage1/backend/http.md) and [synthetic examples](stage1/backend/fixtures.json). These require human agreement before implementation. They do not change the implemented surface or the conventions below.

## Target conventions

[TZ §11.5](TZ.md) owns the business route inventory. Use /api, plural collections, opaque IDs, GET for reads, POST for creation and actions, PUT for replacements, PATCH for named changes, DELETE for removal. Success uses 200, 201 plus Location or 204. Additive changes stay compatible. Review breaking changes and define a versioned migration window including offline clients first. Keep lesson schema, immutable publication revision and simulation snapshot version separate.

- Keep request, teacher, student and internal grading DTOs separate. Use UTC ISO dates, finite quantities with units, stable enum codes and bounded lists. Validate shape, references, size and permissions on the server. Paginate histories and results with bounded cursors and stable timestamp/ID order.
- A typed client transport owns credentials, antiforgery tokens, runtime decoding, cancellation and retry decisions. Prefer ProblemDetails with stable machine codes, field errors and a trace ID. Plan for invalid input (400), expired session (401), forbidden (403), hidden resource (404), replay conflict (409), stale draft If-Match (412) and quota (429). Never disclose keys, traces, private answers or student records in errors.
- Identity uses HTTPS host-only Secure, HttpOnly cookies, reviewed SameSite policy, session expiry and revocation. Validate antiforgery tokens on every cookie-backed mutation including login, join and JSON requests. Apply failure limits suitable for school networks. A reused display name is never proof of identity. Check subject, ownership and active class membership for every record, import, export, share and conversation. Deny by default. Render text safely and handle spreadsheet formulas in exports.

## Offline submissions · design for review before implementation

1. Establish identity and class online. Cache only approved content and a complete versioned manifest. Partition durable queued actions by subject, assignment, attempt and version. No keys, tokens or private teacher responses in shared caches.
2. Send a client-generated attempt ID, then ordered answers, hint events and reports with stable operation IDs, then submit with the expected sequence. Reauthenticate on expiry. Never replay under a different account.
3. Authorize first. In a transaction enforce scoped operation uniqueness and compare normalized payloads. Identical retries return the stored receipt even after a lost response. Changed data with the same key conflicts. A different ID cannot answer a question twice. Enforce attempt limits under concurrency. Remove only acknowledged entries.
4. Pin published version, points and tolerances. Recompute expected values and grades on the server. Accept no client score or completion assertion as authority. 3D feedback offline is provisional. Formula agreement cannot establish an interaction history. Decide manual review versus stronger verification before issuing credit for unverifiable tasks.

**Open decisions** include cross-class pupil identity, device transfer, offline late flags and single-attempt reservations, report revisions and teacher marks, deletion of adult-owned classes, queue expiry and history visibility. Resolve before migrations or collecting personal data.

## Guide proposals

```ts
type GuideAction =
  | { kind: 'FocusBody', body: BodyId, shot: Shot }
  | { kind: 'SetSimulationDate', utc: string }
  | { kind: 'SetSimulationSpeed', rate: number }
  | { kind: 'SwitchMode', mode: 'explore' | 'sandbox' }
  | { kind: 'OpenScenario', scenario: ScenarioId }
  | { kind: 'ShowHint' }
```

Reject unknown fields or more than three actions. Resolve IDs, shots, dates and rate presets against current mode and version. Check the complete sequence on the server for online proposals and revalidate live state on the client before each step, including offline commands. Refuse stale, destructive or goal-solving transitions. During assessed work default to the next permitted authored hint only. Never let a model supply the hint content, grant credit, publish drafts or bypass controls. Apply TZ §7 limits, disclosure, reporting, offline fallback and the bilingual evaluation before enabling any provider.
