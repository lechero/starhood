# Aurora systems on /ship

Open **Systems** beside the fuel gauge, or **Decks → Bridge → Systems → Open power grid**. Select a row or a labeled region of the hull. The amber ring marks the control location. The room button takes you there. The system strip in each room takes you back to its circuit. Choose **Lore** to open the refit record and try an exercise tied to each reference. On small screens, switch between **Systems**, **Inspect**, **Drills** and **Lore**.

## Which Aurora?

Starhood combines the measured Explorer hull and flight deck with the later bridge and hybrid shield. The working grid models 49 circuits. The standard wing has 48 Eagles, with four assigned to escort and four on ready reserve. Each closed bay fits 24 folded Eagles or 20 larger interceptors.

[Ryk Brown’s technical poster](https://frontierssaga.com/wp-content/uploads/2013/07/UES-Aurora-CV-01-Poster-1920x1280.jpg) lists four quad railguns, sixteen mini railguns, four forward and two aft torpedo tubes, one quad missile launcher, 60 torpedoes and 120 missiles. The game keeps those magazine capacities and adds two quad banks ahead of the bridge. The published specifications give no count or position for bow plasma turrets. Starhood places two on raised turntables with retractable bore caps.

Every row below names its evidence tier. The letters are those of [`canon.ts`](../src/engine/aurora/canon.ts), which holds each measurement with its tier and source.

| Tier | Meaning |
| --- | --- |
| A | Official: the author's published drawings, spec sheet, renders and book descriptions |
| B | The author's own forum answers |
| C | Fan wiki, unverified. Nothing in Starhood rests on one |
| D | Measured or inferred by Starhood from tier A |
| E | Starhood invention |

| Evidence | Tier | Decision in Starhood |
| --- | --- | --- |
| The public synopsis of [episode 1, *Aurora: CV-01*](https://play.google.com/store/audiobooks/details/Ryk_Brown_Aurora_CV_01?id=AQAAAABriG-IFM) introduces the secret propulsion project. [Episode 7, *The Expanse*](https://books.google.com/books/about/Ep_7_The_Expanse.html?id=R5PHngEACAAJ) describes the repaired ship with additional technology. | A | The field manual separates the jump apparatus from the ordinary propellant drive. |
| [Brown on Explorer refits and reactor assignments](https://frontierssaga.com/community/frontiers-saga-tech-talk/question-jump-drives-the-eapd-and-antimatter-power/) describes four antimatter plants, two backup fusion plants, paired jump systems and the charging constraint. The refit displaced the old linear FTL installation. | B | One active port and starboard pair. Each side needs storage and a generator. Only one bank can charge from a given main plant at once. Fusion supports ship services. The later double-pair capability discussed for Celestia is outside this fit. |
| [Brown on jump geometry](https://frontierssaga.com/community/frontiers-saga-tech-talk/inconsistancy-that-bothers-me/) and the [tactical discussion](https://frontierssaga.com/community/general-discussion/military-tactics/paged/2/) describe velocity continuity and the hazard of intervening mass. | B | The test range checks the entire straight segment against a virtual planet, projects the displacement along the indicated heading and preserves entry speed. Both banks discharge together only after a clear test. |
| [Brown on the origin of the hybrid shield](https://frontierssaga.com/community/frontiers-saga-tech-talk/jumping-inside-shields/) distinguishes the early Takaran energy defense from the later combination with captured Jung technology. | B | The hybrid layer stops more plasma than kinetic energy. Countermeasures and mini railguns intercept missiles before shields and armor absorb the remainder. |
| [Official technical drawing](https://frontierssaga.com/aurora-technical-details/) and [deck schematics](https://frontierssaga.com/aurora-ship-schematics/) | A, D | The spec block gives 1,477 × 500 m, the armament and the gunmetal finish. Starhood measured the hull every 20 m and each fixture from the six sheets: the reactor domes, quad rail gun tunnels, heat exchangers, missile doors, the apron, the main hangar, the two closed fighter bays and the bridge citadel. The deck heights are inferred from the waist level, and the rooms on decks C to H are Starhood's. |
| [Mount placement](https://frontierssaga.com/community/frontiers-saga-ship-designs/great-idea/) and [fighter alleys](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) | B | Torpedo tubes sit on the lateral shoulders, behind flush doors in the armor. Retractable wings allow tighter Eagle parking. Fighters and shuttles share a [flight model](SHIP-ART.md#watching-a-launch-or-landing) and keep their separate launch corridors and berth clearance rules. |
| The registry and the hull number | E | UES-AURORA-CV-01 runs along each aft shoulder and CV-01 stands on each shoulder of the forebody. The name and number are the ship's. The drawings do not place any lettering, so the positions and the stencil style are Starhood's. |
| Additional weapons | E | The paired bow plasma turrets, two extra missile banks and flak canisters are Starhood refits. The original quad launcher stays between the lifts. |
| The shield envelope | B, E | The author describes a field that hugs the hull. Its shape is Starhood's: two lobes, the aft one over the reactor domes where the hull is widest. |

Author answers and the official plans establish the hardware. The public book descriptions establish context. Reader proposals in the forums are not specifications. Starhood supplies the compartment assignments, support functions, balancing values, damage outcomes and times. The flight model retains its existing trajectories and propellant budget. Power units (PU) are relative game units with no conversion to watts.

## Watch procedures

- **Cruise** reconnects the normal equipment and places the two fusion generators on standby. The undamaged ship normally draws 236 of 400 PU at a quiet berth. At 3 G it draws 389 PU before any charging, weapons or repair demand.
- **Battle** brings both backups online and frees power by taking the jump systems and selected workshops offline. Try a missile salvo with and without the mini railguns and countermeasures.
- **Jump prep** frees power from weapons, defenses and lower-priority consumers and starts charging. It drops the shields. A long jump test costs 80% of each bank, leaving an escape reserve if both were full. A short hop costs 20%. The blocked path demonstrates why a clear endpoint alone is insufficient. Tests use a virtual corridor and leave the actual Sol position, flight clock, destination and fuel alone.
- **Emergency** starts both backups and isolates nonessential loads and all four main plants. The emergency team can still make manual repairs during a total blackout. Select **Cruise** to return to the normal layout. Presets preserve accumulated damage.
- **Damage control** applies persistent simulated hits at berth. **System fault** trips whichever circuit is selected. **Alerts** filters the directory. Repair damaged prerequisites first. Follow the **Needs** links to trace a fault. Three parties work at once, one to a job. Reassignment preserves progress. **Damage plot** opens the [damage control board](#battle-damage-and-damage-control).

## Operating limits

Generators report available supply. Consumers report actual draw and the power needed in the current state. Essential services run first, then any manually prioritized load and its dependencies, then the remaining consumers in priority order. A shed consumer draws zero and reconnects when enough power returns. A blocked one waits for an upstream service. Bank charging uses spare power last. Each active charger reserves 65 PU from a distinct, capable main reactor.

Below 25% health a unit trips. Reactor output scales with integrity and halves after loss of cooling. The weakest motor limits thrust. Departure checks the selected peak burn, hull integrity, navigation, life support and any recoveries still needed. During transit the interlock rejects orders that would invalidate the committed burn. Previews never move the live craft. Flight operations, gunnery, mining orders and refueling check their own circuits.

Repair and recharge run on the equipment clock while the page is visible, including while orbit is held. Time acceleration, course scrubbing and offline catch-up do not advance them. The bench repair figure is 2–12 health points per second depending on support. A party in the field restores a circuit at 30% of it and plating at 4%. Air failure draws down the emergency reserve. An exhausted reserve triggers a warning. The sandbox does not simulate crew fatalities.

The local flight save carries breaker positions, damage, fires, open hull, scars, each party's job and place, charge levels and the last six engineering events. A save from before the parties opens with its repair order on Alpha. Old saves start with the default grid. Resetting the flight also resets equipment. Living Sol careers remain separate.

## Shield operations and impact review

**Flight deck → Lower shields** isolates the generator and dumps its charge. **Raise shields** reconnects it if the grid can supply the cooling, computer and generator loads. The field gains four percentage points per second up to generator health. It draws 37 PU while charging and 23 PU at capacity. **Layers → Shield envelope** only controls the visual overlay in Ship and Cinematic.

**Flight deck → Shield drill** takes a snapshot of the grid. Compare **Test at 25%** and **Bypass field** at the same instant, then scrub through the hit from the Hull, Approach or Impact camera. The exercise leaves the saved ship alone.

| Incoming fire | Defense at full charge | System behind the armor |
| --- | --- | --- |
| Plasma hit | Up to 78% of 104 energy units | Sensors |
| Missile salvo | Point defense stops 18 units and countermeasures divert 12 when available. The field absorbs up to 56% of the remainder of 117. | Drive 4 |
| Rail strike | Up to 40% of 91 units across two hits | Quad railguns |

Absorption rounds down and cannot exceed available charge. The remaining energy damages the listed system. The hull takes half that loss, rounded up. These values and strike locations are gameplay choices.

**Ship systems → Damage control → Run drill** at berth applies the incident once and saves it. The recorded review plays the original readings while the equipment clock continues. Replaying never applies another hit. **Damage control** returns to the affected circuit for repairs. Hull integrity can be repaired separately. A strike that costs plating leaves a scar and a fire where the replay shows its heaviest contact land. It opens the hull there when the plating lost 18 points or more. A fault or a coolant leak trips its circuit and starts nothing.

## Battle damage and damage control

A hit on Aurora lands on one point of her plating, on the side the fire came from. Distances below are hull units: the keel runs 236 of them, bow to stern. Every figure in this section is a gameplay choice.

- **The field.** It stops up to 78% of gunfire, 56% of a missile and 40% of a torpedo. Each point stopped costs 2.5 points of charge.
- **The hull.** Hull integrity loses 75% of what gets through. Circuits behind the plating lose up to one and a half times it, falling off with distance over 16 units plus 0.9 per point. The nearest circuit always loses at least half.
- **Fire.** A warhead starts one 20% of the time, plus 2.5 points per point through, to at most 85%. Gunfire rarely does. A fire burns the circuits within 9–25 units and the plating over it. Left alone it grows 1.4 points a second on the ship's air. At 85 it takes the frames 18 units along the keel. It dies with the air off, or beside enough open hull.
- **Open hull.** Ten points through can hole the plating. An open hull bleeds the air reserve, the plating and the circuits within 14 units until a party seals it.
- **Scars.** Each warhead that gets through marks the plating. The hull keeps the last twelve. They go when hull integrity is back to 100%.
- **Bounds.** At most eight fires and breaches at once. A second hit on the same frames feeds the one already there.

Three parties, **Alpha**, **Bravo** and **Charlie**, walk the keel at 8 units a second, or 11 with gravity plating up. With every support circuit up a party takes 2.4 points a second off a fire and 1.8 off a breach. With none it manages a quarter of that. A fire party beside open hull works at 60%. A repair inside a fire goes at a quarter speed.

With **Auto** on, the damage control officer sends each idle party to the most urgent job near it: fire, then open hull, then a tripped circuit, then the essential bus and the hull, then the worst hurt. A second party joins a fire of 50 or more when nothing else waits. Sending a party yourself takes that job from whoever held it. Standing a party down from a job puts the parties on manual orders.

**Bridge → Systems → Damage control**, the battle bar's **Damage** button and the console's **Damage plot** all open the board. It shows hull, field and air, the plan of the ship by section, each fire, breach and scar, the parties and their routes, the damaged circuits in triage order and the engineering log. **A**, **B** and **C** beside a job send that party.

### In battle

- Aurora's hull in a battle is her own hull integrity. Damage outlasts the battle and is repaired like any other. A hull below 20% goes into battle with emergency plating at 20%.
- The battle bar names where each hit landed and what it started. **Field held** means nothing got through.
- Missile cells or torpedo tubes that have tripped refuse the order. Point defense that has tripped stops nothing. Thrust follows the mean health of the four drives.
- Restarting an Admiral exercise resets simulated damage. Use Damage control to repair the live ship. Pausing it holds the parties and the fires.
- A warhead on another capital ship can cripple her drive, to no less than 40% thrust, or a battery, to no less than half its rate of fire. The bar says which.
- Other capitals show their wounds where the fire came in. A capital that is lost breaks in two and drifts for nine seconds. The camera stays with a followed ship until she is gone.

The hull shader chars and pits each scar and lights the plating round a fire. Fires throw sparks and breaches vent. With reduced motion the marks stay and nothing moves.

## Industry

**Industry** in the mode bar opens her economy, prospecting, fabricator bays and stores. Flight ops, Systems and Port each carry a row that opens it on its own tab. All of it is a gameplay choice (tier E), saved with the flight and run on the voyage clock, so nothing moves while the clock is held.

- **Economy.** The whole chain on one board: ore on its way, the bunkers, the components, and what they are for. The line at the top says what she is short of and whether the bunkers can cover it. Picking a product draws what goes into it, and says what an order takes, what is missing and when it would be done. The bay plan shows every job on order, bay by bay. The same view is the **Production** tab of the Economy board in `/admiral`.
- **Prospecting.** Each flight charts its own eighteen fields in the main belt. A field’s spectral class shows from afar and hints at what it holds. Only a scout on station finds out, and about a quarter are barren. A harvester can be sent only to a deposit a scout has found. Each run brings home one lift of rock, less the waste of a lean grade, and a standing order repeats the run until the deposit is worked out or the bunkers are full. Craft keep the planner’s own flight times, so a carrier lying in the belt turns weeks into days. Fields and craft show on the solar chart, where a field can be picked.
- **Fabrication.** A job is paid for from the bunkers when it is ordered and worked by the first free bay. The bays stand idle while the Fabrication circuit is offline. They build fighters and their components, missile and torpedo reloads, more scouts, harvesters and bays, and six refits of three tiers each. Each tier costs and takes as many times more as its number. Up to 80 jobs can stand on order.
- **Fighters.** An Eagle takes an airframe, an engine, an avionics set and a gun pair. A Corinari takes a second gun pair, and a Takaran a second engine. An order for fighters also orders the components she lacks, all or nothing, and the fighter waits in the queue until they are made. Components can be built ahead, up to 24 of each. The avionics need platinum group, so a wing can’t be rebuilt without the fields.
- **The wing.** A full wing is 48 Eagles, 40 Corinari or 40 Takarans, with up to 12 spares of each. A fighter lost in battle is gone from the wing she carries, and the save keeps it. Her seat stays empty until a spare or a new fighter takes it, which happens as a fight opens or once the last one is over. Battle scenarios picked by hand fly a full wing and cost nothing.
- **Stores.** Five materials: the four her rigs mine, and platinum group, which comes only from the fields. Ore from her own rigs in the cargo hold can be struck down into the bunkers.
- **Battle.** The ready racks are filled from the magazines as a fight opens, and every round fired leaves them until a bay builds another. Ready racks and Sensor array refits raise the ready load and the reach of radar and infrared.

## Local work

**Manage** in the `/admiral` dock opens the work of the world she circles: what can be gathered, what can be carried and what can be owned. It shows while she is in orbit or within a quarter of an AU of a belt field. Operations and the Port station always carry it. All of it is a gameplay choice (tier E), saved with the flight.

Two clocks run here. Gathering keeps the voyage clock, like the rest of her industry. Cargo jobs and stations keep the market clock, a shift every two minutes of real time, so running the voyage fast earns nothing.

- **Resources.** Every world has three or four sites. They are leaner than a belt lode, but close, and each renews by about a fortieth of its reserve a day. The last site of each world has to be proven by a scout. Harvesters repeat a run until she leaves the world, the site is worked out or the bunkers are full. The same craft fly to the belt.
- **Cargo jobs.** Six postings stand at each world. Four move goods from one station to another, and two ask for material out of her bunkers. Give each job its own craft: a Petrel, a lighter from a station she controls, or the charter lighter, which keeps 35% of what it carries. Several craft share a load trip by trip, and any number of jobs run at once. She can’t depart while a Petrel is on a job. Lighters and charters finish without her.
- **Stations.** Buy any share of a station, up to the whole of it. A share pays its part of the takings every shift, for up to three hours while the save is closed. Selling gives back 85% of what it is worth. **51%** gives control, which upgrades need. The third level of an upgrade needs sole ownership.
- **Upgrades.** Docking arms raise the takings by 30% a level. A lighter bay adds one lighter a level. An ore line works local ground every shift and stores up to 500 kg a level for her to load. Each costs credits and material, and what the station has in store goes in first.

## The watch

The system is cut into four zones by distance from the Sun. The inner worlds are safe to trade and explore from, and every threat lies further out. All of it is a gameplay choice (tier E).

| Zone | Reaches to | Who is there |
| --- | --- | --- |
| Patrolled space | 1.9 AU | Police cutters, at Venus, Earth, the Moon and Mars |
| The frontier | 4.5 AU | Nobody. The belt, and every field a scout can prospect |
| The outer reaches | 14 AU | Raiders at Jupiter and Saturn, and one cutter at Jupiter |
| Jung-held space | Beyond | The Jung fleet, at Uranus and Neptune |

- **Police.** Ten cutters. Seven keep a beat: two round Earth, two round Mars, and one each round the Moon, Venus and Jupiter. Three run the lines from Earth to Mars, Venus and the Moon.
- **Pirates.** Five raiders lie up at two havens, Carme Roost at Jupiter and Phoebe Deep at Saturn, and prowl the orbits of those worlds. None comes inside the belt.
- **The Jung.** [Where the fleet lies](JUNG-FLEET.md). No Jung hull comes inside the reaches.
- **On the charts.** The solar chart draws a ring where each zone ends, and marks every contested, lawless or Jung-held world with who is there. The `/admiral` header names the zone Aurora is in and the standing of the world she circles. The battle bar calls battle stations a fleet exercise in patrolled space, and a raid or a Jung patrol beyond it.

Cutters and raiders are part of the working traffic. They show on the charts and in the view. A battle begins when the player opens one or intercepts a raider. It is then fought around the world Aurora is at, as [Battles at true distances](SHIP-ART.md#battles-at-true-distances) describes.

`/admiral` can tell a story over all of this, with a task force of her own and raids on the Ceres claims. See [Story mode](STORY-MODE.md).

## Where to edit

- [Measured hull, fixtures and evidence tiers](../src/engine/aurora/canon.ts) and the [deviation test](../src/engine/aurora/canon.test.ts)
- [Equipment, references and dependencies](../src/lib/flight/aurora/manifest.ts)
- [Grid allocation, damage, repairs and jump tests](../src/lib/flight/aurora/grid.ts)
- [Hits, fires, open hull, parties and triage](../src/engine/aurora/damage.ts), their [tests](../src/engine/aurora/damage.test.ts) and the [damage control board](../src/components/ship/DamageControl.tsx)
- [Scars, fires, sparks and blasts on the hull](../src/engine/aurora/damage-effects.ts), the scar and break-up shader in the [hull material](../src/engine/aurora/mesh.ts), and [wounds and wrecks in the battle view](../src/engine/vessel-battle-view.ts)
- [Battle hooks for armor, readiness, crippling hits and wrecks](../src/engine/vessel-battle.ts) and the [deck's adapter](../src/components/ship/ShipDeck.tsx)
- [Room, station, battery and flight assignments](../src/engine/aurora/systems.ts)
- [Control console](../src/components/ship/SystemsConsole.tsx) and [hull map](../src/components/ship/SystemsMap.tsx)
- [Shield timeline](../src/engine/aurora/shield-run.ts), [field shader](../src/engine/aurora/shield-field.ts) and [impact tests](../src/engine/aurora/shields.test.ts)
- [Operating tests](../src/engine/aurora/systems.test.ts) and [save tests](../src/components/ship/ship-store.test.ts)
- [Industry rules, fields, recipes and refits](../src/lib/flight/ship-industry.ts), its [tests](../src/lib/flight/ship-industry.test.ts), the [board](../src/components/ship/IndustryBoard.tsx) and the [chart layer](../src/engine/prospect-chart.ts)
- The watch: [zones and standings](../src/lib/vessel/security.ts), the [cutters, raiders and havens](../src/engine/harbour.ts) in the traffic roster, and the [chart layer](../src/engine/security-chart.ts)
- [Components, fighters and wing sizes](../src/lib/flight/ship-assembly.ts), the [economy figures](../src/lib/flight/ship-balance.ts), their tests ([assembly](../src/lib/flight/ship-assembly.test.ts), [balance](../src/lib/flight/ship-balance.test.ts)), and the [economy view](../src/components/ship/EconomyView.tsx) both boards show
- Local work: [sites](../src/lib/flight/ship-sites.ts), [cargo jobs](../src/lib/flight/ship-hauls.ts), [station prices, takings and upgrades](../src/lib/flight/ship-holdings.ts), [buying and building](../src/lib/flight/ship-estate.ts), the [station catalogue](../src/lib/flight/ship-stations.ts), the [board](../src/components/ship/ManageBoard.tsx) and its [plot](../src/components/ship/ManagePlot.tsx)
