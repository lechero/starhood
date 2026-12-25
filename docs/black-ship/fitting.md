# Which part goes on which ship

This page is written by `node --import tsx scripts/fitting-table.ts`. Do not edit it by hand.

A part fits when the ship has a mount of its type that is large enough, and when she can power, cool and carry it. The script takes one part off a mount as she was built, puts the new one there and asks the fitting rules. It asks about 56 parts and 142 ships. `src/engine/black-ship/proof.test.ts` asks the same questions on every test run.

## Parts

The three columns count the ships of each universe that can take the part at once, with nothing else changed.

| Part | Size | Mount | Starhood | The New Species | The Black Ship | Note |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Coil gun | XS | fixed or turret | 37 of 46 | 26 of 30 | 56 of 66 |  |
| Coil gun turret | S | turret or fixed | 37 of 46 | 24 of 30 | 42 of 66 |  |
| Kinetic point defense | S | turret | 37 of 46 | 24 of 30 | 41 of 66 |  |
| Small point defense | XS | turret | 37 of 46 | 25 of 30 | 46 of 66 |  |
| Three-sided cannon | S | fixed or turret | 37 of 46 | 24 of 30 | 42 of 66 |  |
| Micro rail gun turret | XS | turret | 37 of 46 | 25 of 30 | 46 of 66 |  |
| Mass driver | M | turret or fixed | 18 of 46 | 20 of 30 | 29 of 66 |  |
| Light laser turret | M | turret | 15 of 46 | 16 of 30 | 29 of 66 |  |
| Heavy laser turret | L | turret | 3 of 46 | 10 of 30 | 18 of 66 |  |
| Particle beam turret | L | turret | 3 of 46 | 10 of 30 | 18 of 66 |  |
| Bow particle beam | XL | fixed | 0 of 46 | 0 of 30 | 3 of 66 | Only a few hulls have a gun along the spine that comes out. |
| Pulse beam cannon | XL | fixed | 0 of 46 | 0 of 30 | 1 of 66 | It is as long as a frigate: a spine mount in a ship of 1,500 m or more. |
| Pulse beam turret | XL | turret | 0 of 46 | 2 of 30 | 2 of 66 | It needs a ship of 5,000 m. |
| Hawk pod | M | bay | 10 of 46 | 12 of 30 | 30 of 66 |  |
| Counter missile tubes | S | bay | 10 of 46 | 15 of 30 | 40 of 66 |  |
| Mine clip | XS | external | 27 of 46 | 18 of 30 | 44 of 66 |  |
| Short-range missile pod | XS | external | 27 of 46 | 18 of 30 | 44 of 66 |  |
| Fighter shield | XS | internal | 37 of 46 | 26 of 30 | 56 of 66 |  |
| Double-layer shield | L | internal | 6 of 46 | 10 of 30 | 18 of 66 |  |
| Large double-layer shield | XL | internal | 1 of 46 | 5 of 30 | 6 of 66 |  |
| Shield capacitor | M | internal | 33 of 46 | 22 of 30 | 31 of 66 |  |
| Hangar field | S | external | 20 of 46 | 17 of 30 | 31 of 66 |  |
| Reactive tiles | S | external | 20 of 46 | 17 of 30 | 28 of 66 |  |
| Reactive armor | L | external | 4 of 46 | 6 of 30 | 5 of 66 |  |
| Drazzan shell armor | L | external | 3 of 46 | 6 of 30 | 4 of 66 |  |
| Great Drazzan shell | XL | external | 0 of 46 | 0 of 30 | 1 of 66 | Two hulls have an outside mount of size XL that comes off. |
| Fighter power cell | XS | internal | 37 of 46 | 26 of 30 | 58 of 66 |  |
| Plasma core | L | internal | 8 of 46 | 13 of 30 | 20 of 66 |  |
| Tri-reactor plasma core | XL | internal | 5 of 46 | 5 of 30 | 12 of 66 |  |
| Antimatter generator | XL | internal | 1 of 46 | 5 of 30 | 8 of 66 | Never leaves the ship it was built into. |
| Heat bank | M | internal | 33 of 46 | 22 of 30 | 31 of 66 |  |
| Large heat bank | L | internal | 13 of 46 | 13 of 30 | 18 of 66 |  |
| Quiet drive | L | external | 4 of 46 | 7 of 30 | 5 of 66 |  |
| Afterburner | XS | internal | 37 of 46 | 26 of 30 | 52 of 66 |  |
| Inertial dampers | XS | internal | 37 of 46 | 26 of 30 | 56 of 66 |  |
| Stealth skin, light | M | external | 19 of 46 | 13 of 30 | 21 of 66 |  |
| Stealth skin | L | external | 4 of 46 | 6 of 30 | 4 of 66 |  |
| Stealth skin, capital | XL | external | 0 of 46 | 0 of 30 | 2 of 66 | Two hulls have an outside mount of size XL that comes off. |
| Active scanner | M | external | 19 of 46 | 12 of 30 | 18 of 66 |  |
| Probe rack | S | bay | 10 of 46 | 15 of 30 | 40 of 66 |  |
| Comm scrambler | S | external or internal | 37 of 46 | 23 of 30 | 40 of 66 |  |
| Cyberwarfare suite | M | internal | 33 of 46 | 22 of 30 | 31 of 66 |  |
| Captain’s chair | XS | internal | 37 of 46 | 26 of 30 | 50 of 66 |  |
| Fighter AI | XS | internal | 37 of 46 | 26 of 30 | 56 of 66 |  |
| Drop pod rack | M | bay | 10 of 46 | 14 of 30 | 31 of 66 |  |
| Boarding pod rack | L | bay | 0 of 46 | 0 of 30 | 20 of 66 | Every other universe builds her large bays into the hull. |
| Mining drone bay | L | bay | 0 of 46 | 0 of 30 | 20 of 66 | Every other universe builds her large bays into the hull. |
| Small fabricator | M | internal | 32 of 46 | 22 of 30 | 29 of 66 |  |
| Full fabricator with ore works | L | internal | 8 of 46 | 12 of 30 | 18 of 66 |  |
| Medicare pods | S | bay | 10 of 46 | 15 of 30 | 41 of 66 |  |
| Brig | S | bay | 10 of 46 | 15 of 30 | 41 of 66 |  |
| Hydroponic garden | M | internal | 33 of 46 | 22 of 30 | 31 of 66 |  |
| Magnetic clamp | S | external | 20 of 46 | 17 of 30 | 31 of 66 |  |
| Ship clamps | XL | external | 0 of 46 | 0 of 30 | 4 of 66 | For a station with an outside mount of size XL. |
| Small ship clamps | L | external | 4 of 46 | 7 of 30 | 5 of 66 | Every other universe builds her large bays into the hull. |
| Landing hall | XL | bay | 0 of 46 | 0 of 30 | 6 of 66 | For a station with a hall of size XL. |

## Ships as built

A ship as built uses about four fifths of what she offers. A ship with free mounts keeps more, enough for a modest part on each. Cooling counts what runs all the time, or everything at once against what she can stand in a fight, whichever is more.

| Ship | Meters | Mounts | Free | Power | Cooling | Mass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Aquilon Mark II | 38 | 15 | 1 | 64% | 52% | 72% |
| Hidden asteroid station | 2,400 | 11 | 4 | 23% | 80% | 80% |
| Beak | 300 | 18 | 0 | 80% | 80% | 80% |
| Cayston corvette | 800 | 28 | 2 | 80% | 80% | 80% |
| Civil defense fighter | 17 | 8 | 1 | 50% | 67% | 80% |
| Compost hauler | 18 | 5 | 2 | 25% | 44% | 66% |
| Escort corvette | 620 | 28 | 2 | 80% | 80% | 80% |
| Heavy corvette | 820 | 30 | 2 | 80% | 80% | 80% |
| Patrol corvette | 400 | 17 | 2 | 80% | 79% | 79% |
| Corvus | 800 | 35 | 0 | 28% | 80% | 80% |
| Transport shuttle D22 | 28 | 7 | 2 | 25% | 25% | 8% |
| Defense satellite | 40 | 2 | 0 | 63% | 80% | 79% |
| Dragonfly | 14 | 4 | 2 | 13% | 67% | 23% |
| Drazzan raiding cruiser | 3,100 | 68 | 0 | 80% | 80% | 80% |
| Drazzan raiding destroyer | 2,000 | 41 | 0 | 80% | 80% | 80% |
| Drazzan fighter | 23 | 8 | 0 | 38% | 67% | 78% |
| Drazzan gunship | 56 | 10 | 2 | 64% | 63% | 61% |
| Drazzan boarding pod | 16 | 1 | 0 | 0% | 50% | 20% |
| Drazzan shuttle | 30 | 5 | 1 | 38% | 38% | 8% |
| Exalted Virtue | 2,900 | 97 | 4 | 80% | 80% | 80% |
| Allure of Jass | 320 | 13 | 6 | 35% | 45% | 33% |
| Gun platform | 120 | 4 | 0 | 80% | 79% | 80% |
| Harrier Mark II | 48 | 17 | 3 | 65% | 62% | 70% |
| Hot drop pod | 12 | 1 | 0 | 0% | 50% | 20% |
| Impaler | 3,100 | 157 | 0 | 80% | 80% | 80% |
| Jamming outpost | 160 | 5 | 2 | 80% | 79% | 80% |
| Life pod | 5 | 0 | 0 | 0% | 0% | 0% |
| Light destroyer | 1,000 | 32 | 2 | 80% | 80% | 80% |
| Longstride into Perfection | 7,000 | 209 | 2 | 80% | 80% | 80% |
| Mantis | 12 | 14 | 0 | 80% | 79% | 80% |
| Mauler | 3,960 | 205 | 0 | 80% | 80% | 80% |
| Mauler Mark IV | 60 | 16 | 2 | 70% | 70% | 75% |
| Mining drone | 6 | 1 | 0 | 50% | 50% | 10% |
| Navy battleship | 5,800 | 220 | 4 | 80% | 80% | 80% |
| Navy cruiser | 2,500 | 67 | 2 | 67% | 80% | 80% |
| Navy destroyer | 1,800 | 62 | 3 | 80% | 80% | 80% |
| Navy frigate | 300 | 20 | 2 | 80% | 80% | 80% |
| Needle | 22 | 10 | 0 | 50% | 67% | 79% |
| Noir Navio | 1,832 | 99 | 1 | 80% | 80% | 80% |
| Orbital drop pod | 7 | 1 | 0 | 50% | 50% | 10% |
| Outpost Kaelen | 700 | 15 | 4 | 47% | 56% | 80% |
| Passenger shuttle | 24 | 3 | 2 | 0% | 14% | 3% |
| Patrol gunship | 120 | 17 | 2 | 79% | 79% | 80% |
| Pirate destroyer | 620 | 26 | 4 | 71% | 78% | 63% |
| Pirate fighter | 18 | 10 | 3 | 25% | 50% | 63% |
| Pirate gunship | 90 | 14 | 3 | 63% | 64% | 63% |
| Pirate heavy freighter | 2,000 | 50 | 4 | 80% | 80% | 80% |
| Pirate light freighter | 260 | 12 | 2 | 69% | 71% | 58% |
| Sensor probe | 4 | 1 | 0 | 50% | 50% | 10% |
| Raptor Mark I | 20 | 11 | 0 | 50% | 67% | 79% |
| Raptor Mark II | 20 | 15 | 0 | 63% | 71% | 79% |
| Rightful Honor | 7,600 | 291 | 0 | 80% | 80% | 80% |
| Revenant | 2,050 | 134 | 0 | 80% | 80% | 80% |
| Rightful Path | 3,400 | 99 | 3 | 80% | 80% | 80% |
| Royal Favor | 140 | 16 | 2 | 80% | 80% | 80% |
| Seagull Mark I | 15 | 8 | 0 | 50% | 67% | 78% |
| Shadow | 1,200 | 54 | 0 | 80% | 80% | 80% |
| Tilgor fighter | 20 | 8 | 0 | 50% | 67% | 79% |
| Station tug | 45 | 3 | 1 | 6% | 44% | 42% |
| Ur Diviner ship | 1,000 | 2 | 2 | 0% | 0% | 0% |
| Volantis orbital dock | 3,000 | 31 | 6 | 80% | 80% | 80% |
| Vulture Mark I | 22 | 15 | 2 | 75% | 67% | 79% |
| Waste container | 40 | 0 | 0 | 0% | 0% | 0% |
| Wood Shaft | 8,000 | 104 | 11 | 67% | 71% | 80% |
| Ykanti freighter | 350 | 12 | 1 | 63% | 79% | 80% |
| Ykanti frigate | 280 | 17 | 1 | 80% | 80% | 80% |

## Noir Navio against others

100 duels each, from 10,000 km, with the parts of the yard. When neither wins, both broke off after half an hour.

| Against | She wins | She loses | Usual length |
| --- | ---: | ---: | ---: |
| Jung destroyer | 100 | 0 | 2 minutes |
| Drazzan raiding destroyer | 100 | 0 | 3 minutes |
| Drazzan raiding cruiser | 98 | 0 | 6 minutes |
| Navy destroyer | 100 | 0 | 3 minutes |
| Navy cruiser | 0 | 0 | 30 minutes |
| Navy battleship | 0 | 100 | 2 minutes |
| Impaler | 0 | 100 | 2 minutes |
| USSS Tripoli | 0 | 100 | 18 seconds |
