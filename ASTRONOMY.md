# ORBITAL astronomy reference

## What the simulation shows

Explore starts with a composed layout at 00:00 UTC on 1 January 2026. A Kepler solver advances the mean anomaly of each orbit from its initial phase. The default calendar measures travel from this layout. A given date always reproduces the same orbital state.

The optional date model uses the eight planets in [JPL’s approximate planetary positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 1, for 1800–2050. It evaluates six time-dependent elements at the selected instant, using UTC as an approximation to ephemeris time. Positions are heliocentric in the J2000 ecliptic frame. Earth represents the Earth–Moon barycenter, with an illustrative Moon added. The planet paths and fading trails show nearby points on each epoch’s ellipse. The model omits light travel time and short-period perturbations. For precision work use [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).

Moons, dwarf planets and Halley always use illustrative phases, including when the date model is on. Satellite inclinations use the ecliptic for Earth’s Moon and an approximation of the parent equator for the others. Their node and apsis orientations are illustrative. The Moon and nine other satellites rotate synchronously with their orbits. The model approximates this by holding a meridian toward the parent and omits physical libration. Triton and Halley orbit in the retrograde direction.

The illustrated scale enlarges bodies and compresses the gaps between orbits. This can produce visual overlaps. Halley’s display radius from the Sun includes an additional offset to clear the enlarged solar surface. Its twin tails respond to the physical heliocentric distance. Their width, length and curvature are artistic. The true scale applies a common length conversion to mean diameters and orbital distances. Catalogue values and orbital periods stay the same in both views. Sandbox computes mutual gravity independently.

## Earth seasons in By date mode

At J2000 the positive X axis points toward the March equinox. The [JPL ecliptic frame](https://ssd.jpl.nasa.gov/planets/approx_pos.html) maps (X, Y, Z) to (X, Z, −Y) in ORBITAL. Earth's geographic north therefore leans toward −Z at J2000. The previous −X lean put the greatest solar declination near the equinoxes.

The CPU function `earthNorthPole` in [orbits.ts](client/src/shared/lib/astronomy/orbits.ts) returns a unit vector. With catalogue tilt ε = 23.44° and T Julian centuries from 2000-01-01 12:00, use the linear term of [IAU 2006 luni-solar precession ψ_A](https://github.com/liberfa/erfa/blob/master/src/p06e.c) of 5038.481507 arcseconds × T. The pole in ORBITAL coordinates is (sin ε sin ψ_A, cos ε, −sin ε cos ψ_A). The renderer aligns the globe's local +Y with this pole before daily rotation. Turning By date off restores the composed pose.

Solar declination is the arcsine of the dot product of this pole and the unit vector **from Earth toward the Sun**. Normalization removes the effect of distance scaling. The [regression test](client/tests/seasons.test.ts) also measures the pole through the actual surface mesh transform to catch axis and rotation-order errors. It uses [USNO event times for 2026](https://aa.usno.navy.mil/api/seasons?year=2026) and [USNO signed declinations](https://aa.usno.navy.mil/faq/rs_solstices). The times below use UT rounded to a minute, treated as UTC.

| Event | UTC | Reference | Illustrated | True scale |
| --- | --- | ---: | ---: | ---: |
| March equinox | 2026-03-20 14:46 | 0° | +0.0034° | +0.0034° |
| June solstice | 2026-06-21 08:24 | +23.4° | +23.4366° | +23.4366° |
| September equinox | 2026-09-23 00:05 | 0° | +0.0006° | +0.0006° |
| December solstice | 2026-12-21 20:50 | −23.4° | −23.4365° | −23.4365° |

The acceptance tolerance is **0.1° absolute** at these instants. This covers the rounded 23.4° target, the 23.44° catalogue tilt and approximate orbital elements. A relative tolerance is undefined at zero. Sampling midnight instead of the event time can move an equinox reading by several tenths of a degree. A separate pole check uses **0.01°** against the [JPL NAIF planetary constants](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) BODY399 pole right ascension and declination at T = −2, −1, 0 and +0.5. The 1e−12 vector checks cover numerical normalization and transform agreement only.

The 1800–2050 model keeps a fixed tilt relative to the J2000 ecliptic and omits higher precession terms, nutation and polar motion. It inherits the barycenter and time approximations above. The event checks do not establish a maximum error across the interval. Daily spin retains its illustrative prime meridian, so the model cannot predict local solar transit or precise sunrise times.

### Other planetary axes checked for S0-01

A J2000 spot check in both scales compared each surface's transformed +Y with the spin direction from the same NAIF kernel. The comparison converted equatorial pole angles into the JPL ecliptic frame, reversed the spin direction for retrograde Venus and Uranus and included the dominant periodic terms for Mars and Neptune. Approximate angular differences were Mercury 7°, Venus 2°, Earth below 0.01°, Mars 52°, Jupiter 3°, Saturn 38°, Uranus 101° and Neptune 53°. These compare full directions, not just tilt magnitudes. The seven non-Earth orientations remain illustrative and should not be used to infer dated seasons.

## Scientific scope for lesson authors

Use this evidence boundary for S0-14. Independent subject-teacher review remains pending.

| Quantity | Supported use | Limit |
|---|---|---|
| Earth pole and signed solar declination | Compare signs, equinoxes and solstices at the four **By date** instants above in either scale. The [tests](client/tests/seasons.test.ts) cover pole samples and the rendered axis. | Keep the 0.1° event tolerance and 0.01° reference-pole tolerance distinct. Do not extrapolate to local sunrise or longitude. |
| Heliocentric positions and orbital periods | Explain orbital trends using model data in stated units. Use the approximate 1800–2050 model only within its interval. | No precision ephemerides. Default phase, small-body alignments, non-Earth pole directions and dated non-Earth seasons are illustrative. Never grade from apparent screen distances, colors or icon sizes. |
| Sandbox position, velocity, mass, energy and momentum | Compare isolated synthetic runs, circular speed and short-term conservation with stated numerical tolerances. Use measured values and SI diagnostics from the model, retaining original units for inputs. | [Numerical limits](PRECISION.md) include four-second ticks, up to 128 subdivisions, finite separation regularization, inelastic merges and chaotic sensitivity. Merge losses, illustrative radii and finite previews invalidate some comparisons. |

Before a quantity becomes a graded answer, specify its model, frame, units, initial state, time interval, independent reference and error tolerance. Require a regression fixture and subject-teacher review. A visual demonstration alone cannot establish an answer key.

## Catalogue sources

| Quantity | Reference and convention |
| --- | --- |
| Mass, diameter, gravity and rotation | [JPL planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html). Diameters use twice the volumetric mean radius. Rotation periods are sidereal. Negative values in the data denote retrograde rotation. |
| Orbits | [JPL approximate planetary positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 1, using rounded J2000 elements and a 1 AU orbit for Earth. Sidereal periods use the physical parameters table and 365.25 days per Julian year. |
| Moon | [NASA lunar fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html) and [JPL satellite elements](https://ssd.jpl.nasa.gov/sats/elem/sep.html). Distance is the semimajor axis relative to Earth. |
| Sun | [NASA solar fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html) and [Sun facts](https://science.nasa.gov/sun/facts/). Rotation varies with latitude. The catalogue uses the adopted rate at 16°. Temperature refers to the visible photosphere. |
| Mean temperatures and axial tilts | [NASA planetary fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) and [temperature conventions](https://science.nasa.gov/resource/solar-system-temperatures/). Giant planet temperatures refer to the atmospheric level at approximately 1 bar. |
| Known moons | [JPL satellite discovery catalogue](https://ssd.jpl.nasa.gov/sats/discovery.html). Counts can change as new satellites are confirmed. ORBITAL renders a selection of ten. |
| Satellite sizes, masses and orbits | Rounded representative values based on [JPL satellite physical parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) and [mean elements](https://ssd.jpl.nasa.gov/sats/elem/sep.html). Satellite orbital distances refer to the parent planet. |
| Dwarf planets | NASA introductions to [Pluto](https://science.nasa.gov/dwarf-planets/pluto/facts/), [Ceres](https://science.nasa.gov/dwarf-planets/ceres/facts/) and [Eris](https://science.nasa.gov/dwarf-planets/eris/). Eris uses the long rotation period from [Kiss et al.](https://arxiv.org/abs/2211.07987). |
| Comet | [1P/Halley](https://science.nasa.gov/solar-system/comets/1p-halley/) uses one representative orbit, a simplified single rotation period and an equivalent spherical diameter. The nucleus has a complex spin and its temperature changes substantially along the orbit. |

Temperatures of small bodies give broad context only. Surface gravity assumes a sphere. Uncertain axis orientations, particularly those of Eris and Halley, use a vertical model axis.

The moon descriptions draw on NASA’s guides to [Mars’ moons](https://science.nasa.gov/mars/moons/), [Galileo’s discoveries](https://science.nasa.gov/mission/galileo/galileo-science/), [Titan](https://science.nasa.gov/saturn/moons/titan/facts/), [Enceladus](https://science.nasa.gov/saturn/moons/enceladus/) and [Triton](https://science.nasa.gov/neptune/moons/triton/).

The body descriptions draw on NASA Science’s guides to [Mercury](https://science.nasa.gov/mercury/facts/), [Venus](https://science.nasa.gov/venus/venus-facts/), [Earth](https://science.nasa.gov/earth/facts/), [the Moon](https://science.nasa.gov/moon/facts/), [Mars](https://science.nasa.gov/mars/facts/), [Jupiter](https://science.nasa.gov/jupiter/jupiter-facts/), [Saturn](https://science.nasa.gov/saturn/facts/), [Uranus](https://science.nasa.gov/uranus/facts/) and [Neptune](https://science.nasa.gov/neptune/neptune-facts/).

## Sky credit

The 8K **Stars + Milky Way** panorama in `client/public/sky.jpg` comes from [Solar System Scope](https://www.solarsystemscope.com/textures/) by INOVE, under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). ORBITAL adjusts its orientation, color and exposure at render time and adds procedural stars and distant galaxies. The sky is illustrative.

## Artwork for the added worlds

The nine new satellites, three dwarf planets and comet use original procedural artwork. Their 1280 × 640 surface maps and navigation icons are reproducible with `node tools/generate-minor.mjs` from `client/` on Node 24. The generator combines spherical noise with surface-specific color palettes, synthetic craters, volcanic deposits or fissures. Their features are illustrative and do not correspond to measured geography. The asteroid belt and Kuiper Belt use instanced irregular rocks in rotating bands in the illustrated view. Their population, dimensions and individual positions are artistic.
