# S0-11 · ORBITAL Education competition readiness

**29 December 2026 · BLOCKED for submission.** The simulator is ready for a supervised technical rehearsal. The route, entrants, supervisor, rights, disclosure and final submission files have not been cleared. No registration, provider activation or student trial was performed.

[Official requirements and deadlines](rules.md) · [Classroom demonstration and evaluation](education.md) · [AI disclosure, licenses and privacy](disclosure.md) · [Implementation roadmap](../../PLAN.md)

**First decision.** The March Kyiv date in [TZ](../TZ.md) matches European University (register by 15 February at 23:59). NENC's separate process closes 10 February with its final planned for 24–26 February. The school and owners should obtain written route confirmation now. See the [dated comparison](rules.md) for the earlier overseas exception and the partner verification requirement.

## Evidence checklist

Verified means the specific claim has inspected evidence. Prepared means a draft or protocol exists. Pending means work or review remains. Blocked means a prerequisite or permission is missing. Not applicable refers only to this build. Each row is scoped to the evidence named.

| Evidence | Status | What can be shown or what closes the gap |
|---|---|---|
| Project description | Prepared | ORBITAL is a bilingual browser simulator. Explore compares celestial bodies across dates and scales. Sandbox lets users change initial conditions, replay systems and compare simulated motion. Verify the final wording against the submitted build. |
| Problem and audience | Prepared | Orbit shape and seasons are hard to reason about from still images. [Activities](education.md) address grades 5–11 and teacher-led demonstrations. Teacher to validate relevance. |
| Category and route | Blocked | Software Development fits the working app. Get the chosen Ukrainian partner's written instructions on nomination, attachments, video, language, fees, timezone and changes after filing. |
| Membership and supervisor | Blocked | School and responsible adult privately verify each entrant, grade, age, enrollment, project history, contributions, supervisor, permissions and travel support under [entry rules](rules.md). |
| Originality | Pending | Show the same simulation serving dated exploration and controlled experiments. Provide dated early designs, alternatives and iterations. Verify any product comparison in TZ §17 before claiming a unique capability. |
| Architecture diagram | Prepared | Diagram below separates running components from test infrastructure. Export a legible English figure with version, data flows, units, trust boundaries and future work clearly marked. |
| Stack and implemented scope | Verified | [Client manifest](../../client/package.json), [routes](../../client/src/app/router/routes.ts), [server composition](../../server/src/Orbital.Api/Program.cs) and [packages](../../server/Directory.Packages.props). No pupil accounts, assigned lessons, grading, live Guide, voice or class synchronization. |
| Git history | Verified | Local base and revision below. Attach a reviewed, privacy-safe timeline and candidate checksum when the final build is chosen. |
| Demonstrations and Q&A | Prepared | [Timed script](education.md) and solver result below. Rehearse both entrants, capture build-labelled backup video and confirm stand, accessibility and equipment on site. |
| Automated tests and local frontend gates | Verified | Fresh client results below cover scientific, UI-state, architecture and negative fixtures. |
| Server gate evidence | Verified | Three freshly rerun local gate tests and review of existing eight-project analyzer, inspection and test reports below. No fresh deployment or database run claimed. |
| Candidate CI and hardware | Pending | Archive the approved revision's hosted checks, production build logs and sanitized diagnostics. Repeat on phone, weak laptop, board and classroom network. |
| Scientific regression checks and model limitations | Verified | [Earth regressions](../../client/tests/seasons.test.ts), [solver reference](../../client/tests/precision.test.ts) and worked example below. Independent subject sign-off remains separate. |
| Performance measurements | Verified | Economy bytes rechecked locally. Published S0-12 cold-cache series below is historical. Retest the actual entry build. |
| Human educational evidence | Blocked | Appoint teacher and obtain trial permissions. Run the [protocol](education.md), document difficulties, changes and retest. Actual lesson acceptance depends on an implemented lesson. |
| AI disclosure | Prepared | [Draft disclosure](disclosure.md) and [assistance register](../AI-USAGE.md). |
| Complete AI citations and independent review | Blocked | Owners appoint restricted evidence custodian, reconcile missing prompt/model records and get a permitted disclosure format. Second developer reviews changes. Teacher checks science and language. |
| IP, privacy and distribution | Blocked | Confirm rights, notices, publicity and data handling with owners, adult and school. Resolve third-party material under the world display terms. |
| National submission files | Pending | Assemble only the [chosen route's package](rules.md). No approved abstract, final technical report, deck, poster or defense recording evidenced here. |
| World materials if qualified | Pending | English documentation, source snapshot with notices, install and hardware requirements, demo video, handout, presentation and booth. Include all credits and a dated account of faults and fixes. |
| Runtime model scores and voice samples | Not applicable | No model or voice in this demonstration. [S0-09](../s0-09/README.md) remains blocked for live testing. |

## Revision and architecture

Clean start on `Yaroslav` at `f62451ef5c3e039b361ee4ebe58842f00f92f4ee`, matching the local tracking ref. Merge base with local `origin/development` was `669255810b3395b36396bfc211704c57e7b4567a`. No remote refresh or hosted CI verification. Reproduce with `git merge-base HEAD origin/development` and `git log --oneline 6692558..f62451e`. Eight commits cover persistence, synthetic evaluation, assets, documentation, client architecture, server analyzers and CI. The initial simulator entered at `5bbcdec`. See [contribution limits](disclosure.md).

```mermaid
flowchart TB
  subgraph Browser["Current browser demo"]
    UI["React 19 · Explore / Sandbox · Ukrainian and English"] -->|commands| S["Single Simulation model"]
    S -->|snapshots| UI
    S --> A["Astronomy · dates and axes"]
    S --> P["Gravity · seconds, Mm, km/s"]
    S -->|state| W["Persistent Three.js viewport"]
    T["KTX2 and image assets"] --> W
    P <-->|v1 snapshots| L["Local saves and JSON via UI"]
  end
  subgraph Server["Separate ASP.NET Core 10 foundation"]
    H["API · health endpoint"] --> M["Identity · Classrooms · Lessons · Progress · Guide"]
    M --> C["Private EF Core contexts"]
    C -.->|disposable verification| D["PostgreSQL · separate schemas and roles"]
  end
```

[App](../../client/src/app/App.tsx) composes pages, [simulation](../../client/src/entities/simulation/model/simulation.ts) owns state and the [viewport](../../client/src/widgets/viewport/lib/scene/world.ts) renders it. The client uses Vite, TypeScript 7 and React Router. Science has no DOM dependency. The separate modular monolith has no connected classroom workflow. The database arrow describes test setup. [Architecture](../ARCHITECTURE.md) distinguishes approved boundaries in ADRs 0001–0008 from proposed 0009–0011. No live model or pupil data path belongs in this figure.

## Evidence log

**Fresh on 29 December, Node 24.16.0, installed dependencies.** From `client/` ran `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (87/87), `npm run test:architecture` (no-DOM compilation and 4/4 checks) and `npm run build:bundle`. All passed, zero test skips. [Architecture tests](../../client/architecture/imports.test.mjs) include forbidden dependencies and cycles. [Negative probes](../../client/architecture/gates.test.mjs) check actual gate failures. [Economy budget](../../client/tests/assets.test.ts) measured 9,189,920 of 15,000,000 bytes.

From `server/`, `node --test quality/gates.test.mjs` passed 3/3 after allowing temporary fixture writes. Rechecked earlier local reports using `node quality/coverage.mjs` (SDK, Sonar, Meziantou and Roslynator across eight projects), `node quality/inspect.mjs .test-output/inspect.sarif` (0 errors, 0 warnings, 18 notes) and `./quality/check-postgres.ps1` (isolation and logical restore recorded as passed). Prior TRX files showed 8/8 architecture and 5/5 integration tests, zero skipped. [S0-12](../S0-12.md) documents the earlier Release build, suppressions, browser and actionlint runs. Retain fresh reports against the chosen revision before submission. [Database evidence](../../server/postgres/README.md) uses synthetic fixtures.

**Earlier local performance.** [S0-12 cold-cache results](../S0-12.md#cold-cache-benchmark) at 20 Mbit/s and 40 ms latency, three contexts per path, recorded median usable views of 2.225 s High KTX2, 1.903 s forced JPEG and 2.162 s automatic Low. All nine trials met 5 s under the [measurement method](../s0-07/README.md). This does not verify sustained 30/60 FPS, physical devices or a 200-pupil deployment.

**Scientific checks.** [Seasons](../../ASTRONOMY.md#earth-seasons-in-by-date-mode) compare the actual globe transform at 2026 USNO event times on both scales. June and December targets are +23.4° and −23.4°, both equinoxes 0°, absolute error below 0.1° in By date mode. The composed default is illustrative. The [figure-eight test](../../client/tests/precision.test.ts) gave a peak difference of about 1.69 mm against the 1 s RK4 reference over ten periods. This is a specific numerical comparison. Avoid extrapolating to long chaotic encounters or real ephemerides. See [precision limits](../../PRECISION.md) and [illustrative surfaces](../../MATERIALS.md).

**Reproduce the classroom orbit check.** From `client/` with PowerShell and installed packages, this read-only probe ran against the actual solver. It uses exact tick counts. At 1,200 simulated seconds, center separation was 80.000 Mm for the baseline and 77.310 Mm after reducing only Aeris's Z velocity by 10%. Manual timing and entry rounding may differ. This is a software observation, with no pupil involvement.

```powershell
@'
import { Sandbox, STEP, copyBody } from './src/shared/lib/physics/index.ts'
for (const ratio of [1, 0.9]) {
  const sim = new Sandbox()
  sim.load('orbit')
  const body = copyBody(sim.bodies.find(b => b.id === 'aeris'))
  body.velocity[2] *= ratio
  sim.edit(body)
  for (let i = 0; i < 300; i++) sim.advance(STEP)
  const [a, b] = sim.bodies
  console.log(ratio, sim.time, Math.hypot(...a.position.map((v, i) => v - b.position[i])))
}
'@ | node --import tsx --input-type=module
```

**Resolved on 2026-12-29.** The [direct offline check](../s0-09/evaluation.md) now passes all 50 cases with the four FSD paths corrected. The following failure and workaround describe the earlier review at `f62451e` only.

**Known verification defect.** From the root, `node docs/s0-09/validate.mjs` failed with ENOENT at the old astronomy path after the client move. The [validator](../s0-09/validate.mjs) has four stale paths. A read-only PowerShell rerun from the root with these path substitutions in memory passed all 50 cases, 100 distinct texts, 50 rubrics and six action kinds. The original command remains broken. No model or voice was evaluated.

```powershell
Set-Location docs/s0-09
$check = (Get-Content -Raw validate.mjs).Replace('src/data/astronomy.ts','src/shared/lib/astronomy/astronomy.ts').Replace('src/physics/scenarios.ts','src/shared/lib/physics/scenarios.ts').Replace('src/controls/framing.ts','src/widgets/viewport/lib/controls/framing.ts').Replace('src/state/model.ts','src/entities/simulation/model/simulation.ts')
$check | node --input-type=module
```
