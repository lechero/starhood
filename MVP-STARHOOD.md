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
- The pilot steers in the ecliptic plane. Gravity and position are three-dimensional. This sandbox has unlimited propellant, no atmosphere, no landing gear and no interstellar travel mechanic.
- Simulation work and trail memory must stay bounded at the fastest rate. A collision stops the clock and offers a fresh orbit. Prediction must use the same force model and stop at first contact.
- The viewer must still work with an empty local catalog. Opening the catalog should not load Three.js. The flight loop stays outside Solid's reactive graph.

## Implemented

All six steps are complete. Run `pnpm install --frozen-lockfile` and `pnpm dev`, then open the URL Vite prints. The bundled Sol system works before the first catalog sync. Open **Nearby stars** to explore the catalog once it loads.

The explorer opens with logarithmic distances and enlarged bodies. At overview scale the lit spheres act as map symbols. **Layers** offers linear distance, true radii, minor bodies, region presets, orbit lines and labels. Select a body to focus it, drag to orbit and scroll or pinch to zoom. On a phone, use the top-left object list and the info button to open details.

### First flight

1. Choose **Ship simulator** to enter Earth orbit. Select a planet or the Moon first to launch there instead. The location menu in flight also starts a fresh orbit.
2. Keep **Prograde** on and hold **W** for about a second at the default 120× rate. Release and watch the dashed cyan prediction. The highest point of the orbit, or apoapsis, should rise.
3. Try a reverse burn with **S**. When the prediction turns red, the ship is on course to hit a surface. Release thrust and increase time acceleration to see the outcome, or burn forward to try to recover.
4. Use **Relaunch** after a collision. **Exit flight** restores the map clock, camera and display settings.

| Input | Effect |
| --- | --- |
| W / S | Hold for forward or reverse thrust. The slider sets the engine power, up to 5 m/s². |
| A / D | Turn left or right and switch to manual heading. |
| P | Toggle automatic alignment with velocity relative to the launch body. |
| Space | Pause or resume when the flight view has focus. |
| R / Escape | Restart the orbit or exit to the explorer. |
| Time menu | Choose 1×, 30×, 120×, 600× or 3,000×. |
| Crosshair | Switch between the ship and the launch body as the camera target. |

The on-screen buttons support holding and simultaneous touch input. The orange line records the recent path. The cyan line predicts **one original orbital period** with no further thrust, ending early at a predicted impact. Both paths use the moving launch body as their origin. Speed and altitude also use that body as their reference, even after escape. Apoapsis and periapsis are instantaneous two-body estimates. The forecast includes all modeled masses and can differ from those estimates.

### Implementation and limits

- `src/lib/astro/layout.ts` exposes the position calculation independently of display scaling. `src/lib/flight/simulation.ts` integrates the ship with a maximum live step of 10 simulated seconds. One frame advances at most 0.1 real seconds, so a slow or suspended tab falls behind wall time.
- `src/engine/flight.ts` draws a fixed-size ship marker, reversible exhaust, up to 240 stored trail samples and 360 forecast steps. The engine reuses the map renderer. `src/components/viewer/FlightDeck.tsx` handles keyboard and pointer input.
- The model uses spherical bodies and approximate orbital elements. It omits drag, fuel use, ring collisions and gravity from bodies without a catalogued mass. The small craft does not perturb the planets. A long coast or close encounter can diverge from the preview.
- Earth close-ups load [NASA's Blue Marble mosaic](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) from `public/bluemarble-2048.png`. Blue Marble data courtesy of Reto Stöckli, NASA/GSFC. The cloud overlay, other surfaces and faint background sky are illustrative. Selectable stellar neighbours come from the catalog.

### Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` passed. The 44 tests include ten new flight cases covering all nine launch sites, orbital stability, multiple attractors, thrust, steering, time warp, impact prediction and contact detection.
- Chromium checks covered scale changes, an Oort cloud jump, travel to Proxima Centauri, the systems catalog, Earth and Saturn launches, switching to Mars, manual and prograde flight, pause, impact, relaunch and return to the explorer.
- The production build was checked with an isolated, Sol-only database and catalog sync disabled. A phone-sized Chromium session verified touch thrust, release, pause, Earth texture loading and exit. The catalog opened without downloading the Three.js engine.
- Vite reports a chunk-size warning for the lazy 3D engine, about 593 kB minified and 150 kB gzipped.
