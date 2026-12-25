# Battle scenarios

Twelve fights to pick from on `/admiral`, each with other ships in it. Open **Battle** and press **Scenarios**. On a phone it is under **View**. Pick one and the battle starts over with those ships, on a whole Aurora, with the clock paused.

A scenario is an exercise. Aurora fights it wherever she is, with full racks (12 missiles, 6 torpedoes) that cost her own store nothing. Nothing in it counts for the story. Damage she takes stays until a restart makes it good, as in the usual exercise. A raid of the story comes first: while one is on, no scenario can be picked.

**Next raid** still says how they come in. A scenario sets it to its own way, and you can choose another before you restart. The battle and its scenario are saved with the voyage.

| Scenario | Level | Against | With Aurora and Vigil | Comes in |
| --- | --- | --- | --- | --- |
| Rook and Talon | Easy | Wayfarer, Vigil | None | Inbound |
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

## What a ship brings

Every hull flies on the thrust of her own class, from 1.6 g for a gunboat to 0.35 g for the Avendahl. That holds for every battle, story raids and intercepts included.

Hull strength, magazines, salvo size and the number of heavy guns are in `fits` in [battle-scenarios.ts](../src/engine/battle-scenarios.ts). Nobody has published these figures for any of the ships, so all of them are Starhood's own (tier E). A ship with more guns fires more slugs in the same time. The battleship, the cruiser, the destroyer and Ton-Emora have a `line` crew: they open fire with rail guns at 24,000 km and dodge from 14,000 km.

## How they play out

Every scenario was simulated 20 times with nobody at the guns and 20 times with a gunner who fires, dodges and launches the squadrons but never moves the ship. Run on 2026-12-25 with `node --import tsx scripts/battle-scenarios.ts 20`. All 480 battles came to an end.

| Scenario | Aurora held: nobody | Aurora held: gunner | All beaten: gunner | Her lowest hull: gunner | Own ships lost: gunner |
| --- | --- | --- | --- | --- | --- |
| Rook and Talon | 100% | 100% | 100% | 97% | 0.1 |
| Lone frigate | 100% | 100% | 95% | 100% | 0.0 |
| War game | 100% | 100% | 90% | 99% | 0.0 |
| Convoy | 100% | 100% | 85% | 98% | 0.7 |
| Carrier strike | 100% | 100% | 40% | 95% | 0.4 |
| Pirate gang | 100% | 100% | 45% | 95% | 0.3 |
| Cruiser duel | 100% | 100% | 80% | 91% | 0.8 |
| Gunboat pack | 45% | 85% | 0% | 60% | 0.3 |
| Missile ambush | 100% | 100% | 75% | 100% | 0.9 |
| Torpedo run | 100% | 100% | 25% | 97% | 1.2 |
| Battle line | 85% | 95% | 65% | 85% | 1.4 |
| Battle platform | 35% | 50% | 50% | 37% | 2.9 |

The level follows from this. **Easy** is won with hardly a mark, **Even** costs plating or the odd ship, and **Hard** costs a ship nearly every time, or now and then Aurora herself. Raiders who are not beaten have run for home.

A battle also ends when the last raiders have broken off without the fuel to leave, nobody has fired for six hours and none of ours is on the way to finish them.

## Adding one

1. Add an entry to `exercises` in [battle-scenarios.ts](../src/engine/battle-scenarios.ts). Up to six ships against her and up to four beside her. Give each a name no other ship on the chart has.
2. A class that has not fought in a scenario yet needs a row in `fits`, and her thrust in `src/lib/flight/ranges.ts`.
3. Run `node --import tsx scripts/battle-scenarios.ts 20 <id>` and set the level by what it prints.
4. `battle-scenarios.test.ts` checks the ships, and `battle-simulation.test.ts` plays each scenario to its end.
