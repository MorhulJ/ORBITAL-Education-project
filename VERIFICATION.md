# ORBITAL 2.0 verification

These historical checks predate the client move. Run npm commands from `client/` today. See [current verification](PROGRESS.md) for foundation checks.

## Cursor zoom and right-drag panning

- The production build passed and all 50 tests passed. The projection tests cover wheel reversals, panning at a nonzero grid height and recentering at four viewport sizes.
- In a fresh browser session five wheel steps kept an off-center planet under the cursor without changing the numerical fields. Checked right-click, Fit, left-drag placement and velocity adjustment. No new errors or warnings appeared.
- The browser driver only supports left-button dragging. A separate component check sent right-button press, ten moves and release to the placement handlers. The grid followed a displacement of −120, +80 CSS pixels without editing the draft. A subsequent left click still placed the body.

## Mouse-wheel zoom fix

- At 980 × 947, the finite grid ended abruptly across the scene. Compare the [original placement view](comparison/zoom-before.jpg) with the [corrected view](comparison/zoom-after.jpg) at the same magnification.
- Scrolled both ways with a rocky planet and a gas giant. Verified the [close-up framing](comparison/zoom-close.jpg), grid coverage, toolbar wheel response, Fit and creation. Position and velocity values stayed identical from one zoom limit to the other. Also checked the 390 × 844 layout. No new browser errors or warnings appeared on the final fresh-load test.
- The production build and all 49 tests passed. New tests project the draft onto four viewport sizes at intermediate animation frames, check wheel sensitivity and reversal, and verify that dragging leaves the camera anchor fixed.

## Three-body and placement update

- All 46 tests passed with `npm test`. TypeScript and the production Vite build passed with `npm run build`. The [numerical report](PRECISION.md) gives solver settings, reference runs, measured errors and limitations.
- The [periodic triple](comparison/figure-eight.jpg) and [chaotic triple](comparison/chaotic.jpg) both loaded in the browser, ran, paused and reset. Editing Astra’s X velocity from 8 to 8.0001 km/s survived a save and reopen. The inspector displayed the change.
- In the [gas giant editor](comparison/gas-orbit.jpg), Fit, ±, wheel and slider zoom left all six physical coordinates unchanged. Tested position dragging, automatic velocity updates, velocity dragging, the manual override, too-close rejection, cancellation, reopening after playback, creation and playback. Inspected the editor at 1280 × 720, 731 × 947 and 390 × 844. No physical touchscreen was available to test pinch gestures.
- A test exposed stale positions after canceling an assisted launch and playing forward. Closing the preview now clears the copied bodies. A transient empty module during live development also surfaced. The development server now waits for file writes to finish. After a fresh load the final browser checks produced no new warnings or errors.

The remaining sections record the earlier 2.0 upgrade before this physics update.

## Visual checks

Open the [comparison gallery](comparison/index.html) directly or visit [the local gallery](http://127.0.0.1:5174/comparison/index.html) while the dev server runs. All 16 browser captures measure 837 × 947 pixels. The views cover the overview, Earth in daylight and darkness, Saturn, Jupiter, the Sun, the stable orbit experiment and the expanded Earth inspector. The comparison uses the illustrated starting arrangement on 1 January 2026, High graphics, paused time and the same viewport. The night shot uses a manual orbit in v1 and the new preset in v2. Solar activity and the star effects use a separate animation clock.

At this width, the original inspector covered most of Earth. The upgraded view measures the sheet and moves the globe into the unobstructed space above it. Also checked the expanded inspector at 390 × 844, desktop side panels at 1280 × 760, and the normal app window. See the [inspector comparison](comparison/inspector-comparison.jpg), [exported Saturn PNG](comparison/saturn-photo.png) and [live three-body measurements](comparison/after/measurements.jpg).

## Performance

| Scene at 10,000×, High, 837 × 947 | Original | Upgrade |
| --- | ---: | ---: |
| Overview | 144 FPS | 144 FPS |
| Earth focused | 144 FPS | 144 FPS |

These are settled readings of the in-app animation frame counter in the same local browser. The upgrade also showed 139 FPS during setup. Short readings near the display ceiling cannot establish a speed increase or measure frame-time outliers. They exclude cold loading, transitions and Ultra. No separate GPU timing, device lab, memory profiler or long-duration stress test was used.

## Original 2.0 checks

- `npm test` passed all 35 tests. Coverage includes Keplerian and date-based positions, orbital hierarchies, synchronization, physics scenarios, energy and momentum, close encounters, predictive replay, scenario validation, simulation clocks, responsive framing, camera clearance and adaptive resolution.
- `npm run build` passed TypeScript and Vite. Opened the optimized output via the local preview server. The fresh production tab logged no warnings or errors during tests of Explore, true scale, Photo Mode, Sandbox, duplication, deletion and returning to Explore.
- Selected all 23 catalogue entries, including every moon and the comet. Checked the eight major planet labels at the starting arrangement, direct scene selection, tracking, desktop and phone framing, speed changes, pause, reset, orbit toggling, free flight, camera drag, zoom, speed multiplier and tour advance. Verified a manual tour step followed by automatic progression.
- Switched between Low, Medium, High and Ultra. Checked the illustrated and true-scale Earth–Moon views. Applied current time, relative date changes and a custom date with approximate planetary positioning.
- Exported and visually inspected the actual full-frame PNG at 32° field of view and −0.5 EV. Checked the hide and restore controls. An earlier blank export was corrected with an explicit WebGL render target. A solar shader compilation fault was also corrected before final verification.
- Launched all five physics presets. Observed two colliders become one body. Tested position and velocity dragging, numeric values, circular velocity, creation, renaming, duplication and removal. Saved and restored a three-body system locally and imported the downloaded JSON. Inspected chart switching, energy data, trajectory rendering and vector toggles.
- Tested opening the gallery, jumping to a scene and using the arrow keys to switch versions.

## Scope

No physical touchscreen, alternate browser engine or low-end GPU was available for validation. Fullscreen, every tour stop, extreme close-ups of every satellite and every possible collision trajectory were not exhaustively exercised. See [orbital assumptions](ASTRONOMY.md), [rendering limits](MATERIALS.md) and [physics notes](SANDBOX.md).
