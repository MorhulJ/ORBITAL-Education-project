# ORBITAL · Gravity sandbox

## Add a gas giant

1. Start **Stable planetary orbit**. Select **Add body** and set **Body type** to **Gas giant**. The editor pauses time and fits the larger orbit in view.
2. Keep the suggested **Outer orbit** or drag the planet to change its distance. The editor recalculates its velocity, estimated period and the dashed paths. Use the mouse wheel, pinch, ± or the zoom slider to change the view. **Fit all bodies** restores the framing. The grid indicator gives the distance per square.
3. Choose **Create body**. If playback was paused before opening the editor, press **Space**. The default giant takes about 24.5 simulated hours for one revolution. At 4,800×, this takes about 18 seconds of playback.

**Outer orbit** uses the mass and motion of the existing system’s center of mass to estimate a tangential launch. It splits the relative speed between the new object and a shared recoil for all the inner bodies. This preserves the velocity of the center of mass and the inner bodies’ relative velocities. Only **Create body** applies the recoil. **Manual**, dragging a velocity or editing its components switches off the adjustment. You can also use **Outer orbit** for other new bodies.

The suggested distance depends on the current extent of the inner system. It works best for a compact system. A wide binary, a passing comet or another heavy companion can still destabilize an orbit. Every path uses the same pairwise gravity solver after launch.

## Compare the two three-body scenarios

**Figure-eight triple** starts three equal masses on a periodic orbit. **Chaotic three-body** gives Astra, Boreas and Cyra different masses and velocities in three dimensions. They pass close to each other repeatedly and may eventually collide. Reset reproduces the starting conditions. See [accuracy and sensitivity measurements](PRECISION.md) for a repeatable comparison.

## Try turning an orbit into an escape

1. Open **Sandbox** and choose **Stable planetary orbit**. Press **Space** to pause, then **R** to return to time zero.
2. Choose **Add body**. Keep the default mass of 0.5 M⊕ and radius of 4 Mm. In **Position**, drag the planet into empty space about halfway between Solis and the edge of Aeris’s orbit. For a reproducible example, open **Numerical coordinates** and enter `(-55, 0, 0)` for X, Y and Z.
3. Choose Solis under **Orbit around** and click **Circular**. The blue arrow represents the proposed velocity. The dashed forecast uses a temporary copy of the entire system. Choose **Create body** and resume playback.
4. Pause again and select the new planet. Choose **Edit body** and **Escape**. Aim a little beyond the resulting arrowhead with **Velocity** to exceed the two-body escape speed. Watch the prediction change before you commit the edit.

Both suggestions use the Newtonian relative speed for the chosen pair. They include the primary’s current velocity. Other bodies can perturb a circular path or recapture an escaping body.

## Controls

| Action | Control |
| --- | --- |
| Rotate, pan, zoom | Drag, right-drag, scroll or pinch |
| Follow a body | Select it in the scene or sidebar |
| Return to overview | **Home** |
| Pause or resume | **Space** |
| Change speed from 1× to 4,800× | **[** and **]**, slider or speed menu |
| Toggle predictions or labels | **O** or **L** |
| Remove a body | Select it and choose **Delete body** |
| Change an existing body | Select it and choose **Edit body** |
| Copy a body | Select it and choose **Duplicate**. The initial copy is offset to avoid immediate contact with its source. |
| Restart the selected preset | **R** |

**Reset** restores the last loaded preset or snapshot and clears its trails while preserving the pause state. Choosing a preset replaces the system and starts playback. The editor pauses physics and restores the previous playback state when it closes.

## Saved systems

**Saved systems** records each body's type, color, name, mass, radius and instantaneous position and velocity. Restoring starts the saved configuration at time zero with empty histories. Save under a different name to keep multiple snapshots. Local saves belong to this browser and site. **Export JSON** downloads the current system for backup or transfer. **Import JSON** validates the complete file before replacing the current system. Loading a file leaves local saves alone.

The version 1 JSON object has `version`, `name` and `bodies` fields. Positions and velocities are three-number arrays in X, Y, Z order. Imported files are limited to 100 kB. Save the current configuration before restoring another one if you want to keep it.

### Recover a local experiment

In **Saved systems**, a damaged row has a record number and a download action. Save the original text before editing it outside ORBITAL. Other records remain available. Restore an intact experiment, or import a repaired single v1 system with the ordinary JSON importer. Importing loads the simulation. Save a new copy under a distinct name before confirming deletion of the damaged row.

If the entire collection is unreadable, download the original document. It may contain several systems. Keep it privately and recover individual v1 objects from a copy. Local writes stay locked until you explicitly confirm reset. Reset removes the entire local collection. JSON export of the running simulation remains available. If another tab changed a save, reopen the panel before retrying.

## Body parameters

Each system supports **16 bodies**, including the preset bodies. Choose a color and a name of 1–32 characters. The XZ plane is horizontal and Y points up. One megametre (Mm) equals 1,000 km. Radii and positions share the same scale.

The editor offers rocky planets, gas giants, stars, asteroids and comets. Type affects appearance and supplies defaults for a new body. Gravity depends only on mass and separation. Dragging changes X and Z at the current Y. Use **Numerical coordinates** to change the height or the vertical velocity. The amber arrow shows displacement from the origin. Scroll over the grid to zoom around the pointer and right-drag to pan. The zoom buttons and slider still approach the draft planet. **Fit all bodies** resets the view, including any pan. The distance grid reveals finer lines as you approach. The blue arrow uses a continuous scale so it stays readable as grid spacing changes. Select **Velocity** to read the speed in km/s.

| Input | Allowed range |
| --- | --- |
| Mass | 0.00001–5,000 Earth masses (M⊕) |
| Radius | 0.5–60 Mm |
| Position on each axis | −10,000 to 10,000 Mm |
| Velocity on each axis | −500 to 500 km/s |

These are creation limits. Mergers can produce larger bodies and escaping objects can pass the usual position limit. When editing such a body you may retain the existing value or bring it closer to the ordinary range.

## Reading the simulation

**Solid trails** show up to 2 hours 47 minutes of recorded motion. **Dashed paths** normally forecast up to 3 hours 33 minutes. With four or fewer bodies the gas giant forecast can extend to about one estimated revolution, capped at 102,400 seconds (28 hours 27 minutes). Dense systems can shorten a forecast. Toggle each independently in **Settings**. Previews are always visible when editing a valid draft.

**Measurements** shows kinetic, gravitational potential and total mechanical energy in joules. Choose an energy to plot its latest 120 samples, spaced 40 simulated seconds apart, plus the current value. The panel reports the magnitudes of total linear momentum and orbital angular momentum about the origin. Hover those rows for XYZ components. The center of mass uses the scene's Mm units.

Energy drift is the change in mechanical energy divided by the absolute starting energy. The percentage is undefined when starting energy is zero. Adding, editing, removing or reloading a body starts a new reference. Collisions stay in the record. A discontinuity then includes the loss of relative kinetic energy and the removal of the pair’s mutual potential.

Outside the editor, blue arrows scale velocity by 1 Mm per km/s. Coral arrows show the displacement that acceleration alone would produce if held constant for 1,000 seconds. The amber crosshair marks the center of mass. These arrows are instantaneous readings. Use the dashed forecast to see the effects of changing acceleration.

Every pair of separated bodies follows Newtonian inverse-square gravity. A fourth-order force-gradient integrator advances four-second ticks, using up to 128 substeps per tick for fast motion or close encounters. A one-metre floor protects against coincident centers. At 1× the clock advances every four seconds. Bodies merge on contact, conserving mass, linear momentum and volume. Impacts dissipate kinetic energy.

The presets use fictional masses and sizes. Small numerical errors can grow over many orbits, especially in chaotic systems. The solver treats collisions as spherical even for irregular asteroid artwork. Flashes, glow and expanding particles are decorative. The model omits spin transfer, heat, tides, fragmentation and relativistic effects.

The solver uses the [WGS 84 Earth gravitational parameter](https://earth-info.nga.mil/?action=wgs84&dir=wgs84). The periodic preset refines [Carles Simó’s figure-eight initial conditions](https://people.ucsc.edu/~rmont/Nbdy/NbdyB.html).
