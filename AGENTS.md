# ORBITAL development instructions

## Before every task

1. Read this file, relevant [TZ](docs/TZ.md) sections, [PLAN](PLAN.md), [PROGRESS](PROGRESS.md), relevant [architecture](docs/ARCHITECTURE.md) sections, [accepted ADRs](docs/adr/) and applicable specialist notes (ASTRONOMY, SANDBOX, PRECISION, MATERIALS, VERIFICATION).
2. Inspect the implementation and tests. Check `git status -sb`, `git branch -vv`, `git log -1 --oneline`, the intended base and available remote information. Identify unrelated changes. Record the base SHA and preserve affected uncommitted work as a rollback point. A progress entry is a lead. Source, history and fresh tests are the evidence.
3. Identify task ID, scope, acceptance checks and owner. Explain conflicts with approved decisions before proceeding. Ask for human approval for requirement changes, architectural changes, significant dependencies, rewrites or public contract changes. Routine scoped refactoring within these decisions is allowed.

## Boundaries and safety

- Keep the API as composition root. Work in the owning module's vertical slice. Keep implementations internal. No cycles, shared domain model, service locator, cross-module SQL, DbContext or entity access. Only Progress → Classrooms/Lessons contracts and Guide → Classrooms/Progress contracts are allowed. Follow ADRs 0001–0004 before adding references.
- Keep the physical state independent of React, DOM, Three.js and display scaling. UI consumes typed commands and readings. Never put grading in rendering or duplicate authoritative state. Reuse one scene. Follow ADRs 0005–0006, existing units and snapshot v1. Add localized text and typed transport as those boundaries land.
- Use strict TS, existing Prettier conventions, nullable C#, meaningful names and small focused changes. No unrelated edits or speculative abstractions. Keep [API](docs/API.md) and ADRs 0007–0008 authoritative for trust boundaries.
- Keep keys, raw chat, student data and provider payloads out of source, frontend bundles, logs and screenshots. Validate input, authorization, ownership and mutations on the server. Never trust client scores or model output. No real providers without explicit privacy and eligibility review.

## Client boundaries and quality policy

Read [0009](docs/adr/0009-feature-sliced-client.md), [0010](docs/adr/0010-typescript-native-api.md) and [0011](docs/adr/0011-quality-gates.md). These records document authorized S0-12 work pending human ADR review.

- Start with the owning page. App composes providers, router and persistent shell. Pages may import widgets, widgets may import entities, and all may import shared libraries. No same-layer sibling slices. Use relative imports inside the slice and `@/` public entry points across layers. Keep the same alias in Vite and tsconfig. No speculative layers.
- State lives in entities/simulation. Keep its React selector adapter separate. Do not import a page or app runtime from a widget. Keep renderer and camera dependencies limited to Three.js, their own library, the model, science and asset URL helper. The two shared science libraries each import only themselves. Update resolver fixtures before accepting a new entry point.
- Do not restore the old compiler API or silence new findings. Fix causes first. Explain any rule-specific exception, scope and removal condition in the [quality report](docs/S0-12.md) and source. Keep test expectations intact. Never format vendored assets. Treat diagnostic reports and browser traces as local or CI artifacts.

## Verify before completion

Use TDD for new business behavior and reproducible defects. RED — demonstrate a requirement-based failure for the expected reason. GREEN — minimally satisfy it. REFACTOR — preserve the result. VERIFY — run focused checks, relevant suites and production builds. For moves, documentation and infrastructure, validate paths, configuration, builds and regressions. Never delete or weaken tests to obtain green results. Preserve the original 50 tests. Explain and obtain approval before changing any of them. Add new tests in separately discovered files.

From `client/` with Node 24

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:architecture
npm run build:bundle
```

Use `npm run build` for a standalone typechecked build. Run `npm run dev` separately when needed. Use `npm run preview` for the build. `npm run format` rewrites files including tests. Use targeted formatting when the full script would touch unrelated work. PowerShell can use `npm.cmd`.

From `server/` in PowerShell 7 with the .NET 10 SDK, Node 24, Docker Compose and the local JetBrains tool runtime. Run in order and stop on any nonzero command. The verified Windows environment also has .NET 11 for the inspection host.

```powershell
dotnet tool restore
dotnet restore Orbital.sln
dotnet build Orbital.sln -c Release --no-restore --no-incremental -p:OrbitalReports=true
node quality/coverage.mjs
node --test quality/gates.test.mjs
$env:ORBITAL_TEST_POSTGRES = '1'
dotnet test Orbital.sln -c Release --no-build --logger "trx;LogFileName=quality.trx"
./quality/check-postgres.ps1
dotnet jb inspectcode Orbital.sln --no-build --properties:Configuration=Release --format=Sarif --output=.test-output/inspect.sarif --severity=SUGGESTION --verbosity=WARN '--exclude=**/bin/**;**/obj/**;**/*.g.cs;**/*.generated.cs;**/Generated/**'
node quality/inspect.mjs .test-output/inspect.sarif
```

A smoke run without the database flag skips a test. It cannot satisfy the database gate. Run `actionlint` 1.7.12 at the root. Keep generated files under ignored output paths. Use the [report](docs/S0-12.md) for browser checks and diagnostic policy.

Follow [PROMPTS](docs/PROMPTS.md) for browser and independent review checks. A review-only task leaves the worktree untouched. Report failures, limitations and skipped checks. Never claim untested behavior.

## Collaboration and handoff

- Keep main stable. Use a focused branch or the team's dedicated developer branches. Integrate through human-reviewed PRs with the other developer. Preserve development and all other branches. Never push directly to main. No push, merge, remote PR, remote settings change or deployment without explicit permission.
- Never reset, overwrite others' work or perform destructive Git operations automatically. Stage only reviewed task files when authorized. No broken checkpoint commits. Prefer focused `type(area): summary` messages.
- Update PROGRESS after meaningful changes and before preparing commits. Preserve other contributors' entries. Use PLAN as the only roadmap. Record significant decisions as ADRs. Only humans accept them.
- Record meaningful assistance in [AI-USAGE](docs/AI-USAGE.md), including source prompt references, actual tools, checks and outstanding human review. Preserve exact records separately for disclosure. Never invent missing evidence or publish raw conversations without approval.
