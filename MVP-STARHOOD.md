# Starhood MVP

Explore Sol and its neighbours, pick a destination, compare trajectories and order a ship to rendezvous with a rotating station. The 2D chart and 3D views share one flight. Planning freezes time.

Run `pnpm install --frozen-lockfile` and `pnpm dev`, then open the URL Vite prints. The bundled Sol system works before the first catalog sync. Use the star button or zoom out to reach the surrounding systems. The first 80 systems around Sol ship with the viewer. The live catalog adds more stars and enables visits.

The explorer opens with logarithmic distances and enlarged bodies. Beyond the system, the distance scale becomes linear to preserve the spacing between stars. At overview scale the lit spheres act as map symbols. **Layers** offers linear distance, true radii, minor bodies, region presets, orbit lines and labels. Select a body to focus it, drag to orbit and scroll or pinch to zoom. On a phone, use the top-left object list and the info button to open details.

## Plan a trip

1. Choose **Ship simulator**. The first course starts in Earth orbit and targets the Moon. To launch elsewhere, select a planet or the Moon in the explorer before opening the simulator.
2. Open **System** to see available routes. Tap a body or use the destination menu in the toolbar to compare travel times. The planner calculates the selected course first, then fills in the alternatives. **Course** frames the selected route. Drag to pan, pinch or scroll to zoom, and use **Fit view** to recenter.
3. Pick a sustained thrust limit from **1 G** to **3 G**. The default is 1 G. Cyan marks acceleration and amber marks braking. The diamond marks the turn. Grey indicates a wait for a clear departure. The gold target marks the predicted meeting point.
4. Drag the timeline in either 2D view to preview the ship and planets. Tap the preview time to return to the start. Tap the range or **+** for the ship’s speed, thrust for each burn, arrival altitude, station speed, longitude and UTC arrival time.
5. Choose **Execute course** to start from the frozen departure state, even if the preview shows a later instant. **Auto** compresses the burns to about 24 real seconds, allows up to three more seconds for a departure wait and slows the turn to about 1.5 seconds. Use the speed menu for a fixed time multiplier. At high multipliers the turn can occur within one frame.
6. **Pause** and **Resume** control the clock. Space also works when a button or menu does not have focus. **Replan** freezes the current position and velocity. **Cancel** restores the previous order, still paused. A blocked course leaves that order intact.
7. At rendezvous the ship matches the station velocity and the clock stops. Choose **Plan next trip** to leave from there. Use **Restart from launch** in the details panel to return to the original orbit.

**3D** shows the ship relative to the reference body. **Chase** follows its orientation, including the engines-off flip. Drag either view to reposition the camera. The earlier direct steering, reverse thrust and impulsive lunar flyby controls have been retired.

### Nearby stars

Wheel, pinch or use the zoom buttons to move beyond the Oort cloud. Zooming far out during flight suspends the simulation in memory. Visits from that map open in a separate tab. Reloading the viewer or leaving the page discards the flight. The bundled snapshot in `src/data/nearby.json` comes from the local CNS5 and NASA catalog via `/api/systems/sol/neighbours?limit=80` on 18 December 2026.

The star button also suspends the flight. Zooming out on the 2D course first switches to the system chart. Zoom out further to reach the neighbouring stars. Exiting flight restores the explorer clock and view.

## Command navigation plan

The first two milestones established system exploration, numerical ship gravity, a 3D chase camera, a compact phone HUD and lunar planning. The third milestone replaces manual piloting with these steps.

1. **Solve powered transfers.** Work in the existing 3D ephemeris and gravity model. Start from the exact ship state, try a clear departure, then integrate acceleration, a finite unpowered flip and braking. Limit both burns to the selected drive setting (1 G by default, 3 G maximum). Aim for a safe point above a moving, rotating destination and match its velocity. Reject collisions and infeasible plans.
2. **Make orders deterministic.** Run the solver in a worker while paused. The preview and execution share one trajectory. Support pause, resume, time compression, changing the plan from the current state and continuing from arrival. Keep the current order until its replacement is confirmed. Discard stale calculations.
3. **Build the chart.** Open a full-screen 2D navigation map with selectable destinations, projected paths, body motion, flip marker and live ship. Provide route fitting, a wider system view, zoom, touch panning and access to 3D and nearby stars.
4. **Replace the cockpit.** Put destination, thrust, ETA and execution in a compact mobile toolbar. Show progress and the active burn, with expandable details for rendezvous, timing and speed. Remove direct steering and thrust bindings.
5. **Verify.** Check lunar, planetary, retrograde and onward transfers, time controls, drive ceilings, collision rejection, terminal position and velocity. Exercise desktop and touch layouts, map gestures, 3D views, pause and replanning. Run type checking, lint, tests and a production build.

## Flight model and limits

- All eight planets and the Moon are launch sites and destinations. The ship is massless. Sol bodies follow approximate Kepler paths. Their positions, velocities, poles and rotation periods come from the bundled system. Changing the explorer’s visual scale does not change the physics.
- The worker in `src/lib/flight/navigation.worker.ts` searches for a course from the current state. Its solver integrates forward from departure and backward from the moving destination to the middle of a 60-second unpowered turn. It adjusts both constant engine vectors to close position and velocity gaps, lengthens the trip when necessary and rejects surface intersections and burns above the selected limit. Standard gravity is 9.80665 m/s². The selected value is a ceiling. Actual thrust may differ between the two burns.
- The solver uses velocity Verlet integration under gravity from bodies with known masses and checks swept spherical surfaces. Replanning in transit adjusts the split between acceleration and braking for the current closing speed. The search is bounded. An infeasible result means the planner could not find a clear two-burn course with those settings.
- A rendezvous is at one of eight illustrative equatorial stations rotating with the body. The arrival velocity includes both the body’s orbital motion and the station’s motion around its spin axis. This accounts for retrograde rotation. Stations sit at 2.15 body radii or beyond the outer rings, whichever is farther. They are idealized powered platforms with an arbitrary zero longitude. Waiting at a station follows its rotation. The model omits landing, fuel, atmosphere, ring collisions and gravity from bodies without a catalogued mass.
- The chart projects the 3D solution onto the ecliptic. Course view rotates the projection to fit the screen. Earth–Moon routes use Earth-relative coordinates. Interplanetary routes and System view use Sun-relative coordinates. The symbols are enlarged. The preview and execution interpolate the same position and velocity samples, so changing time compression does not change arrival.
- Earth close-ups load [NASA's Blue Marble mosaic](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) from `public/bluemarble-2048.png`. Blue Marble data courtesy of Reto Stöckli, NASA/GSFC. The cloud overlay, other surfaces and faint background sky are illustrative. Selectable stellar neighbours come from the catalog.

## Verification

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. The 60 tests cover orbit stability, moving gravity sources, surface checks, the drive ceiling, departure waits, retrograde rotation, late replanning, stale worker responses, preview isolation and onward trips. Five cases independently propagate the entire solution forward and check terminal position and velocity.
- Browser checks cover chart selection, repeated taps, timeline preview, pausing and replacing orders, the automatic lunar turn, Mars arrival, onward travel, 3D and chase views, the nearby systems map and return to the explorer. Phone checks use emulated viewports.
- The production build still reports a chunk-size warning for the lazy Three.js engine, about 600 kB minified and 155 kB gzipped.
