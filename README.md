# ORBITAL 2.0

A 3D solar system explorer and Newtonian gravity sandbox built with React, TypeScript, Vite, Three.js and GLSL. Compare eight views in the [before and after gallery](comparison/index.html) or see the [Saturn photo exported from the app](comparison/saturn-photo.png).

## Run the simulator

Open the repository folder in VS Code. Use Node.js 24 and a browser with WebGL 2. From the repository root run

```sh
cd client
npm ci
npm run dev
```

Open [ORBITAL locally](http://127.0.0.1:5174/ORBITAL-Education-project/) or the URL Vite prints. On Windows use `npm.cmd` if PowerShell blocks npm scripts. Keep the same origin to access existing browser saves. The client needs no API, database or keys.

For the [quality gates and results](docs/S0-12.md), follow [the verification commands](AGENTS.md#verify-before-completion). Run `npm run format:check`, `npm run lint` and `npm run typecheck` in `client/` before review. Run `npm test` for the simulation suite and `npm run test:architecture` for import boundaries and the science type check. `npm run build` type-checks and builds. `npm run preview` serves the result. `npm run format` rewrites the configured sources and tests. CI deploys only `client/dist/` under `/ORBITAL-Education-project/` on GitHub Pages.

## Server

The .NET 10 Minimal API supports [local synthetic Identity](docs/STAGE-1.1.md). Classrooms are not connected. For a database-independent liveness check, use the HTTP host below. In a second terminal from the repository root run

```sh
cd server
dotnet restore Orbital.sln
dotnet build Orbital.sln -c Release --no-restore
dotnet test Orbital.sln -c Release --no-build
dotnet run --project src/Orbital.Api -c Release --no-build --urls http://127.0.0.1:5088
```

Check [process liveness](http://127.0.0.1:5088/api/health). Open `server/Orbital.sln` in a .NET IDE if desired. The server directory selects the SDK through global.json.

For the [PostgreSQL readiness check required in CI](server/postgres/README.md), start local Docker and run `dotnet test Orbital.sln -c Release -e ORBITAL_TEST_POSTGRES=1` from `server/`. It creates and removes an isolated database environment, including a restore rehearsal. No database credentials are required.

## Project guide

- [Requirements](docs/TZ.md), [plan](PLAN.md), [progress](PROGRESS.md)
- [Architecture](docs/ARCHITECTURE.md), [accepted decisions](docs/adr/), [API](docs/API.md)
- [Development rules](AGENTS.md), [review workflows](docs/PROMPTS.md), [AI assistance](docs/AI-USAGE.md)
- [Historical verification](VERIFICATION.md), [MIT license for the project code](LICENSE). Third-party content retains its independent licenses.

## Explore

Drag to orbit, scroll or pinch to zoom, and right-drag to pan. Click a body, label or list entry to fly to it and follow its orbit. **Overview** or **Home** returns to the system. The object browser has 23 entries. Expand a planet’s chevron to inspect its satellites, or search for any object. On small screens, open **Bodies** and use the up arrow in the inspector to read more. The globe moves into the space above the sheet.

Try **Earth → Night side**, **Earth + Moon**, **Jupiter → Moons** and **Saturn → Rings**. **Start tour** follows a 14-shot sequence with previous and next controls. Dragging the camera or choosing a body ends the tour.

Use **Space** to pause, **[** and **]** to change speed, **R** to reset the active simulation, **O** for orbital paths, **L** for labels, **/** to search, **F** for fullscreen, and **?** for the controls guide. The time menu offers real time through 30 days per second in Explore. Very high speeds can make rapid rotation appear to reverse between frames.

The clock begins on 1 January 2026 UTC. Initial bearings were chosen to make all eight planets visible. Click the clock or press **T** to set a UTC date, jump by days or years or select the current time. Select **By date** for approximate JPL positions of the eight planets from 1800 through 2050. Satellite phases, the comet and dwarf planets remain illustrative. The calendar returns to illustrative positions outside that range.

**Illustrated** enlarges bodies and compresses gaps. As a globe fills the view, the renderer reduces unrelated objects so distant planets do not obscure the subject. The asteroid and Kuiper belts appear at illustrated scale. **True scale** applies a common conversion to radii and distances. Use the list to find very small objects. See [astronomy data and assumptions](ASTRONOMY.md).

## Flight and photography

Press **G** to fly. Drag to look around, use **WASD** to move, **Q/E** to descend or climb and **Shift** to boost. The speed multiplier, wheel and forward/backward buttons help with fine approaches. Speed drops close to a surface. Press **G** again to return to the previous subject.

Press **P** to enter Photo Mode. Adjust field of view and exposure, toggle automatic orbit or pause time. **H** hides and restores the controls. When hidden, a click also restores them. **Save PNG** or a second **P** downloads the rendered image without the interface. Exit with the close button or **Esc**. Image dimensions depend on the viewport, display density and graphics preset.

In Settings, Low through Ultra change drawing resolution, close-up map budgets, star density and belt detail. Adaptive resolution responds to sustained frame-rate changes. Photo Mode uses the selected preset’s full pixel budget. [Rendering notes](MATERIALS.md) describe map resolution and the physical and artistic approximations.

## Sandbox

Start one of six scenarios or create, duplicate and edit up to 16 bodies. Try **Figure-eight triple** for three equal masses on a periodic orbit or **Chaotic three-body** for an inclined encounter between three unequal stars. See [numerical tests and accuracy limits](PRECISION.md).

For a wide planetary orbit, choose **Stable planetary orbit → Add body → Gas giant**. The editor suggests an outer orbit and balances the initial velocities. Use the wheel, pinch, slider or ± to zoom while placing a body. **Fit all bodies** brings the draft and the original system into view.

Drag in **Position** or **Velocity** to update the XZ coordinates. Use the numerical editor for all three axes. Solid trails show history. Dashed forecasts simulate a copy of the current system, including any proposed edit.

**Measurements** displays live energy charts, momentum, mass center and integration data, plus controls for vector overlays. **Saved systems** can store snapshots in this browser and exchange JSON files. A new scenario replaces the current simulation. Reset restores the last loaded starting state. Save before switching scenarios to keep changes. See the [sandbox experiment, controls and solver notes](SANDBOX.md).

## Code map

| Path | Responsibility |
| --- | --- |
| `client/src/shared/lib/astronomy/` | Physical properties and Keplerian position solver |
| `client/src/entities/simulation/model/simulation.ts` | Simulation rates, clocks, mode and settings |
| `client/src/widgets/viewport/lib/scene/world.ts` | Frame loop, visibility, projected labels, hit testing and resource lifetime |
| `client/src/widgets/viewport/lib/scene/solar.ts`, `client/src/widgets/viewport/lib/scene/surfaces/` and `client/src/widgets/viewport/lib/scene/sky.ts` | Instanced belt, orbit geometry, local texture fallbacks, stellar and planetary shading |
| `client/src/widgets/viewport/lib/controls/` | Damped orbit controls, responsive framing, tracking, transfers and swept-sphere flight |
| `client/src/widgets/viewport/lib/scene/photo.ts`, `client/src/widgets/viewport/lib/scene/resolution.ts` | Exposure pass, PNG capture and adaptive pixel budget |
| `client/src/shared/lib/physics/` | Newtonian acceleration, fixed steps, contact handling, history and forecasts |
| `client/src/widgets/viewport/lib/scene/lab.ts` | Sandbox meshes, collision flashes and trajectory rendering |
| `client/src/app/`, `client/src/pages/`, `client/src/widgets/` and `client/src/shared/ui/` | Responsive React controls, catalogue, editor and information panels |

## Imagery

Planetary textures and the Milky Way panorama come from [Solar System Scope](https://www.solarsystemscope.com/textures/) by INOVE, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mars and Moon relief use NASA MOLA and LOLA data. Additional small bodies use procedural illustrations. See [artwork credits and modifications](client/public/textures/credits.txt). Keep this attribution with redistributed assets.
