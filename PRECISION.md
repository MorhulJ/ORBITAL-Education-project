# Three-body integration accuracy

Run `node --import tsx --test tests/precision.test.ts tests/chaos.test.ts tests/launch.test.ts` from the project directory. The tests print the measured distances and energy error. The figures below came from Node.js 24.16.0 on this workspace. The last digits may vary with floating-point arithmetic.

## Numerical method

The sandbox integrates every pair using Newtonian inverse-square gravity. Positions are in megametres, velocities in km/s and masses in Earth masses. The code uses 398600.4418 km³/s² per Earth mass. The previous 250 km softening length affected all distances. The new one-metre floor guards coincident centres in a preview. The smallest two permitted bodies already touch at 1,000 km, so the floor never changes forces between separated objects. Velocity suggestions and energy readings use the same gravity law.

The simulator advances in four-second ticks. Each tick uses one or more steps of the [fourth-order forward force-gradient method, equations 21–30](https://arxiv.org/pdf/2011.14984#page=4). A step of length *h* applies kicks weighted 1/6, 2/3 and 1/6, separated by two forward half-drifts. The middle kick adds a correction from the spatial derivative of acceleration along the **total** acceleration of the system. This accounts for the other bodies' forces during every pair interaction. A swept-sphere check follows each half-drift.

At the start of each tick the solver estimates orbital frequency and relative speed divided by separation. The larger rate sets the subdivision count, targeting at most 0.0025 radians of orbital motion or 0.25% of a separation per substep, with a cap of 128. The fixed-step method is symplectic for smooth motion. Changing subdivision counts and merging colliders can break that property. Contact is an inelastic merge, so kinetic energy can drop.

## Figure-eight initial conditions

[Richard Montgomery's account](https://people.ucsc.edu/~rmont/Nbdy/NbdyB.html) gives the equal-mass choreography and credits Carles Simó for the numerical initial conditions. ORBITAL keeps the rounded starting positions and refines the velocities and period. In units with unit mass and unit gravity, the initial XZ coordinates are as follows.

| Body | Position | Velocity |
| --- | --- | --- |
| Altair | (0.97000436, −0.24308753) | (*u*, *w*) |
| Vega | (−0.97000436, 0.24308753) | (*u*, *w*) |
| Deneb | (0, 0) | (−2*u*, −2*w*) |

The refined values are *u* = 0.4662036840695393, *w* = 0.4323657309174769 and *T* = 6.325914009782138. They come from a numerical shooting calculation. Starting from the published values, integrate for *T*/3, then compare each final position and velocity with the starting state of the preceding body in cyclic order. Solve for corrections to (*u*, *w*, *T*) by least squares with a finite-difference Jacobian. The calculation used a separate fourth-order Runge–Kutta (RK4) implementation with Richardson extrapolation, refining from 200 to 16,000 steps per third-period and twice those counts for the extrapolation. The last two refinements agreed on all displayed digits.

For a length scale *L* of 78,000 km and gravitational parameter *μ* of one 320-Earth-mass body, velocities scale by √(*μ* / *L*) and time by √(*L*³ / *μ*). One period is approximately 12,201.727203 simulated seconds. The simulator integrates continuously without snapping bodies back onto the reference path.

## Measurements

For each whole number of periods, the return distance is the largest Euclidean displacement of any of the three bodies from its own starting point. A cubic Hermite interpolant uses the positions and velocities on either side of the exact return time. This avoids mistaking the gap to the nearest four-second tick for integration error.

| Elapsed periods | Largest return distance |
| ---: | ---: |
| 1 | 0.076 mm |
| 10 | 1.31 mm |
| 100 | 2.83 cm |

Across 100 periods, the largest fractional energy error |*E* / *E*₀ − 1| measured at a tick was **1.61 × 10⁻¹³**, equivalent to **1.61 × 10⁻¹¹ percent**. The centre of mass stayed within 1.38 mm of the origin.

A separate test integrates the same initial state in kilometres with direct Newtonian forces and RK4. Over ten periods, the largest distance between an ORBITAL position and its one-second RK4 counterpart was 1.69 mm. Reducing the RK4 step to half a second changed its positions by at most 0.324 mm at matching ticks. This comparison checks the intervening trajectory as well as the returns.

The measured errors apply to this smooth periodic orbit. They give no general error bound for chaotic motion, grazing encounters, mergers or user-defined systems.

## Unequal-mass encounter

The chaotic preset starts with zero net momentum and a stationary center of mass. These are illustrative compact bodies. Every position and velocity below is in XYZ order.

| Star | Mass (M⊕) | Position (Mm) | Velocity (km/s) |
| --- | ---: | --- | --- |
| Astra | 400 | (−33, 17.6, −23.2) | (8, 28.6, −10.2) |
| Boreas | 300 | (35, −6.8, −7.4) | (8, −41.4, 19.8) |
| Cyra | 200 | (13.5, −25, 57.5) | (−28, 4.9, −9.3) |

To reproduce the sensitivity test, pause and reset the chaotic scenario. Change Astra’s X velocity to 8.0001 km/s and Cyra’s to −28.0002 km/s. The two small changes balance momentum. After ten simulated hours Cyra’s position differed from the original run by 25,927.48 km. The largest change caused by unaccelerated motion with either velocity difference would have been 7.2 km.

The independent three-dimensional RK4 calculation in `tests/reference/rk4.ts` uses a 0.25-second step for this comparison. Across all bodies at every four-second tick for ten hours, peak differences were 2.53 m for the original run and 2.89 m for the perturbed run. Comparing 0.5-second and 0.25-second RK4 runs gave peak differences of 0.51 m and 0.88 m respectively. These are finite-time numerical comparisons. They demonstrate sensitivity over this interval and do not establish an exact long-term trajectory or a formal Lyapunov exponent.

## Gas giant launch

Adding a default 95 M⊕ gas giant to **Stable planetary orbit** proposes a 320,000 km separation from the inner system’s center of mass and a relative circular velocity of about 22.76 km/s. In the original frame, the giant starts at 17.57 km/s and the inner pair each receive the same −5.20 km/s change. The mass-weighted mean velocity stays zero. The period estimate of 88,326 s uses the combined masses. The dashed forecast integrates the full three-body problem.

Sampled every 200 simulated seconds for 20.0045 revolutions, the giant stayed 319,949–320,005 km from the inner center of mass and 319,710–320,250 km from the star. The total center of mass moved by at most 0.248 mm, with a final fractional energy change of magnitude 5.96 × 10⁻¹⁴. Wider ranges are possible for other mass ratios, orbital phases and configurations.
