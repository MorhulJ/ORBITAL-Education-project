# ORBITAL astronomy reference

## What the simulation shows

Explore starts with a composed layout at 00:00 UTC on 1 January 2026. A Kepler solver advances the mean anomaly of each orbit from its initial phase. The default calendar measures travel from this layout. A given date always reproduces the same orbital state.

The optional date model uses the eight planets in [JPL’s approximate planetary positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 1, for 1800–2050. It evaluates six time-dependent elements at the selected instant, using UTC as an approximation to ephemeris time. Positions are heliocentric in the J2000 ecliptic frame. Earth represents the Earth–Moon barycenter, with an illustrative Moon added. The planet paths and fading trails show nearby points on each epoch’s ellipse. The model omits light travel time and short-period perturbations. For precision work use [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).

Moons, dwarf planets and Halley always use illustrative phases, including when the date model is on. Satellite inclinations use the ecliptic for Earth’s Moon and an approximation of the parent equator for the others. Their node and apsis orientations are illustrative. The Moon and nine other satellites rotate synchronously with their orbits. The model approximates this by holding a meridian toward the parent and omits physical libration. Triton and Halley orbit in the retrograde direction.

The illustrated scale enlarges bodies and compresses the gaps between orbits. This can produce visual overlaps. Halley’s display radius from the Sun includes an additional offset to clear the enlarged solar surface. Its twin tails respond to the physical heliocentric distance. Their width, length and curvature are artistic. The true scale applies a common length conversion to mean diameters and orbital distances. Catalogue values and orbital periods stay the same in both views. Sandbox computes mutual gravity independently.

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

The nine new satellites, three dwarf planets and comet use original procedural artwork. Their 1280 × 640 surface maps and navigation icons are reproducible with `node src/data/generate-minor.mjs` from `client/` on Node 24. The generator combines spherical noise with surface-specific color palettes, synthetic craters, volcanic deposits or fissures. Their features are illustrative and do not correspond to measured geography. The asteroid belt and Kuiper Belt use instanced irregular rocks in rotating bands in the illustrated view. Their population, dimensions and individual positions are artistic.
