# Starhood ship artwork · revision 2

Revision 2 rebuilds the eleven classes of the Sol registry as smooth, lit hulls: six merchants, the police cutter and the four combat frames. Revision 1 drew them as flat facets with the shading baked into the paint. The work follows the [Star Hood artwork card](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_eGj9gqtjnctZ), the [freighter brief](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_ewLnr8t7v4HE) and the [living Sol plan](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_sVxnfTkhN6T7).

## Edit a vessel

- `src/lib/flight/registry.ts` defines class markings, paint, operators, mass in tonnes and economic roles. Combat fits still come from `shipyard.ts`.
- Each class has its own builder in `src/engine/classes`, such as `bulk-freighter.ts`, and `index.ts` lists them. A builder receives the operator's paint, the level of detail, the battery and module to show and the number of loaded racks, from 0 to 8. It returns the drive axes and the two running lights.
- `src/engine/classes/kit.ts` holds the parts the builders share. `sweep` draws a shell through cross sections along the keel and takes the paint, and the glow of lit glass, from a function of position. The kit also has turned and spun parts, tubes, drums, blades for wings and fins, decked superstructures, drive bells, window rows, turrets, containers and the class stencil.
- Local +X is forward, +Y is port and +Z is up. Stations run from 0 at the stern to 240 at the bow, and vertices are centered at station 120. Engine outlets sit at local X = −118. A hull stays within 56 units of the keel to either side and 34 above and below, which is the box the chart symbols are framed on. Lengths are normalized for recognition. Keep the nozzle offsets aligned with the plume nodes. The mesh contains no hidden enemy weapon data when built from a class alone.
- A hull is built at three levels of detail. The chart symbol has the fewest triangles, the flight model serves every ship in the scene, and the display model is reserved for the inspected ship or the selected ship in Chase. Fine parts such as stencils, handrails and window rows appear only on the display model.
- The models carry a normal and a glow at every corner. `hullMaterial` in `src/engine/hull-material.ts` lights them in the flight scene, the shipyard, the cards and the encyclopedia. The chart draws cached orthographic projections and shades them from the same normals. A hold uses eight visual steps. Flight planning always uses exact cargo mass in kilograms.
- `src/lib/flight/hulls.ts` keeps the plan outlines for the chart's flat markers.
- `node --import tsx scripts/class-views.ts <output directory> bulk-freighter` draws a class from seven angles and reports its triangles, its size against the symbol box, its drive axes and its lights. Add `symbol` or `flight` for the lighter models, `battery=torpedo`, `module=Screen` or `load=3` for a fit, and `bare` for the class as an unidentified contact shows it.
- `node --import tsx scripts/export-ships.ts dist/ships` exports 17 binary glTF 2.0 models and a JSON manifest. The six merchants have separate loaded variants. The exporter indexes vertices by position, paint and normal, converts to Y-up and includes an empty node for each engine outlet. GLBs use vertex colors and a metallic material. The live shader, lights, sky and exhaust are runtime effects.
- Every class has an entry under Ships in the encyclopedia, such as `/encyclopedia?object=class-bulk-freighter`. It shows the display model with a full hold or the default fit.

## Geometry comparison

Triangle counts follow for each class with a full hold or its default Baffles fit. Revision 1 is the display model it replaced.

| Class | Revision 1 | Symbol | Flight | Display |
|---|---:|---:|---:|---:|
| Hauler | 5,666 | 1,440 | 4,780 | 13,728 |
| Courier | 1,830 | 1,558 | 5,430 | 17,288 |
| Tanker | 3,836 | 1,920 | 5,182 | 13,320 |
| Prospector | 3,050 | 1,824 | 5,796 | 14,048 |
| Bulk freighter | 6,484 | 2,000 | 6,012 | 15,864 |
| Liner | 3,024 | 1,868 | 6,342 | 18,720 |
| Cutter | 1,968 | 1,308 | 5,550 | 12,908 |
| Frigate | 3,754 | 1,400 | 3,714 | 9,470 |
| Destroyer | 4,178 | 1,806 | 6,696 | 18,596 |
| Cruiser | 5,572 | 1,910 | 6,960 | 18,804 |
| Carrier | 5,098 | 1,756 | 6,674 | 19,292 |
| Magpie | – | 1,184 | 6,546 | 16,216 |
| Wren | – | – | – | 2,482 |

The flight models of one ship of each class total 63,136 triangles, where revision 1 used 39,922. Each hull uses one draw call. These counts exclude exhaust, labels, renderer overhead and caches. The tests bound every chart symbol to fewer than 2,600 triangles, every flight model to fewer than 8,000 and every display model to fewer than 22,000.

The Magpie and the Wren came after revision 1 and are not in those totals. The Magpie is the captain's own class on `/uncharted`, built in `src/engine/classes/magpie.ts` like the eleven. With her racks empty she has 944, 4,786 and 14,296 triangles. The yard work a captain buys is drawn over her hull by `src/engine/uncharted/windfall-dress.ts` and adds up to 12,938 triangles with every line at its last tier and all 28 added pods aboard. The Wren is the shuttle she carries in her cradles, `src/engine/uncharted/wren.ts`: one model at every distance, 1,958 triangles empty and 2,482 with her drill pack.

## Local browser check

These measurements describe revision 1 and have not been repeated for the smooth hulls.

One three-second run per viewport compared the production builds at 120× with a four-ship wedge in Chase. Headless Chromium used software WebGL. The measurements only describe this emulated run. The desktop run overlapped other local work.

| Viewport | Median frame interval before → after | Frames sampled before → after | Median WebGL draws before → after |
|---|---:|---:|---:|
| 1440 × 900 | 33.3 → 33.4 ms | 99 → 79 | 10 → 10 |
| 390 × 844 | 16.7 → 16.7 ms | 177 → 179 | 9 → 9 |

Decoded JavaScript resources for this scenario increased from 1,179,228 to 1,210,464 bytes. Cumulative WebGL buffer uploads through the first desktop sample decreased from 2,078,172 to 1,814,220 bytes. This counts uploads, including reuploads, rather than total GPU residency. The detailed ship inspection scene loads separately.

## Credits

Original procedural ship geometry and materials for Starhood. Base ship designs and gameplay data come from this repository. Class names, operators, commercial mass estimates and trade concepts follow the Star Hood project plans. The Earth surface uses the repository's [Blue Marble](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) image, courtesy of Reto Stöckli, NASA/GSFC. Atmosphere, clouds and stars are procedural. The cards use Geist and Geist Mono and the existing Three.js renderer.

## UES Aurora CV-01 on `/ship`

Open **Ship → Flight deck → Inspect bays** for a close view of the flight deck: the shuttle apron in the waist, the two recovery lifts and the four numbered launch tube doors. The fighter bays are closed, so the parked Eagles show in the cutaway: **Decks → Hangars**. **Launch fighters** sends two pairs through the forward tubes. **Railgun drill** fires a visual salvo, with the port mounts held when the docking arm is alongside. Recenter restores the wide shot. These controls use the renderer's clock, so they also work while the course is paused. Launch and gunnery checks use the [ship systems grid](AURORA-SYSTEMS.md). Training leaves the course, tank and ammunition unchanged.

### How the books and drawings informed the model

Ryk Brown introduces the experimental ship in [*Aurora: CV-01*](https://www.goodreads.com/book/show/35856668-aurora). By episode seven, [*The Expanse*](https://books.google.com/books/about/Ep_7_The_Expanse.html?id=R5PHngEACAAJ), the crew has a repaired ship and new technology for the voyage home. Starhood uses a composite fit for the Explorer, with the original hull and an Eagle detachment. It does not represent a particular scene or date in the story.

| Reference | What appears in Starhood |
| --- | --- |
| [Official technical drawing](https://frontierssaga.com/aurora-technical-details/) | The hull is measured from the dorsal, port, bow and stern views: 1,477 m long with a 500 m beam, a low forebody with a hard knuckle, a deep waist, four shallow reactor domes on a raised platform and four thrust ports in a row across the stern. The armament includes four quad rail guns behind doors, sixteen mini rail guns, four forward and two aft torpedo tubes, and a quad missile launcher under the foredeck doors. `canon.ts` holds the measurements and `canon.test.ts` fails when the hull drifts from them. |
| [Brown on the hull and weapon placement](https://frontierssaga.com/community/frontiers-saga-ship-designs/great-idea/) | A rounded belly and narrow waist give small craft a sheltered approach. Each quad rail gun rides a tunnel through the hull and can come out above or below. The doors stay shut over a stowed gun. The gun rises through the dorsal doors for a drill. |
| [B-deck flight operations, sheet six](https://frontierssaga.com/aurora-ship-schematics/) | Two closed fighter bays flank a central hangar. Three locks face the flight apron, a notch in the forward ramp. One recovery lift a side runs from the foredeck down to B deck. The sheet labels four fighter launch tubes, a launch airlock at the after end of each and a tube door in the bow plating. It numbers them 1 and 2 to port and 3 and 4 to starboard, the outboard tube first, and Starhood paints those numbers ahead of the doors. All four are bored on one level, so the falling crown staggers their doors, the outboard pair further aft, as the dorsal sheet draws them. Each tube takes every carrier fighter with gear up and any folding wings stowed. The sheet also notes that the spacecraft airlock doors lower to maximize combat operations, which is the combat recovery below. The tube width and level, the frames in the bore and every timing are Starhood's. |
| [Brown on Eagles and other strike craft](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) | Brown describes retractable wings. The [technical poster](https://frontierssaga.com/aurora-technical-details/) lists 48 fighters. Starhood fits two rows of twelve folded Eagles per bay, or two rows of ten larger interceptors. A reader in that thread counts two ready and twenty-four stowed in each alley, which matches the two rows. No source we could reach names a squadron or flight size, so the make-up is Starhood's (`src/engine/aurora/squadrons.ts`, evidence tier E): a flight is one fighter per launch tube, a squadron is three flights, and Alpha, Bravo, Charlie and Delta share the stands from the tubes aft. Forty interceptors split 12, 12, 8 and 8. In `/ship` four craft fly escort and four more stand ready. In `/admiral` the whole wing flies by squadron. The cutaway shows who is aboard. |

### Implementation

The editable Three.js geometry lives in `src/engine/aurora/`. The hull builder samples the keel stations from `profile.ts` at two resolutions. The fixed display hull has 39,294 triangles. The flight renderer uses separate moving gun mounts, lifts and lane doors. Below 108 projected pixels the chart uses a 776-triangle silhouette. The Eagle’s 2,148 triangles include the wings and twin accelerators. The flight model hinges the wings and adds retractable struts. Each Petrel has 4,728 triangles including its gear and two drive pods. The live shader generates the seams and letters the hull: UES-AURORA-CV-01 along each aft shoulder and the hull number CV-01 on each shoulder of the forebody, both read from outboard. The drawings do not place the lettering, so those positions are Starhood's. Only the illumination panels, doors, reactor domes, thrust ports, deck markings, navigation lights and the status insets of the power grid are lit. No reference images are shipped.

The 236-unit keel frame spans 1,477 m from the drive housings to the bow. The beam is 500 m. `airframes.ts` converts the [hangar lengths](KARUZARA.md) to the same units. At 17 m, an Eagle measures about 1/87 of the ship’s length. Starhood uses 42 m for the Petrel to fit four cargo pods between the tail and cockpit. Its rack and landing gear keep their dimensions on the apron, in the hold and at outposts. The simulator retains its flight dynamics and magnetic gun range. The bow plasma turret count and positions are Starhood choices. The two additional quad missile banks are also part of this refit. The flight choreography and firing effects are artistic choices. A navy commission on Living Sol lends this same ship (`src/lib/world/lent-identity.ts`).

See [Karuzara and the Earth support fleet](KARUZARA.md) for the asteroid cutaway, synchronized jump field test, frigate inspections and fighter refits.

### Inspecting the hull

In the main ship view on `/admiral`, choose **View → Free view**. On `/ship` and `/vessel`, **Free view** is beside Recenter. Look for the cube icon on a small screen. Click or tap a fitting to center it. Drag to orbit, hold Shift while dragging or choose **Pan** to move sideways. Scroll or pinch to zoom. Arrow keys and plus or minus also work. The closest views use optical zoom to keep the camera outside the hull.

**Reset free view** brings the ship back to center. **Main view** or Escape returns to the previous flight camera and scale. The simulation keeps running.

In **Battle** on `/admiral` and `/vessel`, **Free view** follows the current ship or fighter. Admiral can enter from any battle scale, including the solar chart. Use the roster, the arrows beside the name or a label in the scene to follow a friendly or hostile hull. The radar button hides labels while keeping hits visible. The battle clock still controls pause and speed. If a watched contact is lost, the camera returns to Aurora or the first surviving hull.

**Battle view** or Escape returns to the original battle camera. Watching an enemy does not lock weapons onto it. Watching a friendly unit leaves the command group intact. Dynamic battle fits and moving targets continue to update while you watch.

### Watching a launch or landing

While berthed at an open arm, choose **Operations → Flight deck** in the ship view on `/admiral` or **Flight deck** on `/ship`. Choose **Launch fighters** or **Launch shuttles**. In `/ship`, four fighters start on the active stands, four remain in reserve and two Petrels start on the apron. In `/admiral` the menu lists the four squadrons instead: **Launch Alpha Squadron** sends her twelve, and the same button recalls her.

- Stay with Aurora or use **Follow** to pick an individual craft. Choose **Aurora** to return. The camera watches the selected lane while a fighter is inside the closed bay, then follows the airframe. Use the normal perspective, drag and zoom controls throughout.
- Flights start at **1× real time**. The panel shows elapsed time, speed relative to Aurora, acceleration and remaining Δv. In `/ship` you can pause each flight separately. In `/admiral`, **Pause all** and speed changes apply to both groups, the battle and orbital time.
- Choose **Recall** to return the group. In Admiral you can queue it even during launch. Each pair of fighters shares one recovery lift. The second fighter waits over it and starts down as soon as the lift has taken the first below. Petrels use the apron and turn their engines down for the vertical leg.
- In Admiral a squadron launches a flight at a time: one fighter to each of the four tubes, the outboard tube a second and a half after the inboard, and each tube again five seconds later. The next fighter rolls into the launch airlock while the one ahead is on the catapult, and the tube door stays back between shots. The first four are away five seconds after the order, twelve in about sixteen, and the whole wing inside a minute.
- A squadron coming home fills both lifts first, one fighter behind another: the next waits at the gate over the lift and starts down once it has taken the one before her below. When more than a flight is waiting, a lift has no power, or a fighter is hurt or short of fuel, the shuttle apron opens to them. Each lock has a fore and an aft touchdown spot in line with it. The centre lane is always the fighters'. A Petrel's lane opens only while she is away and not on her way back, and never while the freight desk holds her stand, so no fighter lands on a shuttle or a cargo rig, and a returning Petrel waits until her lane is clear. A fighter on the apron folds her wings and is towed nose first through her lock into the hangar. When more than a flight is coming home the recovery is a combat one: the three lock doors lower into their sills and stay down until the last fighter is below, the tractors run each one straight through, and no lock cycles behind her. A squadron on station is back aboard a little over a minute after the recall, a flight in about half that. The locks need the **Shuttle locks** circuit: without it the apron stays shut, and with neither circuit the wing holds overhead. These recovery rules are Starhood's.
- The four catapults lie on one level and hold each fighter folded until the tail clears the bow. A stroke of about 7 g down some 120 m of tube puts her out of the door at about 130 m/s. She holds that speed through a gate ahead of the bow and then turns for her station. The doors slide aft under the crown, and the follow camera moves with the fighter over the final part of the stroke. Patrol uses the inboard tube on each side.
- In Admiral, opening **Battle** keeps each deployed craft, its follow camera and its current motion. **Squadron** launches the next ready squadron, and its count is the squadrons still fit to launch. **Top down → Orders** lists each squadron with **Launch**, **Flight** for her next four, and **Recall**. **Launch shuttle** there launches one of the two Petrels. A shuttle assigned to freight is unavailable for deployment.

`live-sortie.ts` steers toward approach points using distance, relative velocity and braking authority. Fighters, shuttles and battle contacts share the 60 Hz impulse integrator in `flight-physics.ts`. Gravity acts relative to the local free-fall frame. The carrier powers the rails and lifts. Fighter pairs leave 12 seconds apart and shuttle departures stagger by 15 seconds. Arrival depends on actual motion. In Admiral, `admiral-deck.ts` guides the same contacts from launch through recovery. The voyage advances by the completed physics ticks. Moving the berth invalidates a frozen departure, so the route planner requests a fresh solution when operations end. Review the new course before executing it. The separate `/vessel` viewer retains the original replay controls.

**Tracks** shows the violet coasting orbit of the followed contact. The plot marks its current position and forward arc, altitude and period. Hover for periapsis, apoapsis and orbital speed. The close 3D view and the host chart sample the same orbit at different scales. This is the two-body orbit implied by the current velocity with thrust off. It updates as the vehicle burns. No closed orbit appears for an escape, a path through the surface or an open-space battle.

### Flying the unified view on `/vessel`

Select **Vessel** from the Starhood menu on the bridge. It opens at the ship with the same locally saved Aurora flight and the destination list folded. Use **In Reach** to expand the list.

The wheel and pinch move continuously from the hull to the outer planets. Use **+**, **−** or the slider for named stops, or **Smart zoom** for the next major scale. Zooming out past Sensors reaches **Stations** when Aurora is near a world. The orbit button beside the zoom controls frames the station ring directly. Use **Top down**, **Angled**, **Side** or **Chase** to change perspective. Dragging takes over from Chase.

**Tactical** toggles contacts, equipment ranges and combat tracks. **Navigation** toggles course and orbit information. The two overlays work independently. Click an orbital ship or its callsign on the ring, or pick it from the roster under the vessel name, to follow its motion in the main view. The camera reads the same position, attitude and velocity as its orbital track. The saved flight stays with Aurora. Choose **Aurora** to return.

**Tracks** controls the local direction line and the plotted flight path. At hull scale, the chevrons point along Aurora’s velocity in the displayed frame. A ship docked at Meridian Yard travels with the yard around Earth, so its Earth track can show motion even when its speed relative to the yard is zero. Select the track or **Trip Δv left** to compare reference frames and inspect the burn profile over the scene. The remaining Δv includes braking. The destination reading fits the course and, while viewing Course, opens the arrival docking controls.

### Commanding vessels on `/vessel`

The column at the top left belongs to the vessel you have selected. It names her, says where she is, and shows her current order on the **Order** line. Aurora shows speed, fuel and systems. Every other hull shows altitude, speed, orbit period and, if she takes your orders, the Δv she has left.

Select the name to open the fleet. **Vessels** lists every hull in Earth orbit under four headings: **Flagship**, **Under your flag**, **Allied** and **Hostile**. Each row gives the altitude and any order in flight. Pick a row to select that vessel and follow her. **Orders** lists every order given this flight with its Δv, both burn times and how it stands. Select an entry to open that vessel's Helm.

Orders are grouped by bridge station. A dimmed station cannot act on the selected vessel, and opening it says why. It also says what you can do in its place. The closed Helm of an allied or hostile hull leads to her Tactical, which lists the ships you can send to her.

- **Helm** plots, previews and executes Aurora's course, runs the orbit clock, refuels and opens flight dynamics. For a vessel under your flag it gives orbit orders.
- **Tactical** opens the battle, raises or lowers shields and runs the shield and weapons drills.
- **Flight ops** launches and recalls fighters and Petrels, runs the cargo shuttle and inspects the bays. A locked launch shows the reason on the order.
- **Systems** opens the power grid, the bridge and the decks.
- **Port** covers docking berths, trade, the job board, the mining rig and visits to bases and yards.

For every hull but Aurora, Flight ops describes her and opens her model for a close inspection. The inspector reads her altitude from her orders, so it agrees with the column. Systems shows her card: class, flag, length, battery, flight deck and present orbit. A hull under your flag also lists her thrust, her orbit reserve and the Δv she has left. Tactical and Port, described below, lead to orders. The orders themselves are given at her Helm, and only if she sails under your flag.

Vigil, Wayfarer, Defender, Intrepid, the FTL scout and Aurora EV-01 take two orders at Helm.

- **Change orbit** moves her to the altitude on the slider. She makes the first burn as soon as the clock moves. With the clock held you can still replace or withdraw the order.
- **Rendezvous** meets another vessel or a station of the ring. She waits for the transfer window, climbs or descends, and arrives astern of the target. A target on her own orbit is reached by a phasing orbit, described below. The book refuses a rendezvous with a ship that is itself waiting to meet her, and names the order to withdraw first.

A rendezvous follows its target. If the vessel to meet gets new orders, or has hers withdrawn, every ship still waiting to meet her plans again from the orbit she holds. The order card says when, and the burn times and Δv change with the new plan. A ship that finds no way there, or has not the Δv for the new plan, is stood down: the order goes to the log as **Stood down** and its Δv comes back. A ship past her first burn cannot follow. She finishes on the orbit she was sent to, and her card says the other vessel has moved on.

Before you commit, the quote shows both burns, the coast between them, the total Δv and the arrival time. A small plot above it draws the plan from over the pole: the orbit she holds, the orbit she is bound for, the half ellipse between the two burns and, for a rendezvous, where the other vessel is now. The first burn sits at three o’clock, so the picture holds still while she flies it. A plan she cannot afford is refused with the shortfall. **Give order** commits it. Until she makes her first burn you can **Replace order** or **Withdraw order**, and the unburned Δv comes back. Between the two burns she is committed. The Stations chart (**Tactical → Fleet in orbit**) draws every order still in flight in the ship’s own colour: a dashed transfer, a dot at each burn left to make and a dotted ring for the orbit she will hold.

An order can be aimed on that chart. With a ship under your flag in hand, right-click the chart: a ship or a station of the ring drafts a rendezvous with it, and open space drafts the orbit through that point, read in the plane the fleet flies in and kept inside the altitudes the slider allows. **Point on the chart** at Helm does the same for the next click, for a screen with one button, and opens the chart if a hull is up close. On a phone the sheet steps aside until you have pointed. **Esc** cancels. An aim only drafts. Nothing is ordered until **Give order**. While her Helm is open the chart draws the draft in white over the fleet’s markers: the dashed transfer, **1** and **2** at the two burns and a dotted ring for the orbit she would hold. It follows the slider and the list as you change them and goes when the order is given or Helm closes. With the orbits edge-on a point names no orbit, and a line says to tilt the chart. A ship or a station can still be pointed at.

Ordered ships move only while the flight clock runs. The order card offers **Run to first burn** while she waits and **Run to second burn** while she coasts. It starts the clock if it is held, speeds it up to as much as a day a second for a wait of days, slows it on the way in and hands it back a few seconds past the burn: at your own pace, and held again if it was held. A day’s wait takes about twelve seconds. Select the button again to stop, or pick a time scale yourself to take over. The run also ends when you leave the page or put the tab away, so the flight never races while you are gone. The button is locked, with the reason, while a course preview plays or while Aurora’s course plan is open in flight. If Aurora has a course plotted and not yet executed, a line under the button warns that starting the clock drops it. The whole fleet shares this clock, so Aurora’s own flight advances with it. The **Orders** tab has the same run for the fleet: **Run to *vessel*’s burn** goes to the next burn any hull has to make. The run keeps its own time between frames, so a slow frame does not carry the clock past the burn. **Fleet chart**, at the top of the Orders tab, opens the chart of Earth orbit with every order in flight drawn on it. The vessel in hand stays in hand there, so her order card, her readings and the clock run go on working while the chart shows her flying the transfer. Her order card has the same switch, **Watch on the fleet chart**, and both turn into the way back to the hull up close.

**Tactical** is open on every hull in orbit. On a ship under your flag it lists the nearest contacts with their ranges. On any other hull, hostile or allied, it lists which of your ships can reach her, soonest first, with the arrival time and the Δv, or the reason a ship cannot go. Either line opens the Helm of the ship that would fly, with the rendezvous drafted and nothing ordered yet. **Form the fleet on her** below the list orders every ship under your flag that can go to meet the hull on screen (a ship that already has that order is not asked again, and her line says she is ordered or under way), then opens the Orders log, where each order can be withdrawn until its first burn. Ships sent to one hull arrive in a line astern of her, 4.5 km apart, each in her own place.

Two ships on one orbit have no window to wait for, so a rendezvous along an orbit is flown as a **phasing orbit**: she burns at once, flies whole laps of an ellipse that is a little shorter or longer than the orbit, and burns again where she started, now astern of the ship she was sent to. The book takes the plan that arrives first among those that stay between 0.62 and 2.2 ring radii and that her reserve can pay for, eight laps at most. More laps cost less, and of two plans that arrive in the same second the cheaper one flies. The two ships must truly share the orbit: one was sent to the other, or both called at the ring. An orbit within about 40 km of the target's that is not the same orbit turns at nearly the same rate, so the window to cross is months away and the order is refused. Change orbit first. The same manoeuvre moves a ship from one station of the ring to the next, and lets a waiting rendezvous follow a ship that comes onto her own orbit.

**Port** on a ship under your flag lists the eight stations of the ring, soonest first. A line drafts a rendezvous with that station at her Helm, and the stations are in the Helm's own list of things to meet. She arrives astern of the station, each hull in her own place in the line. Alongside, **Take on reaction mass** makes her orbit reserve whole again, so the Δv that orders spend is no longer gone for the flight. A ship is alongside by where she lies, astern of a station on the ring's own orbit, so an order given and withdrawn there does not take the station away. She can fill her reserve while she waits on her next order. The Δv that order sets aside is not refilled.

Wayfarer is the fleet's tender, and the other way to fill a reserve. A ship in company with her takes back what she has burned, and it comes off Wayfarer's own reserve, km/s for km/s. That rate is a rule of the game, not of rocketry: a 630 m tender could not fill a battleship. Either ship may fly the rendezvous. Port on the ship lists **Fleet tender** with the time and Δv for Wayfarer to come to her, and that line drafts the order at Wayfarer's Helm. In company, the ship's Port offers **Take on reaction mass** and Wayfarer's offers **Give reaction mass** for each ship with her. Δv set aside for a burn the ship has yet to make is not refilled, and nothing passes while either ship is between burns. Wayfarer fills her own reserve at a station of the ring. Meeting any other ship gives none.

**Tactical** also shows what a hull gives away. Every hull has a heat signature and a signals posture. A ship under way is seen at 80,000 km, the **Passive** ring of the orbit chart, so in orbit only the world itself hides her. A lit drive is seen much farther, by its thrust: 980,000 km for a frigate at 0.95 g. Each burn of an order lights her. The plume goes out with the drive, and her radiators then fade from 240,000 km and need about 45 minutes to go cold. Under **Emissions**, a ship under your flag can be ordered **Silent** (radiators shut, nothing sent), **Link** (fleet link and transponder, heard to 9,000 km) or **Radar** (finds a cold, silent frigate at 30,000 km, and is heard to 90,000 km). A silent hull is seen by her length: a 700 m frigate at 9,000 km, a battleship at about 38,000 km. She cannot shut her radiators while they are warm, and on a hull as long as Ton-Emora silence hides nothing. The order takes effect at once and stands until the next. Allies keep their link up. A hostile hull lies silent.

The readings below the order say how far her heat is seen, how far her signals are heard and whether a hostile hull holds her: by radar, by her signals or by her heat, in that order of firmness. The world blocks every sensor, so a ship behind Earth is held by nobody. A hostile contact in the list of nearest contacts carries the fleet’s track on her, or **no track**. Select the hostile hull to see the fleet’s track and which of your ships she holds.

**Helm** forecasts what an order gives away. Under each burn of a quote, and on the card of a standing order, a line says whether a hostile hull will see it: **unseen**, **seen by** the hull that finds her while her drive is lit or her radiators are still warm, or that a hull **holds her already**, or will **anyway** by then, whatever she does. The forecast flies every hull forward along her own track, so a burn made behind Earth is seen when she comes round still hot. It assumes each ship keeps the emissions she has now.

**On the chart** switches **Heat** and **Signals** on for the fleet chart, and opens the chart if a hull is up close. Heat draws a glow around every hull, brighter while she is hot, and the reach of your ships and the other side’s where it fits the chart: dotted when cold, solid and filled while hot. A ship under way or burning is seen past the edge of the chart, so she has the glow alone. Order her **Silent** and her ring appears. Signals draws a dashed ring for a link and a solid one for a radar. A dashed red line runs from a hostile hull to each of your ships she holds, a dotted line from your ship to the hostile contact she holds, and a tag in the hull’s name plate names the source. Where a crowded ring leaves no room for a name, a pip in the tag’s colour stays on the marker. The hull in hand is drawn in full and the others stand back. The switches are saved in this browser. `/vessel` and `/admiral` draw them, and `/ship` does not.

When a hull you are not looking at makes her first burn, completes her order or plans her rendezvous again, a green line under the stations says so for fourteen seconds. A ship that is stood down is always reported. Select the line to open her Helm. A line also reports a track won or lost: a hostile hull that finds one of your ships, a ship that slips out of her sight, and the fleet’s own hold on a hostile hull. That line opens Tactical. With the clock faster than 600×, ships round the world every few seconds and tracks are not reported. A course preview shows the fleet at the previewed hour, and nothing it shows is reported. Every line is also kept in **Signals**, the third tab of the fleet list beside **Vessels** and **Orders**: the last forty of the flight, newest first, each with its time. Select one to open the same station its line would. An amber edge marks a hostile hull that holds one of your ships. Every Earth view draws the ordered ship at her new position: the flight scene, the tactical ring, the fleet observer and the battle map.

Orders are saved in this browser beside the flight. **Reset flight** at Helm clears them. Orders belong to one flight: a tab still showing an older flight keeps its own orders and never overwrites the new flight’s. A save that cannot be read is dropped whole, and the fleet returns to its charted orbits.

| Key | Action |
| --- | --- |
| **1** to **5** | Open Helm, Tactical, Flight ops, Systems or Port |
| **[** and **]** | Select the previous or next vessel. On other layouts, the two keys right of **P** |
| **V** | Open the vessel roster |
| **O** | Open the orders log |
| **Esc** | Close the open sheet, then return to Aurora |

The orbit model lives in `src/lib/vessel/track.ts` and `orders.ts`, and `order-save.ts` checks a save before the book flies it. Every sensor and weapon range and every hull’s drive is in one table, `src/lib/flight/ranges.ts`, which `/ship`, `/vessel`, Living Sol and the threat board share. `ranges.test.ts` fails when a range is written anywhere else. Heat, signals and who holds whom are in `src/lib/vessel/signature.ts`, placed on the fleet by `src/engine/vessel-signature.ts`, which also draws them. The roster, authority and station readiness are in `src/engine/vessel-roster.ts`. `fleetPositions` in `src/engine/capitals.ts` asks the order book first, through `src/engine/vessel-orders.ts`, which is why every view agrees. The same file hands the charts the path left to fly. Between burns a hull is on no circle, so `fleetPositions` marks her `live` and gives her next period of flight as `orbit.points` for the charts to draw. The column is `src/components/ship/VesselCommand.tsx` and the plan plot is `OrderPlot.tsx` beside it. `/admiral` mounts the same column beside its chart, described under **Commanding the fleet on `/admiral`**. `/ship` keeps its own controls. The draft a Helm is composing is held in `src/lib/vessel/draft.ts`, which also turns a chart aim into an order. `draftCourse` in `src/engine/vessel-orders.ts` hands it to the chart, `orbitAt` on the chart frame in `src/engine/ship-local.ts` reads the orbit through a point, and `src/engine/ship-view.ts` reports the aim to the deck. `planeAt` on the same frame gives that point as a place, and `clear` is the part of the chart its stylesheet leaves unfaded: the stylesheet names each fade `--fade-left` and so on, and the view reads them. The frame says how far each hull is `behind` the world, from `chartDepth` in `ship-solar.ts`, which measures along the camera's own line of sight. `capitalMarkers` in `src/engine/capital-markers.ts` draws the hulls under the chart, thin by a constant blend where they are behind, from `makeCapital` where `detailed` finds room and budget for a model and from a symbol otherwise. `rangeScale` and `rangeProbe` in `src/engine/admiral-mark.ts` use it for the Admiral’s range rings and the range line. The Admiral’s ruler is `src/engine/admiral-zoom.ts`: `seamless` is true where the chart can pick up at the range the flight scene ends on, and `chartZoom` in `src/engine/ship-zoom.ts` is the ruler below the station fit.

### Commanding Aurora on `/admiral`

Open **Admiral** from the bridge menu. The gold pennant marks your flagship, UES Aurora. When following another ship or craft, select the gold flag to return to Aurora.

Drag to orbit and pinch to zoom. The bottom controls open one panel at a time. Tap the active button again to close it. **Focus view** in the upper right hides the controls. Tap it again or press **F** to bring them back.

- **Fleet** shows the ships you command. Tap the vessel name at the top left to browse the full roster.
- **Bridge** opens Helm and the other four stations for the selected vessel.
- **Course** on a phone opens Aurora’s flight plan. On a wide screen select the route at bottom left. Choose a destination, preview the trip or execute the course. The clock at the top can pause or resume a preview or flight with the plan closed.
- **Manage** opens the sites, cargo jobs and stations of the world Aurora circles. See [local work](AURORA-SYSTEMS.md#local-work).
- **View** holds the camera angles, scene layers and the Tactical and Navigation switches. Turn both switches off for a clear view of traffic around the yard.
- **Operations** says what to do next, what is under way and what can be started: a course, cargo, fabrication, station jobs, fleet orders or battle stations. **Aurora** at its foot has her stores, **Decks** and **Flight deck**.

Click a ship, airborne fighter, shuttle or live round to follow it at your current zoom and camera angle. Double-click the model, track or entry in **Contacts** for a close-up. The list stays open after a single click so you can switch between contacts. You can also use the focus icon beside the followed name to zoom in. The selected hull stays centered as you zoom out and back, with its model enlarged for visibility at long range. If a battle contact disappears, the camera follows Aurora or a surviving contact.

For fine zoom, pinch, turn the wheel or drag the ruler on the right. Move up to see the hull more closely and down to see the wider system. With the ruler focused, the up and down arrow keys follow the same direction. Short ticks divide the space between named distances. **+** and **−** move one small step at a time. Open the range readout below the ruler to jump to any named level. The arrow beside the readout advances to the next major view. In Battle the ruler runs across the bottom. **Formation** shows the local group at 4 km. **Battle** fits the live contacts around the selected ship. **Sector** pulls back to 32 km, the edge of the 3D battlefield. **Approach** and **Theater** keep the flight scene to scale out to 512 km. If two levels coincide, the ruler shows one tick. Between two named levels the readout keeps the name of the nearer one, so every notch reads as a place and a range: **Sector · 42 km**, **Vicinity · 1,410 km**.

**Going back.** After a jump the range readout has a second arrow at its left: it returns to the view you had, and **Backspace** does the same. A jump is one of the smart views, a level from the list, a drag of the ruler, a camera angle, another ship or world, or a new centre for the Local grid. The zoom, the angle you turned by hand, the ship you followed, the world and the grid’s centre all come back. The clock, the orders and the plotted course are left as they are. Hold the pointer on the arrow to read where it leads: **Back to Aurora · Orbit · 27,121 km**. Up to twelve views are kept, one behind the other, and the arrow is gone when there is nothing to go back to. The wheel, a pinch, **+** and **−** make no entry, since they never lose your place. Opening or closing a battle clears the list. Closing the threat map returns to the view it was opened from in the same way. `src/engine/view-history.ts` decides which views are kept, and `keepView` in `ship-view.ts` saves one and takes it up again on the ruler of its own ship and world.

Inside a station ring the ruler runs on without a break. One notch past **Theater** the orbital chart takes over at almost the same range, centred on the ship you follow, and seven even notches of open space lead out to **Vicinity**. Only the markings change at that notch, not the scale. In a close-up the hulls are drawn larger and each label gives the range from her. Zoom out through **Quadrant** to **Stations**, where the whole ring fits, or click another ship to centre the close-up on it. A small world whose ring is too tight for a named close-up still closes in the same way, from **Stations** down to where its flight scene ends. Away from a ring the next step after the flight scene goes straight to the nearest chart that includes the flagship. From there you can zoom through the local system and planets. From Outer Sol the arrow returns to Aurora. Transfer appears for long courses between the local system and inner solar scales. Choose **View** for Top down, Angled, Side and Chase.

The ring on the orbital chart marks the range in the readout. Worlds past it stay on the chart in the space around the ring, each on its true bearing with its distance and whether it is closing or opening: **Venus · 0.63 AU · OPENING 13.1 KM/S**. A world too far out to fit waits at the edge of the screen, and an arrow points on towards it. The solar scales do the same with the outer planets.

Use **Tactical** (**T**) and **Navigation** (**N**) separately or together at any distance. Each switch changes only the markings. Your zoom, viewing angle and follow target stay put. Until you touch a switch, the overlays adapt to zoom. Your first toggle locks in the pair of settings across zoom levels and ship changes, including the return to Aurora. Use the range readout to jump to **Stations** or **Battle**.

**Operations → Battle stations** opens at the camera angle you already have. Hiding Battle keeps the exercise running. Use the clock to pause it. Hold **Shift** and drag, or hold **Shift** with the arrow keys, to move across the battlefield at any camera angle. The view slides over the plane that **Top down** looks straight at and keeps its height, tilt and zoom. **Top down** also pans with the arrow keys alone, WASD, Alt-drag, the middle mouse button, one finger or the screen edges. A drag without Shift selects a group there. Press Shift before you let go to add the group to the selection. Click or drag the minimap to look across the battlefield. Its outline shows the area in view. You can pan and zoom while the simulation is paused. The selected contact stays selected as you move the camera. Press **F**, use **Follow** on the minimap, or click a contact to resume following at the current zoom. **Angled** and **Side** keep the place you panned to. **Chase** returns to the contact.

Near the hull, Tactical shows a compass and local contacts while Navigation shows bearings to worlds, stations and your destination. Farther out, Tactical adds weapon ranges and traffic to the orbital chart.

At a world the compass on `/admiral` carries the fleet there, each ship outside the ring on her bearing with her range. Once Aurora is farther out than **Stations** shows, the ships she left behind drop off and the worlds take their place: her destination in gold, the world she sailed from, the Sun and the nearest planets, five of them on a wide screen and two on a phone. A planet that would share another mark’s place is left out. Ships still close to her keep their marks. Follow one of them and the ring marks Aurora too, in gold. Select her to go back to her. Aurora has no mark on her own ring. `openContacts` in `ship-navigation.ts` picks the worlds, and `atWorld` in `ship-local.ts` says when she is away from one.

On the orbital chart Tactical is a plot to read at a glance:

- **Range rings.** Dotted rings at 1, 2 and 5 of every decade surround the ship the chart is about, each with its figure, in the plane the fleet circles in. They grow with the zoom and new ones fade in near her, so open space reads as a distance at every notch. Any close-up draws them, with or without Tactical.
- **Range and bearing.** Rest the mouse on the chart for a line from her to the pointer, with the range and the ecliptic bearing. On a hull or a station the line ends on it and the range is exact. Over open space the point is taken in the fleet’s plane.
- **Whose ship.** A whole ring marks a ship under your flag, a broken ring anyone else, and the red corners of a diamond a hostile hull.
- **Her own hull.** Inside her ring each ship is drawn from her own model, the one the encyclopedia shows, bow along her course: the Jung line, the frigates, the battle platform and the rest. Karuzara is drawn as her rock alone. A marker too small to show a model keeps a plain symbol, and so does a hull whose model is still being built: one is built each frame. A phone builds only the few models it can afford and keeps symbols for the others on a crowded ring.
- **Where she is.** Every ship is drawn at her true position, the one the chart is about included, so a ship in low orbit crosses the disc of her world and a docked ship covers her station. A freighter or shuttle on a call stands on the station’s mark, and her name says what she is doing. Zoom in to see them apart. The charts on `/ship` still set Aurora’s marker clear of a world, with a line back to her position.
- **Behind the world.** A hull on the far side of the world, with the world between her and the eye, is drawn thin: the world shows through her model, and her ring and her name keep half their ink. She thins as her marker crosses the limb and is whole again when she comes round. She can still be picked.
- **The edge of the chart.** A hull leaving the chart shrinks away at its edge, so none is left standing over the controls beyond it. Names, range figures and the pointer to an off-chart world keep to the part of the chart that is clear to read, inside the bands where it fades under the instruments. The Local grid runs under the header and the dock, so there they keep between the two. The stylesheet sets the bands as `--fade-top` and `--fade-bottom`, which are registered as lengths: the chart reads them in pixels.
- **Names in order.** Every marker is placed before any name. Names then go to the ship in hand, your own ships, the other side and the rest, nearest first, so a crowded ring drops the names that matter least. A heat or signal tag rides inside its hull’s name plate.

Switch **Navigation** off to leave the plot alone on the chart: the fleet, the tags, the rings and the range line. When the fleet is too small to resolve, use the green bearings and distance labels to pick nearby contacts. During a live **Battle**, the battle tracks take their place. The exercise keeps running across all distances.

### Commanding the fleet on `/admiral`

**Fleet** opens **Your command** on both desktop and mobile. Each row gives the ship’s current task, altitude and remaining Δv. An amber edge marks a ship waiting for her first burn and a cyan edge marks one between burns. Select a row to follow her at your current zoom.

**Vessels** (**V**) opens the roster. **Orders** (**O**) shows the orders log and **Signals** what the fleet has reported. When a ship has a burn coming up, **Run to *vessel*’s burn** below the rows advances the clock to it. The station keys and roster shortcuts from **Commanding vessels on `/vessel`** work here too.

Reports do not cover the view here. A burn made, an order completed or a ship stood down takes the line under the ship’s name for fourteen seconds, and a number on **Fleet** counts the ones you have not read. A track won or lost goes straight to **Signals** and shows only as a dot on **Fleet**. Opening **Signals** clears both.

For a ship that takes orders, right-click a destination on the chart or open **Bridge → Helm** and aim by touch. Check the quote and the white draft on the chart, then choose **Give order**. Select **Run to her burn** to watch her fly it.

### Flying Aurora to a ship or a station on `/admiral`

Aurora can fly to any ship round Earth and to any station there: the numbered berths of the Meridian ring, the yard, and the named stations of the outer ring. You can point at where, or plot it as you plot a course to another world.

- **From the chart.** With Aurora in hand, right-click a ship or a numbered station. Helm opens with a **Fly to** card.
- **From a ship’s card.** Select another vessel and choose **Bridge → Helm → Fly Aurora to her**. The chart stays as it is.
- **From the helm.** Open the helm (**H**) and click a ship or a station in the view. See **Taking the helm** below.
- **From Plot course.** **Bridge → Helm → Plot course** lists them under the worlds, as **Stations · Earth orbit** and **Ships · Earth orbit**, each with its travel time and the fuel it burns. **All**, **Stations**, **Ships** and **Mining** filter the list. A row that takes more than one run reads **2 legs**. While a course is being plotted, a click on a ship or a station on the chart picks it too.

The card quotes the flight before she moves: when the burn starts, what it burns in km/s and in kg of fuel, and when she is there. **Fly to *name*** commits it and **Put the flight away** drops it. The quote is taken again every few seconds while the card is open, since both ships keep moving. The card says why when there is no flight: she is already under way, her shuttles are out, the tank cannot pay for it, or the ship named is in the middle of a burn of her own.

The flight is powered all the way, at up to 1 G: a burn, a turn, and a burn to stop. Earth is in the way of about half of all runs. Then the card reads **2 legs round Earth** (up to four), and she flies round in straight runs with a short stop to turn between them. A later start is the other answer, and the card then gives the wait and reads **Earth is in the way until then**.

Under way her status reads **Bound for *name*** with the phase and the time left. On the chart a cyan dashed line is her course, an amber diamond marks where the leg ends (**Turn**, **Meet *name*** or **Dock fix**), and a dotted amber arc is the way her target still has to come, ringed where the target is now. **Pause** and the time scale work as on any flight.

At a station she docks: the berth, **Refuel** and **Plot next course** are there as after any arrival. At a ship she takes station astern of her on the same orbit, three of that ship’s lengths back and never nearer than 5 km, and stays. Her status reads **Astern of *name*** and **In company with *name* · *n* km astern**, and the console gives the orbit she now holds. She has no berth there, so freight and the dock wait for a station. If the ship is ordered away, Aurora holds the orbit alone. From either place she can be sent on to another ship or station, or plot a course to another world.

A flight under way, and company kept with a ship, survive a reload. The save holds each leg’s start, departure and end, and the planner solves the same legs again on the way back in.

A plotted ship or station is a planned course like any other. The clock is held, the console reads **Planned course · Earth → *name*** with the whole flight’s travel time, arrival, Δv and fuel left, and **Drive thrust** plots it again at another setting. **Long coast** is for transfers between worlds and is switched off. **Preview** runs the playhead through every leg to the end, and **Execute course** flies it. The place she is at now is left out of the list, and nothing is offered while she is under way.

In **Navigation** the orbital chart is the chart of such a flight. **Course** fits it there and does not open the course lens, which charts a transfer from one world’s dock to another’s. Every leg is drawn as one track, each leg’s end has its diamond (**Turn**, then **Meet *name***, **Off *name*** for a station she stands off, or **Dock fix**), and the name of the end is inked over the hulls round it. The card beside the chart names the ship or station, says how far off it is now and gives the flight’s time, arrival and fuel.

What she comes to rest beside is there to be seen. A ship inside 60 km, or inside five of her own lengths, is drawn with her own model at her true size and range, bow along her own track; the nearest is the one shown. A station she has no berth at is drawn the same way inside 40 km. When she arrives, in a flight or at the end of a preview, the view pulls back once until both are in the frame, unless a chart or a wider view shows them already. A reload does not move the view.

She stands off a named station 3 km astern of it on its own circle. Her status reads **Off *name*** and **Standing off *name* · 3.0 km**. The yard is the berth she started from: she goes back into it, and a transfer to another world leaves from it as before.

`Navigation.plot` in `src/engine/guidance.ts` plots a passage in the planner that plans transfers. The session hands it `passageOffers()`, one offer for every ship and station with the order to fly there or the reason there is none. The workers solve the selected flight first, then one fills in the worlds and the others the passages (`src/lib/flight/solve.ts`); results are kept apart in `flights`, and `passagesInReach` in `reach.ts` ranks them for the list. `flightLegs` in `ship-tracks.ts` gives the chart every leg of the flight plotted or flown. `src/engine/ship-company.ts` finds the hull and the station in sight, and `ship-view.ts` draws them in the frame the docked station is drawn in.

`src/lib/flight/passage.ts` plans it. `sketch` judges a run from its two burns alone, without touching the ephemeris: the thrust it needs and how near the world it passes. `planPassage` searches flight lengths from ten minutes to two hours with it, confirms the first that fits with the real solver (`interceptArcs`), and otherwise steps back round the target’s own circle or waits on hers, whichever arrives first. `ShipSession.quotePassage` and `flyTo` name the target (`fleet/<hull>` or `station/<host>/<slot>`), `FlightSimulation.embark` flies the legs, and `ship-save.ts` keeps them. `ship-passage.test.ts` flies every case through the deck’s own clock.

### Taking the helm on `/admiral`

Aurora can be flown by hand. **Helm** at the lower left of the main view opens it, and so do **H** and **Bridge → Take the helm**. It is a card over the view, not a board: the chart stays in the middle and draws what the helm does.

- **Cast off.** At a berth, or in company with a ship, the card has one button. It lets go with a push of 3 m/s, starts the clock and leaves her coasting on the orbit she was on. A course plotted from the berth and not yet flown is put away. The holds are those of any departure: shuttles out, aircraft still to recover, a battle on the clock, a preview running.
- **Six burns.** **Prograde** and **Retrograde** (**W**, **S**) raise and lower the far side of the orbit. **Radial in** and **Radial out** (**A**, **D**) turn it within its plane. **Normal** and **Anti-normal** (**Q**, **E**) tilt it. A burn lasts as long as its key or button is held. **Latch** keeps it lit until **Cut** (**X**). The bow comes round first, and the card reads **Coming about** until the drive lights.
- **Throttle.** **Trim** is 0.02 g, for the last metres a second. **Cruise** is 0.2 g and **Full** 1 g.
- **Readings.** Altitude, speed, Δv left, the low and the high point of the orbit and the time once round it. The line above them is the verdict: **Orbit holds**, **Falls to Earth in 24 min** or **Leaves Earth for the Sun in 3.7 d**.
- **Esc** cuts the drive, then drops the target, then closes the helm.

The helm flies on the voyage clock. **Space** holds it and a held clock burns nothing: the card reads **Drive set** and offers **Resume**. While the drive is lit the clock runs at ten times at most, whatever the rate is set to, and goes back to that rate when the drive is cut. When the way ahead ends on the ground the clock leaves at least ten seconds of your own time before she strikes. Closing the helm, opening a board, and leaving the tab or the window all cut the drive. A burn is not saved: a flight reloaded mid-burn comes back coasting.

**The way ahead on the chart.** On the orbital chart (**Orbit** and **Local** on the ruler) her course is drawn from where she is, under the gravity of every world, and it moves as she burns. **Chart** on the card opens that chart from a close-up.

- A whole **cyan** loop is an orbit that holds. Diamonds mark its **Low point** and **High point** with the altitude and the time until she is there. An orbit as good as round has neither.
- A dashed **red** path falls to the world and ends on a cross, **Impact**, with the time left.
- A dashed **amber** path leaves the world’s hold. A double ring marks where, and names the world she passes on to.
- An arrow at her marker shows where the drive pushes: amber while it burns, grey and dashed while she comes about or the clock is held.

Gravity is not a drawing. She coasts and burns under the same many-body pull that plans her transfers (`Propagator`), so a prograde burn at the low point raises the high point, a retrograde one drops it into the air, and enough of either lets go of Earth.

**A target.** Click any ship or station in the view, or choose it under **Target**. The chart brackets it and draws a line to it, and the card gives the range and how fast it closes or opens.

- **Fly to *name*** hands her to the flight computer: the powered flight of the section above, with its time and Δv quoted on the button. It is offered from a berth and from free flight alike.
- **Dock at *name*** takes its place for a station she has been flown close to: inside 40 km and slower than 80 m/s past it. She flies the last of the way herself and takes the berth. The yard she has just left is in reach at once.
- **Plot a course to *world*** takes its place for a ship or a station of another world, with that ship as the last of the way. The course is the planner’s own and is drawn dashed on the chart as any plotted course is. Plotted, the button reads **Fly the course to *world*** with the time and the Δv. **Navigate** on the card of a ship within the helm’s reach opens the helm with her as the target. Farther off it opens the course planner as before.

**Everything within a million km.** The helm looks 1,000,000 km round her (`HELM_HORIZON_KM` in `src/lib/flight/nav-plot.ts`), whichever world a ship circles. From Earth orbit that takes in the Moon and everything about it.

- **Target** lists all of it, nearest first, each with its range: **Ships** and **Stations** of her own world, then a heading for each world beyond, such as **Around the Moon**. The first line counts what is in reach.
- **1M km** on the card takes the chart out to the whole of that reach. A dashed ring, **Helm horizon**, is its edge.
- At that width a world’s ships fall on one point. They share one mark, a ring about a dot, named **Moon · 8 in reach**. Click it to pick the nearest, or pick from the list. A ship or station the chart has no marker of its own for gets a small diamond or square in its own colour.

**The course before it is flown.** With a target of her own world picked, the flight the helm would fly is drawn at once as a dashed **green** line from her to where the target will be: a cross marks where the drive is lit if she waits on her orbit first, and a ring marks **Arrive** with the time. Nothing is committed until **Fly to *name*** is chosen. Pick another target and the line follows.

**How the target lies to her.** The card lists the figures and the chart draws each one in the same ink.

- **Planes** is the angle between her orbit and the target’s. A dashed **violet** line through the world is where the two planes cross, with a wedge at each end that points the way the target goes through hers, and the target’s own circle is drawn dashed in amber.
- **Off her plane** is how far the target stands above (+) or below (−) the plane of her orbit. A dotted line drops from it to the place in her plane under it.
- **Nearest** is the least distance the two come to if nothing is done, and when: two **yellow** rings joined by a line, one where she is then and one where the target is. In hand it follows the way ahead as she burns.
- For one of another world the card gives the world it circles and how many degrees above or below her plane it lies.

The lines are drawn where the chart is close enough to tell them apart. Farther out only the bracket, the line of sight and the range stay.

**Perspectives.** **View** on the card turns the main view without leaving the helm: **Above** looks straight down on the orbits, **Tilted** is the usual angle, and **Edge-on** looks along the plane, where a tilt between two orbits shows as an open angle.

Under way to a target the card reads **On course** and only reports. She answers the helm again when she arrives, and the card stays up to cast off again.

On a phone the helm is a sheet above the dock with the burns in two rows. **Readings** unfolds the figures. The followed ship is the middle of the chart, and with a target picked the sheet reaches up over her. Drop the target to see her again.

`src/lib/flight/nav-plot.ts` holds the geometry: `planeGap`, `heightAbove`, `closestApproach` and the horizon. `ShipSession.navContacts` lists what is in reach, `helmTarget` reads one of them, `navLines` takes the lines to it, and `helmInk` hands the chart all of it as `NavInk` (`src/engine/helm-chart.ts`).

`src/lib/flight/hand-helm.ts` holds the helm’s rules: the burn frame, `flyHand`, which burns and coasts in one step, `orbitOf` for the readings and `predictPath` for the way ahead and its marks. `FlightSimulation.castOff` and `setBurn` in `simulation.ts` are the two orders, and `sync` flies them. `ShipSession` adds the holds, `helmPicture` (the path, taken again as she burns and kept while she coasts), `helmTarget`, `dock` and the clock’s two limits in `helmRate`. `src/engine/helm-chart.ts` draws the path, the marks, the target and the thrust arrow on the frame `drawLocal` hands it. The card is `src/components/ship/HelmHud.tsx`. `hand-helm.test.ts` and `ship-helm.test.ts` fly every case on the deck’s own clock.

### Fleet orders on `/admiral`

Open **Operations → Fleet orders** to assemble Aurora and Vigil without starting a fight. The panel lists the four squadrons and the deployed Petrels. Launch more with **Squadron**, a squadron's own **Launch** or **Flight**, or **Shuttle**. Select a squadron to give all her fighters one order, or open her to pick a single fighter. Use the crosshair next to a unit to follow it. Closing the panel keeps the formation flying. The play button beside the clock pauses or resumes the fleet and voyage together. Choose **Stand down** once the wing is aboard to end local manoeuvres and restore the voyage clock. The ships keep their actual positions, velocities and remaining Δv. Vigil continues to coast while Aurora is away.

A **Move**, **Coast** or combat burn on Aurora takes over from navigation. The former transfer ends and Aurora leaves her berth if docked. Choose **Coast** during a move to keep the velocity gained so far, or let the pilots complete the braking burn. **Plot course** uses the current orbit and tank. Opening **Orders** or steering Vigil, a fighter or a Petrel leaves Aurora on her existing course.

Right-click in any local perspective to order a move. **Fit fleet** frames the formation from above. In **Top down**, drag a box around friendly ships, fighters and shuttles. Shift-click or tap a roster entry to toggle individual units. **All**, **Ships**, **Fighters** and **Shuttles** replace the group. Unarmed Petrels accept movement and coast orders. Deselect them before issuing an attack. Green brackets show who will take orders. The camera can keep following a different contact. Pause to plan, then resume to fly the manoeuvre. Orders continue while you pan, change perspective or zoom out to the charts.

- **Right-click space** to move. On the orbital chart the order is a real transfer: at most two burns with a coast between them, solved under the gravity of the whole system. In the flight scene the point lies on the plane through the camera focus. The largest hull takes that position. **Screen** sends fighters ahead on the flanks and places Petrels behind the ships. Each craft uses its own acceleration and speed. **Line** spreads the group abreast and times the move to the slowest member. Pick the formation before issuing the move.
- **Right-click a hostile ship or fighter** to attack. A ship flies to 3,000 km off her and matches her speed. Fighters close to gun range. Aurora uses its own magazines and launcher cooldowns. Groups can engage separate targets. When a target is destroyed its attackers return to Auto.
- Every order is priced before it is given: the time to arrival, the Δv it takes, the Δv left, and for an attack the speed left against her on arrival. Rest the mouse on the button or on the chart to see it. On touch screens, open **Orders**, choose the group, tap **Move** or **Attack**, then tap the map: the first tap gives the price and a second tap in the same place gives the order. Use the × or Escape to cancel a pending pick.
- **Easy** plans for the least Δv and **Hard** for the least time. An order that cannot be flown says why, and none of it is given.
- **Coast** cuts thrust. The orbital chart draws the path ahead of the ship. In the flight scene it plots 30 seconds of drift, and the roster shows how far gravity takes each coasting craft from a straight path in that time. **Hold** is one burn into a round orbit where she is, **Form up** joins the flagship and keeps station on her, and **Break off** burns away, behind the world if she can. **Auto** hands the group back to its pilots. Aurora retains point defence and manual weapon controls.

Use **Recall selected** for the selected deck craft, a squadron's **Recall** for all of her, **Recall all** for both groups or **Recall** by the followed craft. Return orders cancel earlier tasks. The pilot clears the carrier, matches Aurora’s motion, then descends at its own berth. A low landing reserve triggers an automatic return, as does the end of combat. Landing preserves damage and remaining Δv. If a craft has too little propellant for another sortie, use **Flight deck → Refuel deck craft** at berth once operations have finished. A new exercise retains fuel already spent by the wing.

The roster gives remaining Δv in m/s. A move shows the planned burn cost and time to arrival, including launch delay and braking. The dashed curve shows the plan. Starting **Battle** brings the same units, fuel and orders into combat. The roster also gives the Δv it takes to leave the world she circles, and the price of an order warns when too little would be left for that. Open **Orders** after a successful defence to resume command of the surviving patrol. If anyone lacks the planned Δv, the whole group keeps its previous orders. Split the group or pick a closer point. Corrections, station keeping and evasive burns can change the final cost.

Open the gravity readout in **Orders** for the selected ship’s altitude, speed and orbital period. Select a contact and click its Δv readout for the current orbit and fuel reserve. The orbit shows the path around the dominant body if thrust stops now. The simulation includes the gravity of the full system. Each ship, fighter, shuttle and round receives gravity at its own position. Thrust spends Δv, including braking and station keeping. Gravity is free.

### Inspecting models on `/encyclopedia`

The encyclopedia has its own guide: [ENCYCLOPEDIA.md](ENCYCLOPEDIA.md).

Open **Encyclopedia** from the main menu, the flight deck or a followed ship. Search by name, class, world or faction and filter by category. On phones, tap **Browse** to open the index. Each selection has its own link, such as `/encyclopedia?object=avendahl`. Use **Follow in Vessel** on a ship in orbit to switch to its flight camera.

Drag to orbit and use the wheel, pinch or zoom controls to inspect a model. Ships have detail views, scale comparisons and weapon playback where fitted. Stations include approach previews for each berth. The catalog is independent of the live voyage. Docking assignments, hangar refits and other orders remain on the bridge.

### Battles at true distances

A battle on `/admiral` or `/vessel` is fought on the orbits the ships are really on, at true size and under the gravity of the whole system. Pressing **Battle** moves nobody. Raiders fly in from a real orbit or pass: **Inbound** from 95,000 km out, **Flyby**, **High orbit**, **Low orbit** or **Far side**. The exercise on `/vessel` is a single close pass that starts 6,000 km out. An intercept opens where the target's last fix has her. The ranges, drives and weapon figures are Starhood's own, because nothing published gives any. They are all in `src/lib/flight/ranges.ts`, so the rings of the orbital chart are the ranges the battle is fought with.

**Seeing.** A ship under way shows by her heat at 80,000 km and a lit drive much farther. A silent one shows at 9,000 km for a 700 m frigate. Heat gives a direction first, and the range is worked out as that direction changes or a second ship sees her too. Radar gives the range at once, to 30,000 km for a frigate, and is heard at 90,000 km. A contact is a bearing, then a track, then a solution, and the chart draws how far off she may be. A slug needs her placed within 5 km, a torpedo 800 km and a missile 1,500 km. Contacts are shared only between ships that can reach each other, straight or through another ship.

**The world in the way.** Earth and its air hide what is behind them from heat, radar and radio, and stop rounds. So does every other world, down to Ceres, which holds a battle about it out to 220,000 km. The chart shades the part the ship you follow cannot see, and marks when a contact goes behind Earth and comes out again. The radars at Kourou, Malindi and Kwajalein turn with the globe. Each sees to 45,000 km, down to 10° above its horizon, and Kourou and Kwajalein have six missiles each. Mars has Syrtis and Tharsis, and the Moon has Tranquillity. The places are real. Putting a radar there is Starhood's choice.

**Shooting.** Railguns reach 36,000 km and take 100 seconds to do it, so a ship that burns is hard to hit from far off. Torpedoes reach 190,000 km and missiles 450,000 km. A weapon button gives the flight time to the target, or the reason it cannot fire. Inside 3,500 km interceptors go out to meet what comes in, and inside 500 km the guns fire. A ship has one interceptor channel for every 700 m of her length, up to eight, so a salvo that arrives together can be more than she can stop. Rounds that arrive one by one are shot down one by one. The torpedoes of a salvo therefore wait for the last of them to leave and light their drives together. The weapon button says how much of the salvo should get through before it is fired. A second raider close by adds her own guns and interceptors. From more than 500 km off only her interceptors help, and most of those come too late.

**The raiders** plan with the same drives, sensors and weapons, and know only what their own side has found. A pirate comes in silent, fires everything at once and leaves early. A Jung crew stays and presses the attack. The exercise squadron attacks in two waves. In orbit, a crew that finds nobody for 50 minutes goes to look from another part of the orbit, and after four such looks it goes home. A battle ends when one side is gone or nobody left could reach the other.

**Other ships.** On `/admiral`, **Scenarios** in the battle bar lists twelve fights with different ships on both sides, from a lone frigate to Ton-Emora. [BATTLE-SCENARIOS.md](BATTLE-SCENARIOS.md) has the list and how each one plays out.

**The clock** runs at 0.25×, 1×, 10×, 60× or 600×, and a battle at a station opens paused. **Next event** runs on and stops 12 seconds before an impact, 5 seconds before anything else that is due, or as soon as something unforeseen happens. **Timeline** lists what is due and what has happened. While **Slow down for impacts and new contacts** is on, the clock slows for those by itself.

A battle wider than the flight scene is drawn on the orbital chart. Zoom in past **Theater** and the same battle goes on in the 3D scene, with every ship and round at true size. Pick **Aurora target** to change the next firing order while the camera stays on the action. Rounds already in flight keep their targets. Tap a label or use **Contacts** to follow a ship, fighter, missile or torpedo on either side. **Chase** looks along a ship's bow, a fighter's flight path or a round's line to its target.

With the Battle screen closed on `/admiral` the battle goes on with the voyage's clock, and **Orbit** and **Local** still show the raiders and the rounds in the air, with the same ranges and arrival times. Click a raider to open Battle with her as the target. The **Battle grid** takes in ships up to 2,000 km apart. A move given there brings a ship to that place beside the flagship, with her speed matched, and the price shown is what the course costs.

A battle is saved with the voyage. One saved before true distances cannot be carried over: it is closed, the ships are kept, and a note says so. The older orbital **Battle Map** drill is still on `/ship`.

#### Where the battle lives

- `src/engine/vessel-battle.ts` holds the battle and its clock. It moves in whole ticks of 1/60 s, in strides of up to 60 s while nothing can touch anything else, 5 to 10 s under power or with rounds in the air, and every tick close in. Between strides the picture is a look ahead that is taken back, so the result does not depend on the frame rate or the clock speed.
- `src/engine/orbit-field.ts` places the battle about its world. `src/engine/battle-field.ts` gives it the system's gravity.
- `src/lib/flight/sight.ts` is the one test for a world in the way. `src/engine/battle-tracks.ts` holds what each side has found, and `src/engine/ground-sites.ts` the radars and batteries.
- `src/lib/flight/burn-plan.ts` and `arc.ts` plan a transfer. `src/engine/battle-course.ts` flies it, and `src/engine/fleet-orders.ts` prices and gives the order.
- `src/engine/battle-weapons.ts` flies the rounds and `src/engine/close-defense.ts` stops them.
- `src/engine/raid-start.ts` chooses where a raid comes from, and `src/engine/raid-command.ts` how it is fought.
- `src/engine/battle-outlook.ts` foresees the next events, and `src/engine/battle-chart.ts` draws the battle on the orbital chart.

### Following a course

Open **Course** on the bridge to see the transfer in the main view. Drag or use the arrow keys to orbit. Pinch, scroll or use **+** and **−** to zoom. **Route** fits the whole trip, **Aurora** follows the ship and **Arrival** centres the planned berth. **Chase** follows the bow as Aurora turns. Use **Top down** or **Angled** to leave Chase. **Orbits** and **Labels** switch independently.

The flight clock leads with **Pause**, which turns amber and reads **Resume** while the clock is held. **Space** does the same. The arrows either side of the rate step it slower and faster, as do **,** and **.**, and the rate itself opens the whole list. **Auto** plays a whole flight in about half a minute, so a long one passes at days a second: the rate shows how fast that is, and one step slower from Auto lands on the next fixed rate below it. On a narrow phone Auto is picked from the list, and on `/admiral` the arrows give way to the list too.

Choose **Preview** to follow a rehearsal without advancing the flight clock. The cyan line shows the remaining course. Dashes trail Aurora and the amber arc tracks the destination to the rendezvous. Earth–Moon transfers move with Earth. Other transfers use the Sun as their origin. The scale bar applies to the projected paths. The models are enlarged for visibility and dotted lines connect separated models to their positions.

With WebGL, select the arrival station to inspect its docks. On devices without WebGL the chart uses the lightweight Aurora mesh and a rendered station thumbnail. The route and camera controls use the same projection in both modes.

### Docking at stations

Select the station beside Aurora’s name or choose **Flight deck → Docking**. Pick a berth and use **Preview** to watch the final approach or scrub to check clearance. The preview uses the ship’s 0.2 m/s² braking profile. Tap **12×** to switch to real time. **Dock here** moves the parked ship immediately. If the wing is on patrol, **Recover wing & dock** brings the craft home at the selected flight speed before entering a slip or cradle. **Arrival berth** saves a choice for the planned destination without changing the course. The ship remembers each choice per station. The outer support sites are available for inspection only. In the Belt, arrivals use the designated mining claim.

Every station has two transfer arms. A shipyard or foundry also has two slips, and a drydock has a repair cradle. Aurora reverses into these bays with her bow facing out. Finish any active launches or recoveries and bring cargo shuttles home before changing berths. Yard service secures the wing. Move to either arm to reopen the flight deck.

### Station and yard artwork

`src/engine/station-kit.ts` sweeps the round parts of a station: lathes that crease at sharp turns, pressure vessels, rounded pods, pipes, lattice trusses, rail frames and dishes. Vertices are shared inside a patch, so one indexed draw carries smooth tanks and wheels next to hard-edged plating. `orbital-station.ts` builds the docking arms, hub, rim and solar wings. `station-modules.ts` holds the eight kits that `facilities.ts` combines into eleven designs.

- Positions are grid units. Beyond the flare at the top of the boom one unit is `stationScale` metres, between 3.85 and 5.6. The berth contact stays at y = 21 and the slips and cradle keep their clearances; `orbital-station.test.ts` flies Aurora’s envelope through each.
- A negative `glow` marks a window band and the `cell` attribute maps its panes. The shared `paneLights` shader chunk lights each pane and darkens the empty ones. Panes too small to resolve merge into lit groups of two, four, eight and so on along their deck, so a distant facade keeps its sparkle. The two photovoltaic blues are still recognised by their paint.
- A station has 49,000 to 84,000 triangles and at most 70,100 vertices. The tests bound both below 100,000. The 2D course fallback passes a `detail` of 0.5 for 26,000 to 50,000.
- The mining plant uses the same kit under the hull shader, so it carries no window bands. `HullBuilder.skin` lofts the workboats as one continuous surface over 16-point sections. Kestrel has 3,332 triangles, Mammoth 4,072, Mite 2,548, an ore bin 388 and the service tank 616. Their lengths are unchanged. A yard totals 34,000 to 36,500 triangles and its test allows 40,000, raised from 25,000.
- Karuzara is drawn in rock units of 150 metres, set by its 60 km span. `karuzara-works.ts` builds everything set into the rock with the same kit: the oval portal collar with its ring city and truss approach booms, the antenna array, the terraced cavern districts, refinery and keel, the four ribbed repair slips, the vaulted Falcon flight line and the power mains that follow the rock mesh between the jump banks. `kitMaterial` in `station-kit.ts` lights them like the hulls in the slips and adds window bands and two sizes of plating. Pane pitch runs from 0.26 units on the open rock to 0.022 on the flight line.
- The base has 551,000 triangles, up from 341,000, of which 131,000 are the 37 Falcons and 112,000 the three berthed hulls. `capitals.test.ts` bounds the total below 600,000, requires window bands on every works mesh and keeps the yard clear of the Explorer in its slip. Mesh names, the slip centres, the flight line frame and `falconPose` are unchanged.
- `frigates.ts` builds Vigil and Wayfarer with the same kit. Each hull is a set of skins lofted through tables of stations with superellipse sections, and its paint bands meet on welded seams, so the lines stay sharp on a smooth surface. One unit is 1.8 m on Vigil and 1.6 m on Wayfarer. Window bands are mapped one deck to a row on the hulls, the bridge tiers and the crane cabs. The drive bells, twin turrets, boat bays with their shuttles, Vigil’s sensor sail and Wayfarer’s six flasks and two transfer cranes are swept and rounded parts.
- `kitMaterial(3, 0.55)` plates the frigates at three units with shallower relief. A glow too faint to see keeps the flasks, radomes and lifeboats unplated. Vigil has 61,300 triangles, up from 15,600, and Wayfarer 55,800, up from 15,800. `capitals.test.ts` allows 80,000 each. The slips in Karuzara take copies at a `detail` of 0.5, about 34,000 each, seated on the saddles. Lengths, the drive exits on the stern plane, the battery positions and the inspection views are unchanged.

### Running the weapons range

Open **Flight deck → Weapons drill**. The gun mounts, torpedo rooms, magazines, point-defense bays and missile launcher also link to their corresponding drills. The same tracking circuit, battery health, power checks and dockside firing restrictions apply at each entry point.

- **Ripple** staggers the barrels and launchers. **Salvo** releases the available weapons together. Switch patterns with the playhead paused to compare the same instant.
- **Track** follows the working hardware or the lead round. **Range** frames the firing sector and targets. **Wide** shows the ship. Drag to orbit and scroll to zoom.
- **Railguns** opens the hatches over four 13 m wells. The lifts raise the turntables before the barrels extend. Track starts on one starboard gun and pulls back for the paired volley. **Defense** sweeps the sixteen smaller railguns above their collars.
- **Plasma** trains the turrets outboard, opens their bore caps and charges the two collars before releasing a bolt. Plasma control reserves 62 extra PU and requires cooling and fire control. **Flak** uses the quad railguns and their 56 PU surge. Each canister separates into a fan of fragments before reaching its drone. Both additions are Starhood designs. At berth only the starboard guns and torpedo tubes can fire. The dorsal missile banks can all fire along lanes clear of the berth.
- The tally counts a quad burst as four rounds against one shielded drone. Each point-defense round, missile or torpedo has its own target. The last impact breaks the shield. The counters and effects follow the playhead in either direction.
- The simulator leaves live traffic, stores and hull health unchanged. The firing ranges are short and the drones sit on prepared lanes. The hit count describes the exercise.

### Missile and torpedo scale

[Brown’s technical poster](https://frontierssaga.com/wp-content/uploads/2013/07/UES-Aurora-CV-01-Poster-1920x1280.jpg) specifies one quad launcher with 120 missiles and six tubes with 60 torpedoes. [Brown places the tubes laterally](https://frontierssaga.com/community/frontiers-saga-ship-designs/great-idea/). Sheets two and three draw the forward doors as two flush ovals stacked on each shoulder of the aft ramp, 147 m off the centreline and 28 and 43 m above the keel line, and one aft door a side beside the outer drive. Starhood cuts a bore through the armor behind each: two door leaves flush with the plating, launch rails, a breech and a lamp at each end of the oval. The leaves part before a round leaves and shut behind it. Three blow-out panels lie outboard of each forward pair, because Brown has the torpedo storage built to blow outward, away from main propulsion. The drawn doors are about 7 m high and the bore is 12.4 m, to pass the 11.5 m round below. The bore, the door action and the panels are Starhood's. Starhood keeps the drawn dorsal launcher between the lifts and adds a matching bank on each side ahead of the bridge. All twelve cells share the original supply. The battle exercise issues twelve missiles and six torpedoes.

[Ryk Brown’s comparison of craft aboard the Explorer](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) ranks the EDF anti-ship missile above the torpedo by storage footprint. Both fall between the Falcon and the Corinari or Takaran fighters. The comparison gives relative sizes. The following dimensions are Starhood estimates. The footprint is the rectangle enclosing the entire model, including fins or casing bands. The missile’s span follows from the missile doors on the dorsal drawing: four cells in two pairs under doors 46 m long and 30 m wide.

| Round | Length × span | Footprint | Launcher |
| --- | --- | --- | --- |
| Anti-ship missile | 36 × 14 m | 504 m² | Three banks of four dorsal cells |
| Torpedo | 32 × 11.5 m | 368 m² | Four forward and two aft tubes |

The same 1,477 m hull scale applies throughout launch, flight and incoming shield drills. **Track** follows the lead round from a common camera distance. **Range** and **Wide** draw short histories and position markers so you can follow the coast after the motor cuts out. In the shield drill, **Hull** and **Approach** show incoming tracks. **Impact** keeps the close-up clear. The instruments in the weapons drill show the lead round’s speed relative to Aurora, current acceleration and motor Δv. They retain the last readings at contact.

At **1×**, one second of playback is one second of flight. Each round leaves the launcher with Aurora’s velocity plus the ejection velocity. A finite burn begins once the tail is clear. The practice motors use the fleet simulation’s acceleration limits of 32 g and 15 g respectively. The ejection speeds, burn durations and target distances are simulator settings. The drill integrates the motion in Aurora’s local free-fall frame, neglecting differential gravity over the short range. After cutoff the round coasts at constant velocity. Its nose reaching the drone’s field determines impact time. The shield drill uses the same motion for incoming missiles, with a timed diversion burn when countermeasures succeed.

The clock and tally live in `src/engine/aurora/exercise.ts`. The rehearsal uses the same mounts as the exterior. `range-effects.ts` draws the targets, shot cores and fragments for Aurora and the other armed ships.

### Shield effects

[Shield drills](AURORA-SYSTEMS.md#shield-operations-and-impact-review) use a separate field mesh that follows both lobes of the hull. The shader draws the deployment sweep and expanding contact waves. The renderer casts each trajectory onto the exterior mesh to place armor flashes and cooling scorch marks. Rewinding recalculates those effects from the playhead. Leaving the review clears the visual marks.

### Boarding Aurora

From **Ship**, choose **Decks** or keep zooming in past the hull. Select a deck, then a compartment. The directory searches all 166 modeled compartments and 13 bridge stations. The **A–H** buttons change decks directly. Drag to orbit, scroll or pinch to zoom, and press **Esc** to go up one level. A second inward zoom from **Inspect bays** opens B deck.

- **Flight deck → Enter bridge** opens the command center directly. Choose **Captain’s view** to rehearse a plotted maneuver with the preview slider. The flight preview leaves the live course alone. Select another console to change seats, then click its screen or use the action in the directory.
- The curved projection follows the current reference body. The overlay and console readings follow the current ship or preview. Helm opens navigation, Systems opens power management, and Communications shows the one-way light delay to the selected destination.
- The B-deck bays and starboard auxiliary console control the four escorts. The two new missile rooms on A deck open the same drill as the original launcher. **Gunnery control** on D deck runs the exterior drill. All compartments link to the equipment grid. The jump core tests both banks on a virtual range.

The [published schematics](https://frontierssaga.com/aurora-ship-schematics/) informed A deck, B deck and the station arrangement. The [bridge rendering](https://frontierssaga.com/aurora-bridge/) inspired the projection and instrument colors. The [author’s discussion of lower decks](https://frontierssaga.com/community/frontiers-saga-ship-designs/aurora-herself/paged/3/) guided the mix of spaces. C through H are original Starhood layouts. Horizontal sections follow the exterior hull. The cutaway enlarges some fittings for readability.

Edit the compartment records and station positions in `src/engine/aurora/interior/layout.ts`. The hull cutaway, individual plans, directory and camera targets use those records. The interior shares the flight renderer and loads its geometry code on entry.

### A mining shift at Vesta

Choose **Flight deck → Mining fleet** to inspect Rheasilvia 07 from Earth. Near a Belt claim this shortcut opens the local mine. **Local → Stations** shows the eight original berths, three workboat contacts and an outer ring of support sites. Select a workboat to follow its counterpart at the claim. The map uses orbital time. The yard shows a separate 30-second demonstration that can be paused or scrubbed, including while the flight clock is held. Reduced motion starts the shift paused.

| Body | Working berth | Plant | Outer support sites |
| --- | --- | --- | --- |
| Vesta | Rheasilvia 07 | Basalt crusher | Marcia Works, Aelia Wharf, Dawn Array |
| Ceres | Occator 01 | Ice condenser | Ahuna Iceworks, Piazzi Wharf, Hamak Array |
| Pallas | Pallas Freehold 03 | Water extractor | Pallas Still, Freehold Wharf, Athena Array |
| Psyche | Psyche Deep 08 | Magnetic separator | Psyche Smelter, Ferrum Wharf, Eros Array |

**Cutter** follows Kestrel’s two thermal heads as they cut into a captured rock. **Hauler** follows Mammoth as it brakes, aligns with the crane, exchanges a bin and returns for more ore. **Tug** follows Mite handling a pressure tank. Use **Plant** to see the local processing machinery or **Show Aurora** to compare the yard to the docked ship.

The workboats and additional support stations are original Starhood designs and inspection targets. To extract or sell ore, fly to the designated berth and open **Mine**. **View mining fleet** and **Manage mine** connect the demonstration to the current storage reading. Only the flight clock and existing mining orders change ore or credits.

The site assignments live in `facilities.ts`, the geometry in `mining-yard.ts` and `mining-vessels.ts`, and the shift timing in `mining-shift.ts`.
