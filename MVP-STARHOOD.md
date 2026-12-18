# Starhood MVP

## Goal

Explore Sol and its neighbours, then put a ship in orbit and see how a burn changes its path. A first flight should take one click from the map. A player should be able to raise an orbit, fall back to the surface, restart and return to the same map without reloading.

## Starting point

The existing Solid 2 viewer dynamically loads Three.js. SystemLayout already evaluates the hierarchy of Kepler orbits, then maps it to display coordinates. The map can exaggerate sizes and compress distances. Its clock can jump and run backwards. None of those display choices should affect a live flight. The neighbouring star field and catalog routes should remain available.

## Build order

1. **Establish a baseline.** Install locked dependencies, run existing checks and inspect the map in a browser. Keep the existing catalog and routes.
2. **Improve exploration.** Give the system more of the screen, distinguish planets and the Sun at overview scale, improve the sky and orbit contrast, and make navigation, layers, zoom, time and focus usable on narrow screens. Keep true scale and access to nearby stars.
3. **Build the flight model and test it.** Separate the true-position pass from display mapping. Use kilometres and seconds, a massless ship, moving attractors with catalogued masses, bounded velocity Verlet steps and swept surface contact. Start with the launch body's velocity plus circular orbital velocity. Test stable coasting, steering, acceleration, multiple gravity sources, impacts and the forecast against actual flight.
4. **Render flight.** Use a true-scale local view with the launch body as reference, a visible ship and engine plume, recent trail and a contrasting prediction of where the ship will coast if thrust stops now. Draw both paths relative to the moving reference body. Let the player orbit the camera, zoom and follow the ship.
5. **Make it playable.** Launch at Earth by default or from a selected planet or the Moon. Offer steering, forward and reverse thrust, throttle, pause, time acceleration, restart and exit with keyboard and touch controls. Show relative speed, altitude, engine state and impact warnings. Clear held controls on blur and keep map state separate.
6. **Verify and document.** Run type checking, lint, tests and a production build. Exercise the map, launch, burn, coast, change time, crash, reset and exit in the browser. Inspect desktop and phone layouts. Record controls, results and any limitations below.

## Scope and acceptance

- Sol flights use the existing approximate ephemerides. Bodies follow their prescribed paths and do not react to the ship. Bodies without a mass can still have a surface. Nearby star systems remain explorable on the map.
- The ship can pitch, yaw and roll in three dimensions. Gravity acts along all three axes. This sandbox has unlimited propellant, no atmosphere, no landing gear and no interstellar travel mechanic.
- Simulation work and trail memory must stay bounded at the fastest rate. A collision stops the clock and offers a fresh orbit. Prediction must use the same force model and stop at first contact.
- The viewer must still work with an empty local catalog. Opening the catalog should not load Three.js. The flight loop stays outside Solid's reactive graph.

## Implemented

All six steps are complete. Run `pnpm install --frozen-lockfile` and `pnpm dev`, then open the URL Vite prints. The bundled Sol system works before the first catalog sync. Use the star button or zoom out to reach the surrounding systems. The first 80 systems around Sol ship with the viewer. The live catalog adds more stars and enables visits.

The explorer opens with logarithmic distances and enlarged bodies. Beyond the system, the distance scale becomes linear to preserve the spacing between stars. At overview scale the lit spheres act as map symbols. **Layers** offers linear distance, true radii, minor bodies, region presets, orbit lines and labels. Select a body to focus it, drag to orbit and scroll or pinch to zoom. On a phone, use the top-left object list and the info button to open details.

### First flight

1. Choose **Ship simulator** to enter Earth orbit. Select a planet or the Moon first to launch there instead. The location menu in flight also starts a fresh orbit.
2. Keep **Prograde** on and hold **W** for about a second at the default 120× rate. Release and watch the dashed cyan prediction. The highest point of the orbit, or apoapsis, should rise.
3. Try a reverse burn with **S**. When the prediction turns red, the ship is on course to hit a surface. Release thrust and increase time acceleration to see the outcome, or burn forward to try to recover.
4. Use **Relaunch** after a collision. **Exit flight** restores the map clock, camera and display settings.

| Input | Effect |
| --- | --- |
| W / S | Hold for forward or reverse thrust. The slider sets the engine power, up to 5 m/s². |
| A / D | Yaw left or right. |
| I / K | Pitch up or down. |
| Q / E | Roll left or right. |
| C | Toggle the chase camera. Drag to reposition the camera. |
| M | From Earth orbit, target the Moon and open the planner. Press again to clear the target. |
| P | Toggle automatic alignment with velocity relative to the launch body. |
| Space | Pause or resume when the flight view has focus. |
| R / Escape | Restart the orbit or dismiss an open panel and then exit to the explorer. |
| Time menu | Choose 1×, 30×, 120×, 600×, 3,000× or 18,000×. |
| Star button | Suspend the current flight and explore nearby systems. **Resume flight** returns to the saved ship. |

Use the bottom toolbar for simultaneous touch controls. Tap the top-left readings or **+** to expand the instruments. The side buttons switch cameras and adjust zoom. Pitch and yaw release prograde lock. Rolling preserves it and rotates the axes used by the next turn.

The orange line records the recent path. The cyan line predicts **one original orbital period** with no further thrust, ending early at a predicted impact. Paths use the moving launch body as their origin until the flyby camera switches to Moon-relative paths. Speed and altitude also use that body as their reference, even after escape. Apoapsis and periapsis are instantaneous two-body estimates. The forecast includes all modeled masses and can differ from those estimates.

### Implementation and limits

- `src/lib/astro/layout.ts` exposes the position calculation independently of display scaling. `src/lib/flight/simulation.ts` advances the ship using the same gravity and collision code in `propagator.ts` as the planner. Live steps cover at most 10 simulated seconds each. One frame advances at most 0.1 real seconds, so a slow or suspended tab falls behind wall time.
- `src/engine/flight.ts` draws a fixed-size ship marker, reversible exhaust, up to 240 stored trail samples and 360 forecast steps. The engine reuses the map renderer. `src/components/viewer/FlightDeck.tsx` handles keyboard and pointer input.
- The model uses spherical bodies and approximate orbital elements. It omits drag, fuel use, ring collisions and gravity from bodies without a catalogued mass. The small craft does not perturb the planets. A long coast or close encounter can diverge from the preview.
- Earth close-ups load [NASA's Blue Marble mosaic](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) from `public/bluemarble-2048.png`. Blue Marble data courtesy of Reto Stöckli, NASA/GSFC. The cloud overlay, other surfaces and faint background sky are illustrative. Selectable stellar neighbours come from the catalog.

## Second milestone · 3D flight and lunar transfers

These four steps are complete.

1. Replace the planar steering angle with a normalized orientation. Apply pitch, yaw and roll in ship coordinates. Use the same orientation for thrust, the model and the camera.
2. Keep the orbit view for navigation and add a ship-relative chase view. Carry roll through the camera and provide touch controls for all axes.
3. Target the moving Moon from Earth orbit. Pause while comparing departure windows and flight durations. Show the planned path, the Moon's motion, required velocity change, predicted altitude and time to closest approach.
4. Execute the selected maneuver in the live simulation, allow manual override and stop near the flyby. Verify arrival against the preview at different epochs. Check keyboard, touch and camera changes in Chromium.

### Plan a lunar pass

1. Launch from Earth. Choose **Target Moon**. The simulation pauses while the planner calculates a departure window from the current orbit.
2. Compare two-, three- and four-day transfers. The purple line shows the ship after departure. The dashed white arc shows lunar motion. Check the wait before departure, the required change in velocity (Δv), estimated height above the Moon and total time to the pass.
3. Choose **Track only** to keep the lunar marker and fly manually. Choose **Fly route** to coast to the window, apply a single instantaneous velocity change and coast at 18,000×. Using thrust takes control back. Canceling before departure prevents the burn. Ending guidance later leaves the new velocity intact.
4. Flight pauses at the predicted closest approach. The route overview changes to a close-up with Moon-relative paths. The upper right shows lunar altitude in this view. The upper left still reports Earth-relative altitude and speed. This is a flyby with no automatic capture or landing.

The planner runs in a worker. It searches up to one parking orbit, solves for an initial transfer velocity, then corrects all three velocity components using the moving-body simulation. It aims off the Moon's center and checks the resulting path in ten-second steps. Transfers require a bound Earth orbit with a semi-major axis under 60,000 km. Some orbits have no feasible solution for the chosen duration. The planned impulse is idealized and independent of the manual throttle.

### Systems map

Wheel, pinch or use the zoom buttons to move beyond the Oort cloud. Zooming far out during flight suspends the simulation in memory. Visits from that map open in a separate tab. Reloading the viewer or leaving the page discards the flight. The bundled snapshot in `src/data/nearby.json` comes from the local CNS5 and NASA catalog via `/api/systems/sol/neighbours?limit=80` on 18 December 2026.

### Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` passed. The 52 tests include three-axis flight, orbital stability, impacts, time warp, scale inversion and three lunar transfers. The simulated altitude at the planned time agreed with the prediction to within 50 km in all three test cases.
- Chromium checks covered wheel and pinch zoom, pausing a transfer to browse nearby systems, resuming through the flyby, the chase camera, scale changes, an Oort cloud jump, travel to Proxima Centauri, the systems catalog, Earth and Saturn launches, switching to Mars, manual and prograde flight, pause, impact, relaunch and return to the explorer.
- The production build was checked with an isolated, Sol-only database and catalog sync disabled. Phone-sized Chromium sessions verified simultaneous touch thrust and pitch, the expandable HUD, portrait and landscape planning, and the bundled systems map. The catalog opened without downloading the Three.js engine.
- Vite reports a chunk-size warning for the lazy 3D engine, about 612 kB minified and 159 kB gzipped.
