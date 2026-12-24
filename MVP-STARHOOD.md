# Starhood MVP

Explore Sol and its neighbours, compare trajectories and send a fleet to orbiting stations. Ships can fly independently or share an itinerary in formation. The 2D chart and 3D cameras share a single fleet clock.

Run `pnpm install --frozen-lockfile` and `pnpm dev`, then open the URL Vite prints. The bundled Sol system works before the first catalog sync. Use the star button or zoom out to reach the surrounding systems. The first 80 systems around Sol ship with the viewer. The live catalog adds more stars and enables visits.

The explorer opens with logarithmic distances and enlarged bodies. Beyond the system, the distance scale becomes linear to preserve the spacing between stars. At overview scale the lit spheres act as map symbols. **Layers** offers linear distance, true radii, minor bodies, region presets, orbit lines and labels. Select a body to focus it, drag to orbit and scroll or pinch to zoom. On a phone, use the top-left object list and the info button to open details.

## Fly one ship

Open **Ship** at `/ship` to take Vega from Meridian Yard in Earth orbit to a Selene station around the Moon. Drag around the hull, scroll or pinch to zoom, and tap the destination marker or **Course** to see where the ship will meet the moving Moon. **Ship** returns to the hull.

The orbit icon opens Starhood navigation. Close **In Reach** to give the view more room and use the radar icon to reopen it. On a phone, tap the route at the bottom to expand the flight details or scrub a preview. Tap it again to return to the compact controls.

Use **Focus view** at the end of the camera bar or press **F** to hide the flight controls. The flight clock and camera stay active. Tap **Restore controls** in the top right or press **Esc** to bring the panels back.

Every planet and the Moon have eight moving orbital stations. Choosing a world lets guidance pick a station for the transfer. **In Reach** lists the station alongside its host. The illuminated signs above the docking arms carry the station names. Earth’s Meridian habitats have a second ring, the Selene relays have extended solar arrays, and the Ares depots around Mars have external tanks.

The flight clock shows simulated UTC. Choose **Real time** for one simulated second per second, **1 h/s** to advance an hour per second, or another fixed rate. Press **Orbit** at Meridian Yard or a numbered berth to follow the station. With **Auto**, the station runs in real time. At **1 h/s**, one circuit of Earth at the yard takes about 4.4 seconds. The green marker follows the berth and the eight squares track the numbered stations as seen from ecliptic north. Meridian Yard follows the dashed ecliptic orbit. The numbered stations follow the tilted equatorial orbit.

Starting an orbit clears the proposed transfer. **Plot course** freezes the new departure position and velocity and calculates fresh solutions. You can also tap a destination in **Navigation** to start planning. A flight stops automatically on arrival. Press **Orbit** again to keep flying with the station.

In **Ship**, toggle **Cinematic** beside **Layers** to track departure, coast, the flip and braking. On **Auto**, both previews and live flights take about eight seconds for the first kilometre, ten seconds to flip and twelve seconds for the final kilometre. The clock displays the current rate as it changes. A fixed rate takes precedence over cinematic pacing. **Flip** and **Dock** start a rehearsal at cinematic pace. Adjusting the preview rate leaves the live clock alone. The readout near the docking arm shows distance and speed relative to the moving station. **Exit preview** leaves the flight and fuel unchanged.

Watch the cold-gas jets push Vega away from the transfer arm at launch. During the flip, opposing pairs start the turn, then the opposite nozzles fire to stop it. On arrival Vega aligns with the arm and eases sideways into the berth. These effects use the planned flight and draw no extra fuel. The close-up compresses distance while the station range and velocity come from the orbital solver. Use **Recenter ship** to frame the ship and station together after a manual orbit.

Open **Layers** to toggle the ecliptic grid, destination marker and star field. On `/admiral` the marker stays up for the whole flight at every zoom short of the orbital chart, with or without navigation tracks. The grid is a local reference plane parallel to the ecliptic. Each camera keeps its own layer choices while the flight deck is open. Ship, Navigation and Tactical share Vega’s three-dimensional attitude. While docked Vega faces along the station’s orbit. After the departure burn the bow settles onto the course track, measured against Earth on lunar routes and the Sun on longer transfers. The flip turns the bow into the braking burn. Inner Solar shows the projected heading. The **Course** arrow accounts for chart rotation. The **Bow** indicator in **Velocity** uses the Tactical compass.

Select **Velocity** or tap Vega’s speed readout. **Auto** uses your current berth while planning and the destination station during preview, flight and docking. Choose a station or world to keep that reference on the flight deck. Docked at Selene, Vega reads 0 m/s against the station. Both still travel around the Moon at about 1.15 km/s.

The instrument subtracts the reference’s three-dimensional velocity from Vega’s at the same instant. Choose **Show math** (the info icon on phones) to see the subtraction along each axis. The large number is the length of that vector. **Track** (cyan) shows its direction on the ecliptic, **Elev** its angle above or below the plane, and **Bow** (amber) where Vega points. Watch the bow turn during the flip. **Closing** and **Opening** measure the change in range. **Sideways** includes all motion across the line of sight. When docked with the selected station, the dial shows the shared orbit instead.

**Speed** plots the selected frame. **Compare** puts the reference cards on one scale. **Δv** compares the magnitude of the change in relative velocity since the trip began with the total engine Δv spent. Turning a velocity vector changes it even at constant speed. Gravity and a moving reference can change it during coast. Both powered burns spend Δv, including braking. **Trip Δv left** covers the planned burns still to come. **Tank Δv** is what the remaining propellant can deliver.

The orange strip shows thrust acceleration in G. The horizontal axis follows the preview clock, stretching short burns and compressing long coasts. Drag or use the arrow keys while planning. For rapid orbital cycles, the shaded band spans the possible station speeds relative to Vega over all orbital phases at each instant. The dot uses the actual station position and velocity. After arrival the chart retains the completed flight while the instruments continue tracking the live orbit.

Choose **Tactical** to add range rings to the flight scene. Drag to orbit. **Top down** looks along the ecliptic pole, **Angled** tilts the rings and **Chase** follows Vega’s bow until you drag. The zoom buttons step through the equipment ranges. Pinch or scroll for continuous range control. The rings mark point defense, the MAC cannon, passive detection of a quiet contact, missiles and the active sensor pulse. **Log** shows all five on a compressed scale. **Linear** opens at 80,000 km with equal spacing per kilometer. Choose a system under **Ranges** to fit its ring to the dial. The dashed line shows your plan and turns solid when you execute it.

While planning, tap the Moon or any highlighted destination label on Tactical. Triangles on the rim point toward reachable bodies beyond the current radius. The dial fits the transfer at the same bearing. The cyan line traces Vega’s flight. The dotted amber track leads to the body’s position at arrival, with a bright dot at the predicted berth. Earth–Moon transfers use an Earth-relative frame. Longer trips use the Sun as the reference.

The rendezvous panel shows separation and closing or opening speed relative to the selected station, UTC arrival time and fuel left after braking. **Preview** rehearses the trip. Only **Execute course** gives the order. Re-select a target to fit its route again after zooming. Use **In Reach** to see why a transfer is unavailable.

Choose **Navigation** (**Nav** on phones) or zoom out from Ship at any angle. Drag to look around Vega. The dial shows directions projected onto the ecliptic. Its radius carries no distance scale. The cyan arrow shows the bow and the dashed green line shows the velocity track relative to the named body. Tap a cyan label or marker to plot a transfer. The gold bearing leads to the chosen station. Read elevation, range and closing speed in the lower right. The colored bands indicate which sensors and weapons cover that distance. Toggle contact labels under **Layers**.

Zoom out through **Ship → Navigation → Tactical → Inner Solar**. Zoom in to retrace the same steps. Ship, Navigation and Tactical keep the viewing angle, even from directly overhead. Tap the center of Tactical to return to Navigation. The tabs remain direct shortcuts.

Zoom out past Tactical or choose **Inner Solar** (**Solar** on small screens) to center the view on the Sun. Follow Mercury through Mars along their orbits. The radius in astronomical units (AU) measures the short axis from the Sun. Wider screens can show worlds beyond that radius. Tap a reachable planet or its label to plan a transfer. The cyan circle marks the target now and **Arrival** marks the rendezvous. Earth and the Moon share a marker at this scale.

Toggle **Orbits**, **Labels** and **Belt** independently. Zoom out one step from the planet overview to see the asteroid belt. The dust represents its approximate distribution. Diamonds mark Ceres, Vesta, Pallas and Psyche as landmarks. They have no flight routes yet.

1. **In Reach** lists solved transfers by travel time. The percentage is the share of a full tank required for departure and braking together. Select another planet, change the drive limit or try **Long coast**. Expand **Out of reach** to see why a destination is unavailable.
2. Choose **Preview** to rehearse the flight and scrub through the flip. **Execute course** starts at the real departure state, even from the end of a preview. **Auto** slows down for the burns. Pause or use the speed menu during flight.
3. **Replan** holds the ship at its current position and velocity. Cancel to keep the original course paused. After docking, **Plot next course** uses the fuel left on board. **Refuel** fills the tank at the station.

Vega saves automatically in this browser, separately from the fleet simulator and Living Sol. Return to `/ship` to resume at the same playback speed. At **1×**, an hour away advances the clock by an hour. A lunar transfer on **Auto** typically takes about 25 real seconds in Ship or about a minute in Cinematic. Running station orbits also advance while you are away and consume no fuel.

Paused flights stay paused. Leaving during a preview or replan preserves the actual ship and its last confirmed order.

To start over, choose **Reset flight** beside the frigate name or expand the bottom route on mobile. Confirm to replace this browser’s saved flight with a full tank in Earth orbit and the Moon selected. The fleet simulator and Living Sol saves stay intact.

## Living Sol trading

Open **Living Sol** at `/living` and choose **Trade**. Each career has one persistent economy shared by its captain and the NPC traders. The clock keeps real time while you are away. Guests save in this browser. Signed-in captains save to their account.

1. At Shackleton Port, choose propellant and buy up to eight tonnes for Long Odds. Your purchase comes out of the same surplus that NPCs bid on.
2. Select Highport and compare the current margin with the estimate at arrival. The forecast includes known deliveries and local consumption. New bids can change the price. Select a rival to track their ship.
3. Choose 1–3 G, optionally enable **Long coast** to conserve fuel, and launch. The planner uses actual cargo mass, station orbits and the courier’s 14 t fuel tank. **Fast forward to arrival** advances the entire economy. Docking restores normal speed and includes a full tank.
4. Choose **Sell cargo** to accept the current price. Cargo stays in the hold until sold. Try bringing water back to the Moon. The captain’s log records purchases, sales, net earnings and deliveries.

The 3D view and the 2D chart use the same positions and clock. **My ship** follows your selected ship. On a phone, **Details** expands the flight panel. The career save includes station stocks, the cargo cost basis, NPC assignments and both player and NPC burns. Reloading rebuilds the flight paths and processes events that occurred while away.

### Building a trading fleet

Open **Fleet → Shipyard** with a ship docked at Shackleton Port, Highport or Phobos Yard. Compare the Courier, Hauler, Tanker, Prospector and Bulk freighter, name your ship and buy it at that station. Living Sol yard prices are 2% of the registry’s study prices. A second Courier costs 3,600 cr, leaving a new captain 1,400 cr to buy freight.

- In **Fleet → Ships**, select a ship to see its hold, deliveries and trading profit. **Pilot ship** opens manual trading. Each of up to 50 ships has its own flight and cargo. All spend from the same wallet and compete for the same stock as NPCs.
- On an empty, docked ship choose **Set up trade route**. The first stop is its current berth. Build a repeating loop of two to six stops. Each stop specifies what to load for the next one, including the return leg. Pick a commodity, fly empty or let the crew choose the best current margin. Set the maximum tonnes, minimum cash to leave in the wallet and drive from 1 to 3 G.
- **Start route** sends the crew to work. For a first run, try propellant to Highport and water back to Shackleton. With automatic selection the return cargo can change as the lunar shipyard buys parts. Crews check demand after incoming shipments, fit the load to the fuel budget and use long coasts between planets. They sell at the actual docking price. Turnaround takes six hours. Crews retry every six hours if cash, margins or the launch window prevent departure.
- **Pause route** finishes any current delivery and waits at the berth. Choose **Edit stops** or **Resume route** there. Ending automation mid-flight keeps the course and cargo for you to sell manually. Your routes continue on the career clock while away. Existing single-ship saves carry their current cargo and voyage into the fleet.

### Industrial Sol

In **Living Sol**, toggle **Economy** beside **3D** and **Chart**. Pick a commodity to see its producers, buyers and cargo in transit. Cyan shows the current production rate in tonnes per day. Amber shows whole tonnes short of target after committed deliveries. The arrows connect current ports and their thickness reflects cargo volume. Select a shipment to follow the actual orbital flight. On a phone, use **Details** to expand the report and **Map** to collapse it.

Inspect a station to see its six-hour recipes, inventory and incoming cargo. A line runs a complete batch only when it has all its inputs and storage for the output. Local ice and ore extraction use imported supplies. The foundry turns ore into metals, Highport assembles machinery, and Shackleton converts water into propellant. Shipping water to a dry refinery restarts it on the next shift. A shipment in flight can cover demand, but the factory has to wait for delivery. Prices and voyage estimates use this same market.

Each shipyard has one ready ship per class and one slipway. Buying a hull queues its replacement. On the next shift with enough metals, machinery and propellant, the yard takes the full bill of materials from the local market. The class returns to sale when construction finishes. A Courier needs 4 t of metals, 2 t of machinery, 14 t of propellant and 24 hours of assembly. Existing flight refills remain included in station service. The career saves stock and shipyard work, including elapsed shifts while away. Earlier saves keep their cargo, routes and balances.

### Trading intelligence

Open **Trading intelligence** from **Trade** or **Economy**, or **Fleet performance** from **Fleet**. The simulation keeps running. Change the clock speed in the window to watch markets settle.

- **Markets** plots six-hour closing prices over seven or thirty days. New games include the actual opening simulation. Older saves start recording at their last market state. Point at the chart or drag across it to inspect a quote. Pick another station in the comparison to see the same commodity there. The dashed forecast models production, known incoming freight and shipyard work for the next seven days. It cannot anticipate new orders.
- **Routes** compares profitable outbound loads from the selected ship’s dock or across Sol. Choose a cargo, drive and cash reserve, then rank by profit per day or per trip. Quotes use the cost of each tonne, hold size, uncovered demand and projected selling prices at the estimated arrival. They exclude positioning, turnaround and the return leg. **Review route** on an empty, unassigned ship at the origin opens an editable two-stop loop. Only **Start route** authorizes spending. The crew checks the launch window, fuel budget and market again at departure.
- **Performance** shows realized trading profit, revenue, cost of goods sold and cargo sold by ship. Select a daily bar for the breakdown or a ship to manage it. The seven- and thirty-day windows include the current partial day counted from the career epoch. Unsold cargo is shown at cost. Contract payouts and ship purchases affect the wallet separately.

### Belt frontier

Open **Living Sol → Belt**. Rheasilvia Works on Vesta offers one remote loan of a 30 t Halden Prospector. Your Courier and other ships can keep working while you mine.

1. **Scan for asteroids** reveals nearby members of Vesta’s orbital family. A pulse reaches 3 million km, broadcasts to ships within 6 million km and takes six hours to recharge. Hearing a pulse brings competing miners in after three days instead of six. Scans within the same 30-day survey window retain previous cuts.
2. Select a return on the chart, in 3D or in the list. Compare the approach time and sample delivery forecast, then intercept. The chart plots the approach relative to Vesta. At rendezvous the ship matches velocity and holds clear of the surface. The asteroid offers no refuelling.
3. **Survey & stake claim** narrows reserve uncertainty from ±30% to ±5% and reserves the rock for 48 hours. Each eight-hour cut transfers one tonne. Use the slider to change the load goal. Stopping or departing discards the unfinished cut. After protection expires, competing crews can remove one tonne per day.
4. Choose **Terminator Foundry** at Mercury or **Shackleton Port** at the Moon. The flight solver includes ore mass, remaining fuel and moving endpoints. A heavy load may require a slower coast or another launch window. Use **Fast forward** to advance the whole economy. Confirm the price on arrival to sell the load, then open the receipt to inspect station production.
5. The loan ends on sale or empty return. For further trips, take an empty Prospector of your own to Rheasilvia Works and remove any automated route. One Prospector can work the field at a time. Owned-ship sales count toward fleet performance. The loan pays the captain directly.

## Ship registry and Sol economy

Open **Economy** at `/economy` for eleven interactive ship cards. Choose a hull, drag the model or use the arrow keys, and try the top, side and aft cameras. A civilian ship's payload slider previews its wet mass, propellant budget and cargo fittings. The shipyard and fleet roster in the original simulator also open ship cards. A shipyard card previews the proposed fit without applying it.

- **Plan delivery** borrows the selected civilian ship at Highport. Choose the water shipment and drive setting. Loading reserves the cargo and locks the sale. Cancel before departure for a refund. Launch follows the same gravity solver, coast and flip as the flight deck. Hand over the cargo at Shackleton Port for a receipt. A tonne costs 200 credits and sells for 300. The return job takes propellant to Earth. The introductory contract includes fuel. Balances, port stock and the ledger last for this visit to Economy.
- **Traffic** on the Sol explorer starts a forward-only economy at the current explorer date. Click a freighter to select it, then use **Markets** to inspect the same flight on the 2D chart. **Back to Sol** keeps the clock, selection and shipments. Closing traffic, leaving Sol or starting the ship simulator ends this session. The standalone **Economy → Traffic** view at `/economy?view=traffic` uses a repeatable opening date and keeps its session while you inspect registry cards. The practice contract has its own credits and inventory.
- **Sol trade chart** shows public signals from 163 civilian and patrol ships at nine stations. Search by name, class, destination, cargo or operator. Drag, pinch or scroll to navigate. **Follow** centers the selected vessel, and **Sol** returns to the whole network. Cyan traces the selected course. Amber marks its meeting point with the moving station. The station table shows tonnes in stock, tonnes on the way and credits per tonne. Click an inbound quantity to track a matching shipment.
- **Freight dispatch** runs in a worker. It solves the opening flights before playback, then offers one departure every 18 simulation hours. Every six hours stations produce exports and consume imports. Bids account for local surplus, remaining shortage after inbound commitments, relative prices, distance and hold capacity. A failed window leaves the cargo at its origin. A solved flight debits the exporter, reserves inbound tonnes and settles once at the exact docking time. Ships refill at the berth and have six hours of turnaround. Fuel is included in station service.
- **Flight model** uses the fleet planner with a 1 G limit, a longer coast for interplanetary trips, hull and payload mass, and orbital state at both berths. Playback interpolates those same integrated states. At high warp the clock waits for the next solved departure if needed. Patrols stay in local orbits and ships without a bid remain docked. Dark traffic is excluded.
- The [ship artwork brief](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_eGj9gqtjnctZ) and [living Sol plan and decisions](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_sVxnfTkhN6T7) inform the classes and separate prototype. The liner and cutter figures and the return contract prices are provisional. Interstellar freight and trading between human players remain future work.

### Ship artwork

[Model sources, export instructions and comparison](docs/SHIP-ART.md) covers the shared ship meshes, materials, level of detail and GLB export.

## Fleet intercept plan

1. Estimate motion from successive sensor fixes in a common frame. Show a dashed prediction and keep historical returns separate. Break the estimate on contact loss.
2. Pause to compare fleet approaches, choose separation and thrust, show timing and propellant, then commit a fixed course. Keep a maneuvering target free to slip away.
3. Give patrols and Nightwatch raiders their own sensor histories. Let both sides plan from observations and use the same movement rules in each mode.
4. Test false or stale contacts, orbit clearance, fuel, formation travel, accelerated time, orders, and the touch HUD.

### Plot an intercept

Open **Radar** or **Fleets**, select a ship or an assembled formation and lock a live hostile. Choose **Intercept** to pause. **Observe 10s** advances the entire simulation and clears unconfirmed navigation drafts. The estimator needs fixes spanning at least five seconds since the last contact loss. A single pulse cannot provide a heading.

**Layers → Contact predictions** shows a dashed amber forecast. It extends ten minutes ahead by default and to the estimated pass during an intercept. The 3D and chase views show the locked contact. Heading and speed come from recent changes in orbital angle, radius and height relative to the reference body. Nightwatch uses the rotating relay frame. A lost contact stays at its last fix.

In the simulator, pick a lead separation of 1,000, 3,000 or 6,000 km and a drive limit of 1, 2 or 3 G. The cyan preview shows the formation's approach. Check the ETA, Δv and fuel per ship before **Execute intercept**. The planner searches local passes up to 90 minutes ahead, checks wing clearance and budgets both burns. The fleet finishes in a holding orbit without a station refill. Radar reports the actual separation at the planned time if the target is still visible. Replot in flight to respond to a turn. Weapons remain separate orders.

In **Fleet Command**, combine groups with **Multi-select** and select **Intercept**. The groups follow separate arcs to adjacent stations at the same time within the mission clock. Check the combat log for each pass. The patrols use their own sensor returns to plan approaches. One raider per Nightwatch wave can divert toward a moving screen while the others continue toward Beacon.

## Vessel tracks and models plan

1. Record time-stamped positions at the fleet sensor boundary. Keep the two sides separate, retain the reference frame at each fix and break a trail whenever detection stops.
2. Share time filters and layer controls across navigation, radar and Nightwatch. Distinguish recorded positions from orders and preserve the last measured fix.
3. Build the four classes from common hull geometry and visible loadouts. Carry the designs through the shipyard, rosters, tactical charts, orbit and chase cameras.
4. Verify contact loss, stale echoes, reacquisition, time warp, refits, model rendering and touch interactions.

### Reading the plot

- Open **Layers** in the simulator or Nightwatch. Filter friendly and contact trails independently over the last 10 minutes, 1 hour or 24 hours of simulation time. You can hide planned paths separately. These switches affect the display only.
- History starts when you enter the simulation. Run the fleet to collect positions. The newest end of a trail is brighter. On the chart, hover over a trail or tap it to see the vessel and age of a recorded fix. Older samples are spaced farther apart to keep a full day of travel manageable.
- A red trail uses measured positions from live sensors. Amber marks the last known position or a one-time return. After a gap, a new observation starts a fresh segment. Forecasting a future leg hides the live trails. Plans and camera changes never write to history.
- In **3D** or **Chase**, tap a friendly vessel label to take command or an H number to lock that report. A single fix has no measured direction. The 3D contact model appears once live observations establish motion. Switch off **Vessel labels** for a clear camera view.
- Open **Shipyard**. Drag the model, use arrow keys or choose the top or side view. Changing a battery or module updates the preview. Apply the refit to see the same ship in the roster, on the map and in flight. The **Ship models** layer switches chart markers between fitted ships and simple symbols.

## Continuous command map plan

1. Give the solar system, local fleets and radar a shared zoom scale in kilometers. Ease scale changes logarithmically and follow the selected force as the map closes in.
2. Keep the chart, orders and clock active while the HUD responds to range. Support the mouse wheel, pinch, zoom buttons and an accessible range slider in both directions.
3. Bring Nightwatch into the current window. Preserve the sandbox fleet and mission independently, retain the direct mission URL and make the same zoom controls work on its orbital theater.
4. Verify the zoom projections, handoffs, targeting, mission orders and touch controls at desktop and phone sizes.

### Flying the map

From Sol, open **Fleet map** beside Layers. You can also keep zooming in after the explorer reaches its closest view of the Sun, a planet or the Moon. The simulator opens around your selected ship. On a new flight the focused planet or Moon is the launch site, with Earth as the default. **Ship simulator** still opens the course planner.

- Scroll, pinch, drag the range slider or use **+** and **−**. **System**, **Fleets** and **Radar** are shortcuts along the same scale. The chart follows the selected ship as you close in. Zooming out past 36 AU suspends flight and returns to the nearby stars.
- At system scale, overlapping ships share a marker. Its red count includes nearby live contacts. Tap the marker to focus the group. At 720,000 km and closer, the fleet controls show readiness, escort coverage and orders. Choose **Select ships for salvo** to toggle ships on the map or in the roster. Firing still requires a separate order.
- At 30,000 km and closer, the radar dial appears. Selecting **Radar** directly fits the locked contact, including more distant contacts. Manual zoom preserves the lock, clock, fuel and orders. On short landscape screens, pinch or use the buttons in place of the slider.
- Nightwatch has the same zoom controls. At 14,000 km and closer its scope follows the selected task group. Use **Fit theater** to return to Beacon. Select a group from system scale to return to the battle. Choosing **Move** also reframes the theater when necessary.

## Fleet command plan

1. Add a standalone Earth-orbit theater called Nightwatch. Give the player three task groups, a relay to defend, two hostile waves and a fixed deadline.
2. Run orders on the shared combat model. Use tactical station keeping for group movement, fleet sensor reports for contacts and the existing gravity solver for projectiles.
3. Build a full-screen command chart with selectable groups, escorts, inbound fire, movement orders, synchronized salvos, signature weapons and a mission clock. Keep all orders accessible on touch screens.
4. Add a briefing, pause and speed controls, victory and defeat reports and a fresh restart. Test both outcomes and verify the theater independently of the flight sandbox.

## Play Nightwatch

Open **Fleet command** in the explorer header, **Command** on phones or `/command` directly. On Sol, **Fleet → Fleet command** (labeled **Nightwatch** at fleet scale) pauses flight and opens the mission in place. Use the back arrow to pause Nightwatch and return to the same chart. Reopening the mission restores its orders until you restart it, reload the page or leave Sol. The mission uses a fixed force and epoch so you can replay it without modifying your sandbox fleet.

**Keep Beacon online for 40 simulated minutes.** The relay falls after four standard missile hits. The second wave reaches the theater at 20:00. Protect the relay and keep at least one ship operational through the deadline. The report shows the surviving force, remaining relay integrity and total confirmed kills.

| Group | Ships | Starting batteries |
| --- | --- | --- |
| 01 · Vanguard | Vega and Aster | Two MAC cannons |
| 02 · Bastion | Lyra and Orion | Heavy torpedo and MAC cannon |
| 03 · Kestrel | Atlas and Echo | Strike wing and MAC cannon |

1. Select a group on the map or in the roster. Combine groups with **Multi-select**, Shift-click or **Select all**. On a phone, the rocket button opens the full roster with hull, magazines and reload timers. Keyboard shortcuts are 1–3 for groups, A for all and Space to run or pause.
2. **Screen** sends selected groups to different positions within defense range of Beacon. **Move** pauses time for a custom waypoint between the gold rings. Tap it again to cancel placement. A new move replaces the previous destination from the current position. Drag to pan, pinch or scroll to zoom, and fit to recenter.
3. Select an enemy diamond or track. **Engage** sets a standing special weapon order for each selected group. They fire as weapons recharge while they have a live track and clear line of sight. Pick a different group and assign another target. **Cease** clears the selected assignment. **Batteries** fires one volley immediately.
4. **Salvo** coordinates one to three missile waves from eligible launchers. The number on the button is the total planned shot count. Choose one wave to fire a lone launcher. Open the combat log to cancel pending releases. Fire already in flight continues.
5. Press **Start** to run at the selected speed. Watch for red missile trails. A glowing point defense ring marks a ready battery. Ships automatically evade and share point defense when close enough. The gold relay cannot shoot or dodge. In the first minute of wave two, use **Pulse** to locate quiet raiders. A brief fix allows missile launches. Special weapons wait for live contact.
6. **Briefing** pauses the clock and lets you restart. The mission also pauses when the tab is hidden. Restart creates a new battle with fresh ammunition, contacts and orders.

The Earth-centered map rotates with Beacon. Movement uses eased orbital arcs and fixed formation offsets for this level. Retasking starts a new arc with no transfer fuel cost. The level uses the flight simulator's five-second combat steps, moving gravity sources, sensor plot, ammunition, defenses and damage model. A straight line through Earth prevents direct battery fire. Missiles can still be fired and may collide with the planet. The defense ends at the deadline, including when shots remain in flight.

## Naval combat plan

1. Make each vessel own its hull, fitted weapons, defensive reserves and emission orders. Validate refits at the shipyard and preserve the design when a ship is restored.
2. Keep the existing guided missile and fleet salvo system. Add a ballistic MAC cannon, a heavy torpedo and carrier strike drones. Resolve flight, misses, point defense, damage and patrol counterfire on the shared simulation clock.
3. Give hulls distinct silhouettes and a configurator that previews capacity, range and defensive tradeoffs.
4. Add ship-centered radar to the main navigation chart. Keep the ship roster, contact reports, silent running, active pulses, individual weapons and coordinated salvos on the shared HUD.
5. Test the model and play through refitting, detection, combat and camera changes on desktop and phone layouts.

## Send two ships at once

1. Choose **Ship simulator**. Aster and Vega start at different points in orbit around the selected body, Earth by default.
2. Keep Aster’s initial Moon destination and 1 G limit. Press **Queue** to confirm the order while time stays paused.
3. Tap **Vega** on the chart or choose it from **Fleet**. Set a destination such as Mars, choose a drive limit and press **Launch fleet**. Both ships depart on the same clock, including any wait for a clear departure. You can also queue both trips and press **Start fleet**.
4. **System** frames the fleet. Tap a ship marker to select it and tap the selected marker again to frame its course. Thin lines connect offset markers to their true positions. Solid paths in other ship colours show confirmed trips. Dashed cyan paths show possible destinations for the selected ship.
5. In **Fleet**, choose a launch body and click **Add ship** to put another ship into orbit at the current simulation time. The roster also lets you select ships outside the current view. It starts collapsed on phones. **3D** and **Chase** follow the selected ship.

Selection during playback leaves all flights running. **Plan trip** and **Replan** pause the whole fleet. Switch ships to compare drafts while paused. Queue any orders you want to keep before restarting time. As the clock moves, unconfirmed calculations expire and previous confirmed orders continue. Previewing a future time moves the other markers to their predicted positions without advancing the clock.

## Form a fleet

1. Open **Fleet**. For a three-ship group, add Lyra at Earth, then select Aster as flagship. Choose **Form fleet**, pick Vega and Lyra, enter a name and choose **Wedge**, **Line** or **Column**. You can have several named fleets in the same session.
2. Choose **Create fleet**. Members must be free of confirmed trips and parked or docked at the same body outside combat. Finish previews first. Assembly clears their drafts and refuels docked ships. Press **Start formation** to rendezvous on the shared clock. Other confirmed trips continue. Pause or change speed as usual.
3. Tap the fleet name in the bottom toolbar to inspect the formation. A star marks the flagship. Dashed connectors show membership and the overlapping circles mark ready batteries. **Chase** follows the group. Select any member to plan a trip for the entire formation. Each member keeps its own target, sensors, hull, weapons and defensive orders.
4. **Protect fleetmates** starts on. If a ship’s own PD cannot fire, the nearest ready escort in its fleet can intercept. Both the protected ship and the missile must be within 3,500 km of that escort. The escort spends its own burst and enters recharge. **PD +2** means two nearby escorts are ready to help. Tap **Protect fleetmates** on a ship to reserve its battery for self-defense.
5. Under **Combat map**, open **Salvo** to preselect your fleet. Edit the temporary firing group without changing the formation. Enemy patrols also fly in wedges and defend one another. The combat log names the firing escort and the ship it protected when both are visible.
6. Reopen **Fleet** to change shape or choose **Add escorts** when other ships are available in orbit. **Leave fleet** detaches the selected member from groups of three or more. **Disband** separates the whole group. Each ship keeps the confirmed itinerary and its remaining fuel. If the flagship is disabled, a surviving member takes command. A lone survivor flies independently.

## Queue a route with refueling stops

1. Select Aster and **Queue** the Moon transfer. Time stays paused. Choose **+ Add leg**, pick Mars and choose **3 G**. The map advances to the predicted lunar arrival for planning. **Start** shows the fuel available for this new leg. Press **Queue** again.
2. Choose **+ Add leg** and target Earth. If the tank cannot cover the trip, enable **Refuel · Mars** to schedule a full tank at Mars and recalculate. **Queue** saves the new leg and its refueling choice. **Cancel** discards both. **Run route** saves the leg and starts all confirmed orders.
3. Open **Leg 1/3** to review arrival times from now, reserves and the final tank. Toggle **Refuel** at any unvisited stop. The planner updates later reserves and rejects changes that would leave a leg short of fuel. **Remove last** trims one future leg at a time. Editing stops pauses the fleet.
4. **Route** fits the complete path in the Sun’s frame. Each number marks a predicted stop. Green markers with a plus indicate refueling. Lavender marks the current leg, cyan marks upcoming legs, grey shows completed legs and a dashed path marks a draft. **Course** zooms into the current or proposed leg.
5. Give Vega a separate route and start the fleet. Each ship continues automatically through its scheduled stops, even at high warp. Refueling takes no time and costs nothing. The clock stops when all trips and engagements have finished. **Replan** replaces the selected ship’s or formation’s remaining route only when confirmed.

## Find and track enemy patrols

1. Open **Ship simulator** at Earth. A solid red diamond marks a hostile that at least one friendly ship can hear now. Tap it to inspect the report in **Sensors**. A short leader connects an offset marker to the measured position.
2. Press **Emit active pulse** to search farther. Look near the Moon for another patrol. A hollow amber diamond marks a single position fix or a lost contact. The label shows how long ago the fleet observed it. An arrow points toward a report outside the viewport.
3. Launch Aster to the Moon and leave Vega at Earth. Watch how engine burns, coasting and enemy transmissions affect the shared contact list. Open **Sensors** to see which ship made the observation, the source and the range at that instant. Tap a report to center it on the 2D chart.
4. Switch ships to see the same shared picture. Friendly ships always remain selectable through the fleet command link. Enemy markers never expose orders, destinations or fuel. A contact keeps its number when reacquired. Course previews hide hostile markers and keep live sensor data frozen.

A coasting ship on normal power is detectable within 80,000 km. A ship burning at 1 G is visible out to about one million km. The actual acceleration determines detection range. Passive listening is silent. An amber radar icon indicates your own burn or recent transmission.

A pulse measures ships within three million km and reveals the sender to listeners within six million km. The scanner recharges in six simulated hours. The receiver can use a pulse interception for one simulated hour. The fleet keeps the last reported enemy position for the rest of the session or until a new sighting replaces it. In the Earth frame that position is relative to Earth at observation time. In the Sun frame it is the observed heliocentric position.

## Configure a warship

Open **Fleet → Shipyard** from the chart or radar. Select a class, a special weapon and one support module. Every hull carries standard missiles. Compare the projected reserves and silent detection range before choosing **Apply refit**. The shipyard works while parked or docked outside combat, after rendezvous and outside trajectory previews. Refitting reloads weapons and defense stores, preserves hull damage and leaves the route and defense orders intact. A restored ship keeps its design. Designs last for this simulator session.

| Hull | Missiles | PD bursts | Decoys | Armor | Role |
| --- | ---: | ---: | ---: | ---: | --- |
| Frigate | 6 | 2 | 2 | 0% | Quietest hull, detectable at 4,500 km with baffles |
| Destroyer | 6 | 2 | 3 | 0% | Heavy MAC mount deals 56 damage |
| Cruiser | 8 | 3 | 1 | 20% | Armored escort with a large magazine |
| Carrier | 4 | 3 | 1 | 10% | Launches a wing of three expendable strike drones |

Baffles halve the silent detection range. Other modules add three missiles, two PD bursts, two decoy packs or ten percentage points of armor. Armor reduces incoming damage before rounding. Hulls share the same transfer drive, dry mass and navigation tank. Their combat stores are separate.

## Use radar and fire control

1. Choose **Radar** in the top navigation bar or **Sensors → Open radar**. The map follows your command ship with positive Y at 000°. The lavender line shows its planned or remaining course. Select a different ship in **Fleet**. Going straight back to **Course** restores your previous pan and zoom for the same ship and destination.
2. Tap a contact label, a diamond or a row in **Contacts** to lock a report. The outer ring shows the selected range. **Auto** fits the lock. Zoom in to 2,500 km or zoom out through fleet and system scales. On radar, tap the range or **Fit view** to return to automatic scale. The chart projects onto the ecliptic. Weapon checks, impacts and the range readout use three dimensions.
3. **Run** starts a listening watch when parked. The fleet clock advances for every ship and clears unconfirmed plans. Queue trips you want to keep first. Zooming preserves the watch. An idle watch continues in 3D or Chase and ends when you return to Course. Flights and active engagements continue until you pause. A live track shows class and hull. A lost contact keeps its last measured position. Open the **Combat log** to see closing speed, estimated flight times and any obstruction on a phone.
4. **Silent** holds offensive fire and active pulses. It reduces detection range while coasting, after a 45-second exposure from your last launch. Drive burns and evasive thrust still reveal you. Point defense stays available. Switch off silent running and use **Pulse** for a wider search at the risk of exposing your position.
5. Choose **Missile** or your fitted weapon. They have independent reloads and reserves. Tap **Salvo** to coordinate a missile attack. **Combat map** gives you a wider view of the firing group. Tap **Evade now** to spend a pack against a detected guided threat. **Evade** toggles automatic maneuvers.
6. Try firing Vega’s MAC at H2. The magnetic accelerator fires an unguided round at 420 km/s relative to the launcher. A live track provides the initial lead. The round bypasses PD, but it can miss a turning target or hit a planet. The direct sight line is an estimate. Moving bodies and gravity determine the actual result.
7. Enemy destroyers, frigates and carriers can answer a special attack with their own fitted battery if they can detect the attacker. The log shows incoming fire and impacts. Silent running can break a subsequent firing solution.

| Weapon | Maximum range | Damage per hit before armor | Reload | Behavior |
| --- | ---: | ---: | ---: | --- |
| Standard missile | 450,000 km | 50 | 75 s | Guided, salvo capable |
| MAC cannon | 48,000 km | 42 or 56 on destroyers | 100 s | Four shots, ballistic |
| Heavy torpedo | 190,000 km | 85 | 160 s | Three shots, slower 15 G seeker |
| Strike wing | 120,000 km | 24 per drone | 210 s | Three wings, each drone flies independently at up to 46 G |

## Fight a patrol

1. Start at Earth and tap the red **H1** diamond, then **Target H1**. You can also open **Combat map** directly. Each ship remembers its own target. Select another contact on the chart or in the target menu.
2. Press **Missile**. A launch needs a live detection or a fix from the current instant within 450,000 km. A stale report needs a new sighting or pulse. Future course previews disable firing.
3. Press **Run** to advance the fleet, even if everyone is parked. Queue trips you want to keep before running. **Pause** freezes the whole engagement. A standard launcher needs 75 simulated seconds to reload.
4. Watch the cyan outbound trails and red incoming threats. Dotted lines project two minutes of friendly flight under gravity with the drive off. Tap the incoming count or latest event for missile thrust, remaining propellant and the combat log.
5. Watch the patrol defend itself. Two standard hits destroy an unarmored target, but a patrol can intercept or evade several missiles. Try coordinating fire from Aster and Vega. Once attacked, a patrol that can hear the shooter may fire back after 20 seconds, then every four minutes for up to three shots. Its missiles keep flying after it is destroyed. Each standard patrol missile deals 35 damage before armor.
6. Dock at a station and choose **Combat map → Service** outside combat to repair and rearm. Losing a ship cancels its orders and transfers command to a surviving ship. Choose **Restore** in **Fleet** to return a disabled ship to its starting orbit.

## Coordinate a salvo

1. Open **Combat map** at Earth, target **H1** and tap **Salvo**. Tap Vega on the chart to add it alongside Aster. Check marks show the firing group. On desktop, Shift-clicking a friendly marker also opens the group. The command ship still controls navigation.
2. Tap ship names in the horizontal strip to include or remove them, even offscreen. Each shows ammunition and either its launch delay or a reason it cannot fire. **All ready** selects eligible ships. Each ship keeps its own route, defense settings and individual target lock.
3. Choose one to three **Waves**. Each ship spends one round per wave and reloads for 75 simulated seconds. **Sync arrivals** delays closer launchers to bring the estimated first arrivals together. Tap it to switch to **Fire together** for simultaneous launches instead. The ETA and spread are estimates. Gravity, target movement, evasive maneuvers and bodies along the flight path can change the outcome.
4. Choose **Launch salvo**. With the default two ships and two waves, the order schedules four missiles. The first launch happens immediately, even while paused. Choose **Run** to advance the countdown and watch the exchange. Tap **Salvo** again to return to individual weapons and defense controls.
5. The order stays on its original target if you change command or select a different hostile. **Cancel** next to the countdown or in the combat log stops the remaining shots. Missiles in flight continue. Pending shots reserve the standard launcher. The special weapon stays available. If a ship loses its firing solution at release, its remaining shots stop and it keeps the unused ammunition.

Each planet and the Moon have a formation of three patrol ships. When an attacked patrol detects missiles from different ships and can hear the shooter, it can coordinate a return salvo with nearby allies. Up to three available launchers concentrate on the same detected ship. Each checks its own range, sensors, reload and ammunition. The HUD shows incoming missiles and keeps future enemy orders hidden.

## Defend a ship

1. Open **Combat map** and select the ship you want to protect. Orders stay with that ship when you switch command. They work while parked and while traveling.
2. **Point defense** (**PD** on phones) starts on. The cyan ring marks its 3,500 km range. It fires automatically to defend this ship and can also protect nearby members of its fleet. Tap to hold fire or rearm the battery. The shipyard shows the burst capacity. Recharging takes five simulated minutes. The progress arc shows the recharge.
3. Enable **Auto evade** before pressing **Run** to cover gaps in PD. Inside 12,000 km, the ship reserves a ready battery for the nearest threat and uses a maneuver pack against one additional missile. If the battery is unavailable it dodges the closest threat. Patrols start with both defenses enabled and the same reserves as your ships.
4. For manual control, pause when an incoming missile appears and choose **Evade now**. The button shows the nearest detected missile aimed at this ship and its distance. This commits one pack immediately, even with PD armed. **Run** resumes motion. You can still be hit if you dodge too early or too late.
5. The decoy draws one missile toward the original course. Watch the purple chevrons, displacement and return timer. Other missiles can still track the ship. Tap the incoming count or latest event to inspect interceptions, successful dodges and damage.
6. Dock and use **Combat map → Service** when the engagement ends. This restores all defensive reserves, both magazines and hull. It preserves your automatic defense settings.

## Plan a trip

1. Choose **Ship simulator**. The default course starts in Earth orbit and targets the Moon. To launch elsewhere, select a planet or the Moon in the explorer before opening the simulator.
2. Open **System** to see available routes. Tap a body or use the destination menu in the toolbar to compare travel times. The planner calculates the selected course first, then fills in the alternatives. **Course** frames the selected route. Drag to pan, pinch or scroll to zoom, and use **Fit view** to recenter.
3. Pick a drive limit from **1 G** to **3 G**. The default is 1 G. Compare **Long coast** with the standard trip. Allowing extra time can save fuel, depending on how the planets move. The destination list shows trip duration and fuel cost as a percentage of tank capacity. The toolbar shows the current tank, required change in velocity (Δv) and fuel left at arrival. A course must cover both burns before you can launch.
4. Follow the solid path from the cyan departure burn through the lavender coast to the amber capture burn. Grey marks a wait for a clear departure. The dashed cyan and gold tracks show where the origin and destination travel during the trip. On Earth–Moon trips, tap **Earth frame** to switch to the Sun’s frame and see both bodies move.
5. Press **Preview** (the play icon beside the timeline on phones) to rehearse a course. Pause and resume the preview, drag the timeline, or tap **Burn**, **Coast**, **Flip** or **Brake** to inspect a phase. The timeline follows Auto playback time so even a short flip is easy to select. Watch the projected fuel, target speed and time remaining while the fleet clock stays paused. Tap the preview time to return to the start. Tap the range or **+** for mass, Δv, burn accelerations, station speed, arrival longitude and UTC arrival time.
6. Choose **Execute course** to start from the frozen departure state, even if the preview shows a later instant. **Auto** gives each burn about three real seconds, the coast 17 seconds and the flip 1.5 seconds, plus two seconds if waiting to depart. With multiple ships it takes the smallest requested time step. A fixed speed can skip short phases in one frame.
7. **Pause** and **Resume** control the clock. Space also works when a button or menu does not have focus. **Replan** freezes the current position, velocity and fuel. **Cancel** restores the previous order, still paused. A blocked course leaves that order intact.
8. At the final rendezvous the ship matches the station velocity and stays docked as other ships continue. Choose **Plan next trip** to leave with the fuel you saved or **Refuel** to fill the tank at the station. Restarting a ship from the details panel returns only that ship to its original orbit with a full tank at the current fleet time.

**3D** shows the ship relative to the reference body. **Chase** follows its orientation, including the engines-off flip. Drag either view to reposition the camera. The earlier direct steering, reverse thrust and impulsive lunar flyby controls have been retired.

### Nearby stars

Wheel, pinch or use the zoom buttons to move beyond the Oort cloud. Zooming far out suspends the whole fleet in memory. **Resume flight** returns to the selected ship. Visits from that map open in a separate tab. Reloading the viewer or leaving the page discards the flight. The bundled snapshot in `src/data/nearby.json` comes from the local CNS5 and NASA catalog via `/api/systems/sol/neighbours?limit=80` on 18 December 2026.

The star button also suspends the fleet. Zooming out on the 2D course first switches to the system chart. Zoom out further to reach the neighbouring stars. Exiting flight restores the explorer clock and view.

## Command navigation plan

The first two milestones established system exploration, numerical ship gravity, a 3D chase camera, a compact phone HUD and lunar planning. The third milestone replaces manual piloting with these steps.

1. **Solve powered transfers.** Work in the existing 3D ephemeris and gravity model. Start from the exact ship state, try a clear departure, then integrate a departure burn, an unpowered coast, a flip and a capture burn. Limit both burns to the selected drive setting (1 G by default, 3 G maximum). Aim for a safe point above a moving, rotating destination and match its velocity. Reject collisions and infeasible plans.
2. **Make orders deterministic.** Run the solver in a worker while paused. The preview and execution share one trajectory. Support pause, resume, time compression, changing the plan from the current state and continuing from arrival. Keep the current order until its replacement is confirmed. Discard stale calculations.
3. **Build the chart.** Open a full-screen 2D navigation map with selectable destinations, projected paths, body motion, flip marker and live ship. Provide route fitting, a wider system view, zoom, touch panning and access to 3D and nearby stars.
4. **Replace the cockpit.** Put destination, thrust, ETA and execution in a compact mobile toolbar. Show progress and the active burn, with expandable details for rendezvous, timing and speed. Remove direct steering and thrust bindings.
5. **Verify.** Check lunar, planetary, retrograde and onward transfers, time controls, drive ceilings, collision rejection, terminal position and velocity. Exercise desktop and touch layouts, map gestures, 3D views, pause and replanning. Run type checking, lint, tests and a production build.

## Fleet navigation plan

1. Share one clock and ephemeris date across ships. Keep parked ships in their launch orbits and arrived ships at their orbital stations while the rest continue. Pause automatically after the last arrival.
2. Keep each ship’s course, drive setting, destination and draft separate. Pause for planning, allow orders to be queued together and never execute a stale preview. Keep any prior confirmed course until a replan is accepted.
3. Draw selectable, color-coded ships and their courses on the 2D chart. Separate overlapping markers at wide scales and keep selection stable when ships move. Make every ship reachable from a compact fleet roster, including ships outside the viewport.
4. Support adding ships, switching the 3D camera, restarting a single ship and suspending the fleet to explore nearby systems. Verify concurrent trips, replanning, staggered arrivals, preview timing and mobile touch input.

## Orbital transfer plan

1. Track both the origin and destination at each trajectory sample. Depart with the ship’s current inertial velocity, aim at a moving orbital station, and match the station’s three-dimensional position and velocity.
2. Solve separate finite departure and capture burns connected by a long unpowered coast under gravity. Reject collisions, unclosed trajectories and commands outside the drive or fuel envelope.
3. Give each ship a finite tank. Use the rocket equation for both burns and carry residual propellant across pauses, replans and arrivals. Offer explicit refueling at a station.
4. Display projected body tracks, burn and coast timing, live fuel, predicted reserves and blocked routes on desktop and phones. Verify independent forward propagation, fleet timing, fuel accounting and touch controls.

## Multi-stop routes and detection plan

1. Chain confirmed transfers per ship. Use the previous arrival time, station, position, velocity and remaining fuel to solve each onward leg. Apply optional refills at arrival and check the whole fuel budget before accepting edits.
2. Keep the fleet clock running through intermediate stops, including at high warp. Make previews read the correct leg for every ship. Preserve confirmed routes when a draft fails or is cancelled.
3. Add a compact route list, planned refueling, leg removal and a 2D overview that shows all legs and numbered stops in a shared frame. Keep the detailed view for individual transfers.
4. Model passive contacts from distance and engine activity. Let a ship pulse to collect a snapshot of more distant contacts while exposing its own position. Keep friendly command markers available independently of sensor returns.
5. Test route continuity, fuel changes, clock jumps, concurrent ships, previews and detection. Exercise the HUD on desktop and phone layouts.

## Enemy fleet and fog of war plan

1. Give the opposition independent orbital patrols on the fleet clock. Patrols listen for drive signatures and transmissions, investigate contacts, scan after losing a signal and return to watch.
2. Share confirmed sightings across friendly sensors. Keep the enemy simulation private and give the HUD only observed positions, timestamps and detection sources. Keep one last known fix per lost contact until it is reacquired.
3. Distinguish live hostiles, single scan returns and stale positions on the 2D chart. Show the observer, time and range at detection in Sensors. Keep friendlies under player control and prevent course previews from revealing future contacts.
4. Verify detection boundaries, patrol decisions, pause and time warp, loss and reacquisition, map projection and mobile controls.

## Fleet combat plan

1. Let each ship select a reported hostile. Check detection, range, ammunition and reload time at launch. Keep previews and old reports out of firing decisions.
2. Give every missile an independent position, velocity, engine and finite tank. Advance it under moving gravity sources. Resolve collisions with ships and bodies, including across time jumps.
3. Give attacked patrols a chance to respond through their own sensors. Apply hull damage and retire destroyed units without exposing hidden patrols or disrupting unrelated orders.
4. Add a close-up combat view with flight trails, threats, target and damage reports, plus touch controls for launch, pause and resume. Support engagements from parked ships.
5. Test firing restrictions, fuel, misses, impacts, retaliation, time warp and fog of war. Play through combat and navigation in desktop and phone layouts.

## Point defense and evasion plan

1. Give each ship a close-range point defense battery with limited bursts and a recovery time. Let the player hold fire or authorize automatic interceptions independently for each ship.
2. Let players arm evasive maneuvers against incoming threats that get past the battery. Use a finite maneuver pack to deploy a decoy, move the ship off its track, then return to the planned position and velocity. Keep confirmed trips intact.
3. Give patrols the same defensive resources and timing. Apply detection, interception, evasion and damage on the combat clock so pause and time warp work consistently.
4. Draw the protected range, interceptions and evasive movement on the chart. Show per-ship orders, reserves and outcomes in the mobile combat HUD without exposing hidden patrols. Replenish defenses during station service.
5. Test saturation, resource limits, misses, counterfire, detection and movement during trips. Play through both sides defending on desktop and phone layouts.

## Coordinated salvos plan

1. Keep one ship in command for navigation. Add a separate firing group with tap selection on the chart, Shift-click on desktop and a compact ship picker for offscreen ships.
2. Share a detected target across the group. Show ammunition, readiness and a choice of one to three waves. Support immediate volleys or stagger launches to bring estimated arrival times closer together.
3. Use the combat clock to dispatch the order. Recheck each launcher and the contact at release, keep individual routes and locks intact, and allow cancellation of remaining shots.
4. Fly patrols in groups and let nearby ships coordinate a response to a detected multi-ship attack. Keep enemy orders hidden and apply the existing missile, point defense and evasion rules.
5. Test selection, launch timing, loss of contact, cancellation, ammunition, AI coordination and time warp. Verify the chart, touch controls and combat log on phone and desktop layouts.

## Fleet formations and mutual defense plan

1. Keep persistent fleets separate from temporary salvo selections. Let the player form several fleets, choose formation shapes, select individual members and split a fleet without losing a confirmed trip.
2. Bring ships together around their shared body on the simulation clock. Fly one itinerary with distinct positions for each member. Carry the offsets through previews, sensor readings, missile launches, evasive maneuvers and docking.
3. Give point defense a chance to cover nearby fleetmates. Check actual range, ammunition, recharge, damage and hold-fire orders. Record who intercepted each threat and protect hidden contacts.
4. Put AI patrols in formation and let surviving escorts continue flying, firing and protecting each other. Show formation membership, assembly progress and defensive coverage on the chart and touch HUD.
5. Test assembly, flight, fuel, splitting, command loss, overlapping defenses, AI behavior and fog of war. Play through formation travel and combat on phone and desktop layouts.

## Flight model and limits

- All eight planets and the Moon are launch sites and destinations. Sol bodies follow approximate Kepler paths. Their positions, masses, poles and rotation periods come from the bundled system. Player ships in transit feel the gravity of every body with a known mass. Ships do not affect the bodies or each other. Visual scaling has no effect on the simulation.
- Each player ship starts in a maintained circular parking orbit with the parent body’s orbital velocity plus its own tangential velocity. The planner targets one of eight idealized equatorial stations at 2.15 body radii or 1.2 times the outer ring radius, whichever is farther. At the arrival date it combines the body’s future velocity with the station’s circular velocity, using the pole to account for retrograde orbits. Arrival longitude is measured relative to the rotating surface with an arbitrary zero meridian.
- The worker in `src/lib/flight/navigation.worker.ts` solves forward from departure and backward from the moving station. It adjusts both acceleration vectors to match position and velocity in the middle of the coast. At least 65% of the time from departure to arrival is unpowered, including a 60-second turn before capture. The drive setting caps each burn’s acceleration. Standard gravity is 9.80665 m/s².
- `src/lib/flight/propagator.ts` uses sixth-order Gauss–Legendre integration with moving gravity sources. Steps are shorter near departure and arrival. Swept spheres approximate surface intersections. The planner can try eight departure times over one parking or station orbit. An in-flight replan starts immediately. The search uses preset trip durations and can miss feasible or more economical routes. It excludes landings, atmospheres, ring impacts and ship collisions.
- `src/lib/flight/fuel.ts` models a fictional drive with 250 km/s effective exhaust speed, a 10,000 kg dry ship and a 20,000 kg tank. The rocket equation gives available Δv as exhaust speed times the natural logarithm of wet mass divided by dry mass. The drive reduces force as mass falls to maintain the commanded acceleration. Only the two burns use propellant. Station keeping and attitude changes are free, as is refueling at a station.
- Each formation uses one reference orbit and one transfer solution. Ships start with full tanks, share the burn and refueling schedule and keep equal fuel reserves. Assembly follows an eased arc around the body. Station keeping maintains fixed offsets in the ecliptic frame. Assembly and station keeping are free, and there is no separate gravity or terrain solution for each escort. Evasion shifts only the individual ship. Splitting copies the itinerary and preserves current offsets for continuity.
- Enemy ships patrol the eight planets and the Moon. Each formation listens, scans on losing contact, moves inward to investigate distant emissions and withdraws from close encounters. Patrols use local two-body Hohmann transfers with impulsive velocity changes. The signature lasts for the equivalent 1 G burn time. They budget fuel for both maneuvers and refill in the outer orbit. The player fleet sets the simulation clock and final pause.
- Detection uses 3D range and an inverse-square signal model. Patrol decisions occur every 30 simulated minutes and at the midpoint of player burns. The simulation also samples patrol arrivals and live frames. Very brief encounters between samples can be missed at high warp. This version omits terrain occlusion, noise and light travel delay.
- Missiles inherit the launcher's position and velocity. Each has a fictional 32 G drive, 100 kg dry mass and 200 kg of its own fuel. It follows sensor observations, extrapolates the last fix when it loses contact and coasts when empty. Combat uses five-second simulation steps under moving gravity. The game counts a pass within 180 km as a hit. Missiles can also strike a body or expire after two hours. Incoming trails disappear outside passive detection range.
- A maneuver pack supplies a decoy and a separate set of lateral thrusters. Four 100-second phases at 3 G displace the ship by up to 294 km and return it to its original position and velocity relative to its planned orbit. This is a scripted offset on the underlying trajectory. It increases the ship’s sensor signature and affects missile launch states and collisions. It does not recompute the orbital transfer, consume cruise propellant or check terrain along the offset. Point defense uses a range check and resolves before hull damage.
- The chart projects the 3D solution onto the ecliptic and rotates it to fit the screen. Earth–Moon trips default to Earth-relative coordinates. Interplanetary trips and System view use Sun-relative coordinates. Symbols are enlarged. Preview and playback use the same trajectory samples and compute fuel from elapsed burn time. Changing time compression leaves arrival and reserves unchanged. Fleet state lasts until you exit the simulator or leave the page.
- Lunar close-ups on `/ship` use the [NASA Goddard CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) by Ernie Wright. The LRO wide-angle camera mosaic supplies color (NASA/GSFC/Arizona State University). Lunar Orbiter Laser Altimeter data supplies terrain slopes (NASA/GSFC/MIT). The shader exaggerates relief slightly for readability and approximates Earthshine. The overview loads first, with 4K detail on approach. To rebuild with ffmpeg and cwebp, place `lroc_color_poles_4k.tif` and `ldem_16_uint.tif` in a folder and run `node scripts/lunar-assets.mjs /path/to/folder`.
- Earth close-ups load [NASA's Blue Marble mosaic](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) from `public/bluemarble-2048.webp`, encoded from the 2048 × 1024 PNG with `cwebp -q 87 -m 6 -sharp_yuv`. Blue Marble data courtesy of Reto Stöckli, NASA/GSFC. The cloud overlay, most planetary surfaces and faint background sky are illustrative. Selectable stellar neighbours come from the catalog.

## Verification

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. The tests cover launch sites, orbital stability, moving gravity sources, collision checks, drive limits, fuel and refills, retrograde stations, replanning, stale worker responses, preview isolation and replay, Auto playback at 30, 60 and 120 Hz, simultaneous departures, staggered arrivals, overlapping markers, restarts, leg continuity, scheduled refills, multi-stop time jumps, passive detection, pulse memory, patrol decisions, shared reports, loss and reacquisition. Combat tests cover launch restrictions, missile fuel, projected paths, missed shots, impacts, retaliation, time warp, defensive range and recharge, decoys, maneuver timing and recovery. Salvo tests check group selection, delayed releases from moving ships, stale contacts, cancellations, ammunition and coordinated counterfire. Formation tests cover rendezvous, multiple fleets, recruiting, previews, splitting in flight, shared batteries, flagship loss and promotion. Shipyard tests cover fitting restrictions, independent weapons, detection after firing, MAC trajectories, armor, torpedo interception and carrier counterfire. Nightwatch tests check independent group assignments, curved routes, salvo cancellation, fog of war, escort coverage, victory and defeat across different clock speeds. Seven routes replay the solution forward to check final position and velocity, then repeat the transfer at half the step size to check convergence.
- Browser checks cover chart selection, repeated taps, timeline preview, both lunar reference frames, fuel during coast, blocked orders, refueling, 3D and chase views, the nearby systems map and return to the explorer. Production Chromium and WebKit checks include concurrent lunar and interplanetary trips, an Earth–Moon–Mars–Earth route, refueling changes, blocked returns, active pulses, enemy markers, stored positions, preview isolation and reacquisition at the Moon. Combat checks exercise targeting, pause, launches, incoming fire, point defense on both sides, automatic and manual dodges, destruction, station service, restoring a disabled ship, group selection, salvo cancellation and AI counterfire. Formation checks include assembling a wedge, inspecting it in 3D and chase view, covering an ally, flying together to the Moon, changing to a line, adding escorts and disbanding. Radar checks include range changes, listening watch, silent running, weapon and contact selection, ship changes, patrol counterfire and returning to the chart. Nightwatch browser checks cover entering the theater, selecting several groups, firing, moving, loss, victory and restart. The HUD is checked at eight viewport sizes from 320 × 568 to 1440 × 900. Touch and screen sizes are emulated.
- The production build still reports a chunk-size warning for the lazy Three.js engine, about 628 kB minified and 163 kB gzipped.
