# Battle scenarios

There are 23 fights on `/admiral`, five of them [raids for the air wing](#raids-for-the-air-wing). Choose **Operations → Battle stations → Practice** to open the list. During a battle, open **Scenarios** or **View → Scenarios** on a phone. Each exercise opens paused. Choose **Locations** for a new battlefield or **Dogfights** for fighters already in gun range.

## Give orders while paused

Open **Bridge crew**. On a phone, tap the bar under the clock. Select a contact on **Sensors** to inspect it. **Tactical** keeps the existing weapons lock until you issue a new one. Check the estimated hits and flight time before firing from the weapons bar.

- Use **Helm** to evade or plot a move, then **Nav** to choose a burn and return to **Flagship overview**.
- In **Air wing** (CAC), pick the lead and choose **Solo**, **Pair** or **Squadron**. **Protect ship** offers **Defend** for a close screen or **Patrol** for a wider orbit. **Intercept** sends the selected fighters after a specific contact.
- In **Fleet** (Comms), **Select combat ships** leaves the protected ship out of a group attack. Select its row individually to give it orders.

**Timeline → Auto-pause** always stops for newly detected ships and fighters. By default, guided weapons also pause the clock and leave your current station open. Choose **All contacts** to catch railgun volleys too. A missile that drops off radar and reappears won't interrupt the same order twice. **Next event** advances to a decision point. Automatic slowdown is a separate setting.

The first warning can arrive before you see a launcher. The overview fits the incoming fire around the flagship. Sensors groups each weapon type by target. **All tracks** still lists individual rounds. On Sensors, Tactical or Fleet, choose **Cover** beside a ship to prepare an Air wing order. The number shows the guided weapons heading for that ship and the timer counts down to the earliest expected arrival. Check the lead and group size, then choose **Defend**.

When all loaded weapons are blocked, **Pause for shot** watches the flagship's current lock. Resume the clock to wait for an opening. The clock stops as soon as a weapon can fire, even at high speed. Check Tactical's estimate before firing. Changing the lock cancels the watch.

Use the **Zoom level** menu on the ruler to jump to a light-travel range. On a phone, open **View** first. The adjacent **Distance units** menu changes labels without moving the camera. **Auto · light travel** switches from metres and kilometres to light-seconds and larger units. A light-week spans seven days and a light-month is one twelfth of a Julian light-year. The outer ranges use the existing logarithmic Sol chart.

## Practice at another world

Each location has its own clock, flight path, wing, magazines and damage model. The voyage waits while you practice. **Restart battle** resets the ships and varies the encounter. Exiting battle or reloading ends the location drill. The other exercises continue to use Aurora’s current location and can be saved with the voyage.

- **Ceres pursuit** starts 6,000 km from the center of Ceres, closing at 1.40 km/s. Barb and Briar approach from opposite sides of Aurora’s stern. Barb starts 3,000–3,500 km astern and gains 2.4 km/s along your course. Briar starts another 1,100 km back and gains 2.8 km/s. Compare the plotted tracks with the changing range to Ceres. Try a turn with Vigil screening you, then restart and send a squadron to cover the stern.
- **Lunar rescue** starts 963 km above the Moon. The scout Kepler has 65% hull, two incoming missiles and four Jung bombers nearby. Open **Air**, pick a pair of Falcons, tap Kepler, then send **Defend → Rounds**. Send the other pair after the bombers. Kepler’s fate appears in the report as an extra challenge.
- **Mars crossing** starts in a circular orbit 5,100 km from the center of Mars. Crossfire, Spur and Fang start 95,000 km away and may be hidden by Mars. Send the pickets to defend Ardent and use **Next event** to reach first contact. Lock Crossfire when the missile frigate appears. A bearing alone may leave the fleet unable to pursue. Watch for a ranged fix and a clear line past Mars before the two strike destroyers close.

## Practice at your current location

For a close fight, pick **Fighter scramble**, then **Air**, or open `/admiral?cac=scramble`. Nightfall starts 240 km away with four Jung fighters deployed and a missile already headed for Aurora. Pick a picket pair and send **Defend → Rounds**. The other pair can attack a Jung fighter. Resume at 1× to watch the intercept. See [fighter orders and zoom](STORY-MODE.md#commanding-a-raid).

**Falcon screen** starts with three missiles headed for Haven, a 60 km asteroid base. Select Falcon 2, choose **With wingman**, then **Defend → Missiles + → Haven**. Send the second pair after Black Kite’s six bombers. Use **Guns** to watch the inbound rounds and **Close** to check the spacing of the pair.

**Shipyard raid** opens in high orbit. Assign the pickets to defend Pathfinder, your unarmed scout. Use **Next event** to advance to first contact. Find Red Rain, the missile frigate, among the yard crews and silence it before closing with Spindle, the assembly station. Keeping the scout or the base alive is an extra challenge. Both exercises still score Aurora’s survival.

**Battle platform** is a siege. Ton-Emora orbits outside the fleet’s initial gun reach. Her batteries reach 13,000 km. A captain who holds the starting orbit can survive the exercise without disabling her. Coordinate the heavy ships and time the approach around the world’s shadow.

**Recon** gives you four drones for practice. Open Sensors, place a picket on the chart and use the source on the contact plate to check who is watching. Try a silent flagship over Earth and compare the radar link with the firing ship’s line of sight. See [picket orders](ADMIRAL.md#send-a-picket).

## Raids for the air wing

These five are flown from [combat air control](CAC.md), and **Air wing** in the list of exercises shows only them. Every raid is announced with the ship that sent it, and it is over when the last raider is shot down, has turned back or has finished her attack.

| Raid | Level | Goal | What makes it hard |
| --- | --- | --- | --- |
| **First watch** | Easy | No more than one bomber through to Aurora | Nothing. Lt. Park explains the view while you win it |
| **From two sides** | Even | No more than two bombers through to Aurora | Eight from ahead go high and low, eight from behind split left and right |
| **The feint** | Even | Lantern lives, no more than two bombers through | Six fighters come straight at Aurora and turn back. Ten bombers pass wide, then turn in on Lantern |
| **Slow freight** | Hard | Good Fortune lives, no more than four raiders through | She is an unarmed tanker 600 km out. Bombers and fighters come for her from three sides |
| **The long watch** | Hard | Endurance lives, no more than three raiders through | Five raids in half an hour. The squadrons need fuel between them |

Open one with its address: `/admiral?cac=first-watch`, `two-sides`, `feint`, `slow-freight` or `long-watch`.

**What raiders do.** Bombers let go their missiles at just under 300 km, so the fight is won or lost before that. A wave that was given no target picks one at 600 km: the ship with the fewest fighters near her. Bombers turn back when only a third of them are left, fighters when half are. A raider counts as *through* when she has pressed her attack for 45 seconds.

**What helps.** Launch two squadrons at once. Put one flight beside every ship that has to live. Keep the rest on **Defend** and send them when a group is two minutes out. Two flights on a large group are worth more than four that arrive one by one. Whoever sends everything out at once spends the fuel on the way, and that is how the *Beginner* below loses four of the five.

The debrief afterwards says what came of it: raiders and rounds stopped, fighters lost, the lowest tank, the farthest kill, what went well and one thing to try next.

### How often they are won

`node --import tsx scripts/air-raids.ts 12` flies every raid twelve times for each of five watches. *Nobody* launches nothing. *Free* launches both squadrons and lets them choose. *Beginner* does what the first lesson teaches: a guard for a ship that has none, and every other flight at a group as soon as it is out. *Slow* launches after two minutes and looks at the plot once a minute. *Controller* looks every ten seconds.

| Raid | Nobody | Free | Beginner | Slow | Controller | Through: nobody | Through: controller | Fighters lost: controller | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First watch | 0 of 12 | 12 of 12 | 12 of 12 | 12 of 12 | 12 of 12 | 3.3 of 6 | 0.0 | 0.0 | 12.8 |
| From two sides | 0 of 12 | 0 of 12 | 0 of 12 | 12 of 12 | 12 of 12 | 11.0 of 16 | 0.0 | 3.4 | 9.7 |
| The feint | 0 of 12 | 0 of 12 | 0 of 12 | 3 of 12 | 12 of 12 | 2.2 of 16 | 0.0 | 0.6 | 9.5 |
| Slow freight | 2 of 12 | 2 of 12 | 0 of 12 | 10 of 12 | 10 of 12 | 7.0 of 12 | 3.3 | 5.5 | 22.7 |
| The long watch | 0 of 12 | 0 of 12 | 0 of 12 | 12 of 12 | 12 of 12 | 3.4 of 28 | 0.0 | 1.3 | 31.4 |

Run the script again after any change to fighters, their weapons or their orders. A raid is fair when *Controller* wins nearly always and *Nobody* hardly ever.

## Exercises and the voyage

A scenario is an exercise. Aurora starts with full racks (12 missiles, 6 torpedoes) that cost her own store nothing. Nothing in it counts for the story. The default drill also uses training stores. Restart clears simulated damage and preserves any pre-existing damage aboard the live carrier. Story raids, active bounty fights and remote intercepts disable scenario choice and restart. [Operations](ADMIRAL.md) shows returning aircraft and replacements.

In a named exercise, use **Timeline → Next raid** to change the opening before restarting. **Pursuit** works for other scenarios too. The attackers overtake the flagship along her local flight path.

| Scenario | Level | Against | With Aurora and Vigil | Comes in |
| --- | --- | --- | --- | --- |
| Ceres pursuit | Hard | 2 Jung frigates | None | Pursuit |
| Lunar rescue | Easy | Jung carrier with 4 bombers, corvette | Damaged FTL scout, 4 Falcons | Scramble |
| Mars crossing | Even | Missile frigate, 2 strike destroyers | Takaran cruiser, 2 picket fighters | Flyby |
| Rook and Talon | Easy | Wayfarer, Vigil | None | Inbound |
| Fighter scramble | Even | Nightfall with 4 Jung fighters | 4 picket fighters | Scramble |
| Falcon screen | Even | Jung carrier with 6 bombers, missile frigate, corvette | Karuzara, 4 Falcons | Scramble |
| Shipyard raid | Hard | Jung assembly station, engineering ship, miner, yard tug, missile frigate, gunboat | FTL scout, Defender, 2 picket fighters | High orbit |
| Lone frigate | Easy | Jung frigate | None | Inbound |
| War game | Easy | Takaran cruiser, Intrepid | Defender | Inbound |
| Convoy | Even | 2 Jung troopships, tanker, frigate | Aurora EV-01 | Flyby |
| Carrier strike | Even | Jung fleet carrier with 8 fighters, frigate, picket frigate | 4 picket fighters | Inbound |
| Pirate gang | Even | 2 Wayfarers, 2 Vigils | 2 picket fighters | Far side |
| Cruiser duel | Even | Jung cruiser, destroyer, frigate | Takaran cruiser | High orbit |
| Gunboat pack | Hard | 5 Jung gunboats | 2 picket fighters | Low orbit |
| Missile ambush | Hard | 2 Jung missile frigates, picket frigate | Wayfarer | High orbit |
| Torpedo run | Hard | 2 Jung strike destroyers, 2 corvettes | Aurora EV-01 | Inbound |
| Battle line | Hard | Jung battleship, cruiser, 2 destroyers | Defender, Intrepid, Takaran battleship, 2 picket fighters | Inbound |
| Battle platform | Hard | Ton-Emora | Avendahl, Intrepid, Takaran cruiser, 2 picket fighters | High orbit |
| First watch | Easy | 6 bombers in two groups | 24 Falcons, 2 picket fighters | Inbound |
| From two sides | Even | 16 bombers from two sides | 24 Falcons, 4 picket fighters | Inbound |
| The feint | Even | 6 fighters, 10 bombers | Lantern, 24 Falcons, 4 picket fighters | Inbound |
| Slow freight | Hard | 8 bombers, 4 fighters | Tanker Good Fortune, 24 Falcons, 4 picket fighters | Inbound |
| The long watch | Hard | 24 bombers, 4 fighters in five raids | Aurora EV-01, 48 Falcons, 4 picket fighters | Inbound |

## What a ship brings

Every hull flies on the thrust of her own class. A gunboat can pull 1.6 g, Avendahl 0.35 g and Karuzara 0.02 g. The assembly station drifts without thrust. The station, the tug, the scout and Karuzara have no weapons, including point defense.

Hull strength, magazines, salvo size and the number of heavy guns are in `fits` in [battle-scenarios.ts](../src/engine/battle-scenarios.ts). Nobody has published these figures for any of the ships, so all of them are Starhood's own (tier E). A ship with more guns fires more slugs in the same time. The battleship, the cruiser, the destroyer and Ton-Emora have a `line` crew: they open fire with rail guns at 24,000 km and dodge from 14,000 km.

## How they play out

The [fitted ranges](HARDPOINTS.md#tactical-reach) change which ships can engage across an orbit. A static gunner can miss an entire firing window. The scenario script exercises both passive defense and a gunner who holds the original orbit. Use `node --import tsx scripts/battle-scenarios.ts 1` for one run per captain and scenario. Compare like seeds when tuning the encounters.

A smoke test with seed 1 covered all 18 scenarios with both captains. Gunboat pack sank Aurora in both runs. In Cruiser duel the gunner saved her with 93% hull. Neither captain traded a shot with the platform. Ceres pursuit exposed a crew counting torpedoes it had no tubes to fire. After excluding those rounds, a repeat ended in 2.5 hours with 1% hull under passive defense. The gunner defeated both raiders with 8% hull. A single seed tells little about the odds across different openings.

### Historical baseline before fitted ranges

Every scenario was simulated 20 times with nobody at the guns and 20 times with a gunner who fires, dodges and launches the squadrons but never moves the ship. All 720 battles ran to completion on 2026-12-26, with rail guns that reach 36,000 km at 360 km/s. Replay them with `node --import tsx scripts/battle-scenarios.ts 20`, or add the ids of the ones you want. Each captain faces the same 20 seeds.

| Scenario | Aurora held: nobody | Aurora held: gunner | All beaten: gunner | Her lowest hull: gunner | Own ships lost: gunner |
| --- | --- | --- | --- | --- | --- |
| Ceres pursuit | 45% | 95% | 95% | 10% | 0.1 |
| Lunar rescue | 100% | 100% | 100% | 95% | 0.0 |
| Mars crossing | 100% | 100% | 65% | 99% | 0.8 |
| Rook and Talon | 100% | 100% | 100% | 96% | 0.1 |
| Fighter scramble | 100% | 100% | 100% | 98% | 0.0 |
| Falcon screen | 35% | 100% | 100% | 95% | 0.7 |
| Shipyard raid | 100% | 100% | 20% | 98% | 0.7 |
| Lone frigate | 100% | 100% | 95% | 100% | 0.0 |
| War game | 100% | 100% | 80% | 100% | 0.0 |
| Convoy | 100% | 100% | 60% | 98% | 0.7 |
| Carrier strike | 100% | 100% | 30% | 96% | 0.4 |
| Pirate gang | 100% | 100% | 45% | 95% | 0.2 |
| Cruiser duel | 100% | 100% | 95% | 94% | 0.9 |
| Gunboat pack | 40% | 90% | 0% | 67% | 0.2 |
| Missile ambush | 100% | 100% | 80% | 100% | 0.9 |
| Torpedo run | 100% | 100% | 20% | 97% | 1.1 |
| Battle line | 85% | 95% | 70% | 79% | 1.4 |
| Battle platform | 35% | 35% | 35% | 35% | 3.6 |

The original level ratings used these results. **Easy** is won with hardly a mark, **Even** costs plating or the odd ship, and **Hard** costs a ship nearly every time, or now and then Aurora herself. In this earlier version, Aurora survived seven of 20 gunner runs against the platform. In Shipyard raid, Aurora survived all 20 gunner runs but the gunner cleared the yard just four times. Try maneuvering to cut off the retreat.

A battle also ends when the last raiders have broken off without the fuel to leave, nobody has fired for six hours and none of ours is on the way to finish them. After a day, two forces coasting out of reach can also disengage after six hours without fire.

## Adding one

1. Add an entry to `exercises` in [battle-scenarios.ts](../src/engine/battle-scenarios.ts). Up to six ships against her and up to four beside her. Give each a name no other ship on the chart has. For an independent exercise, set `location.world` and `location.radius` in km. Add `location.approach` for radial and transverse speeds in km/s, or omit it to start in a circular orbit.
2. A class that has not fought in a scenario yet needs a row in `fits`, and her thrust in `src/lib/flight/ranges.ts`.
3. Run `node --import tsx scripts/battle-scenarios.ts 20 <id>` and set the level by what it prints.
4. An exercise for the air wing has a `raid` as well: the goal, whom to keep, how many may get through, and its waves, each with a bearing, a distance, a speed and a tactic (`Straight`, `Split`, `High and low`, `Feint` or `Late turn`). They are flown by [air-raid.ts](../src/engine/air-raid.ts). Measure it with `scripts/air-raids.ts 12 <id>`.
5. `battle-scenarios.test.ts` checks the ships, and `battle-simulation-easy.test.ts`, `-even` and `-hard` play each scenario of their level to its end.
