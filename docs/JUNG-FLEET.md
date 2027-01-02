# The Jung fleet

Sixteen Jung ships, two Jung small craft, the Jung fighter and the battle platform Ton-Emora are built. Each is in the encyclopedia: the sixteen ships under **Ships**, the bomber and the comm drone under **Small craft**.

**No Jung hull lies at Earth.** The battle line, its train and Ton-Emora stand off Neptune, the system’s outermost port. The frigate, the picket, the corvette and the gunboat keep a picket line at Uranus. To meet them, take Aurora out to either world, open **Tactical** and tap a contact. [The watch](AURORA-SYSTEMS.md#the-watch) says who holds the rest of the system. The anchorage and the picket line are set in [jung-fleet.ts](../src/engine/jung-fleet.ts). To fight them without the voyage, pick one of the [battle scenarios](BATTLE-SCENARIOS.md).

**Every hull on this page is Starhood’s own design.** Ryk Brown’s Frontiers Saga names some of these classes and draws almost none of them. The battleship is drawn: the author has published a painting and renders of his own model. That design is his artwork, so we did not copy it. Our battleship is a different ship.

## Which classes come from the books

Nobody on this project has checked the books themselves. What follows comes from the author’s site, its forum and the fan wiki.

| Class | Where the class comes from | Shape |
| --- | --- | --- |
| Battleship, cruiser, frigate, troopship, gunboat, orbital bomber, comm drone | Named in the books | Ours |
| Assembly station | One reader recalls two Jung troopships joined into an orbital assembly platform at Earth. Another recalls four frigates | Ours |
| Carrier, destroyer, strike destroyer, missile frigate, picket frigate, corvette | Ours. The books give the Jung no such classes that we could find | Ours |
| Mining ship, engineering ship, fleet tanker, yard tug | Ours. A fleet that conquers systems needs them, and the books show none | Ours |

From the books, second-hand: that Jung ships carry rail guns, missiles and shields, that gunboats are small and heavily gunned, that troopships came with the fleet that invaded Earth, that bombers attacked from orbit under fighter escort, and that comm drones carry orders between fleets. Everything else is ours: every shape, every length, every gun position, the drives, the paint and the weapon timing.

## Sizes

| Class | Model length | Against Aurora | Why this length |
| --- | ---: | ---: | --- |
| Battleship | 2,600 m | 1.76× | Heavier than the cruiser, lighter than a Takaran capital ship |
| Carrier | 1,900 m | 1.29× | Two flight tunnels long enough to launch from |
| Cruiser | 1,650 m | 1.12× | A line warship a little longer than Aurora |
| Fleet tanker | 1,350 m | 0.91× | Five tanks, each about 180 m across |
| Troopship | 1,200 m | 0.81× | Bulk for an army, without a warship’s length |
| Assembly station | 1,200 m | 0.81× | Two troopships at their own size |
| Engineering ship | 1,100 m | 0.74× | Its cradle takes a frigate or a destroyer’s bow |
| Destroyer | 1,020 m | 0.69× | Between the frigates and the cruiser |
| Mining ship | 950 m | 0.64× | Six hoppers and a mill |
| Strike destroyer | 900 m | 0.61× | A little shorter than the gun destroyer |
| Missile frigate | 820 m | 0.56× | A frigate hull stretched for its magazine |
| Frigate | 780 m | 0.53× | Close to the 720 m and 630 m frigates already in the fleet |
| Picket frigate | 700 m | 0.47× | The lightest frigate |
| Corvette | 320 m | 0.22× | Between the gunboat and the frigates |
| Yard tug | 150 m | 0.10× | Mostly drive |
| Gunboat | 120 m | 0.08× | The author puts a gunboat between a scout ship and a frigate. The scout is 90 m |
| Orbital bomber | 44 m | 0.03× | A crew of four and one bomb bay |
| Comm drone | 38 m | 0.03× | The author puts comm drones below a Falcon by floor space. Ours takes 310 m², and a Falcon 515 m² |

**Every length is our choice.** No length, beam or crew figure from the author was found for any Jung ship. If one is ever published, change `jungMetres` in `src/engine/jung-fleet.ts` and everything else follows.

## The house style

All eighteen hulls come from one kit, `src/engine/jung/kit.ts`, so they read as one fleet:

- Slab-sided gunmetal hulls with rounded edges and crimson armor panels.
- Flat decks in steps, with raised plates, hatches and recesses.
- Square drives that glow orange.
- Red twin-barrel turrets on decks, flanks and keels.
- Rows of lit windows, and dark hangar mouths with lit interiors.

## The warships

- **Battleship** (`battleship.ts`): a trident of three hulls. A deep spine carries an axe prow, five heavy twin turrets and a stepped command tower. An armored outrigger rides on each side, joined to the spine by three wings and lined with casemates. The range fires the three forward turrets.
- **Carrier** (`carrier.ts`): a wide, flat-roofed hull. Two flight tunnels open at the bow either side of a solid prow and run back under the armored roof. A bridge arch spans the roof deck so craft pass beneath it, and a recovery bay opens in the transom above six drives. Twin turrets line both deck edges.
- **Cruiser** (`cruiser.ts`): a lean sibling of the battleship, built round two rail guns that lie along the fore deck.
- **Destroyer** (`destroyer.ts`): a blade of a hull behind a knife stem. Two heavy turrets step up the foredeck and a third covers the stern. Torpedo tubes sit in the crimson bow cheeks, a four-tube launcher on each beam, and three drives in a triangle.
- **Strike destroyer** (`striker.ts`): a low, flat arrowhead built to run in close. Eight torpedo tubes fill the bow face, twin turrets lie canted on the armored shoulders, and five drives sit across the stern between two engine pods. A boat bay opens in the keel.
- **Missile frigate** (`launcher.ts`): an arsenal ship. Three fields of 24 launch cells cover a flat deck over one long box magazine, with six tilted box launchers on each shoulder, a reload crane and two fire-control domes. Four twin turrets defend it.
- **Frigate** (`frigate.ts`): two armored bow booms with a rail gun in each, a compact stepped body, a humped drive block and canted fins.
- **Picket frigate** (`picket.ts`): a slender spindle hull standing inside one great octagonal hoop faced with sensor tiles, on four struts. A long nose boom carries a sensor head and a dish hangs under the keel. The hoop stands between two outline stations, so `jungFleet` lists it apart for the chart symbol.
- **Corvette** (`corvette.ts`): an armored dart with one heavy turret on the foredeck and a drive pod on a forward-swept pylon either side.
- **Gunboat** (`gunboat.ts`): a short armored wedge with a glazed crew station, a heavy rail gun in a pod on each sponson, and drives too big for the hull.

## The support ships

- **Troopship** (`troopship.ts`): a deep, slab-sided transport with two tiers of drop-shuttle bays down each flank, lander doors between two keels, and a docking collar on each flank and on the deck.
- **Assembly station** (`station.ts`): two troopships with their guns landed, moored flank to flank on their collars. A pressurised core sits between the collars under a control tower and over a docking boom. A yard frame clamps both hulls at four of their gallery posts and carries four tanks and four radiators. It is the only hull made from another: it reuses the troopship mesh twice.
- **Engineering ship** (`engineer.ts`): a floating dry dock. Two armored cradle arms reach forward of a workshop block to take a damaged hull into the slot between them, under three portal cranes. It carries spare armor, pipe and girders on deck.
- **Mining ship** (`miner.ts`): a tooth-lined maw swallows asteroids and feeds a crushing mill under two furnace stacks. Six ore hoppers ride an open truss between the mill and the crew block.
- **Fleet tanker** (`tanker.ts`): five great spheres sunk to their equators in a long cradle hull. A rack of antimatter flasks rides ahead of a crimson blast wall that shields the crew block, and four folding booms fuel ships alongside. It has a twin turret at the bow and another at the stern.
- **Yard tug** (`tug.ts`): a push plate faced with bumper pads, two grapple arms, a small cab, a cable drum and a drive block that is most of the craft. It is unarmed.

## The small craft

- **Orbital bomber** (`bomber.ts`): a deep lifting body on short cranked wings, with an open bomb bay in the belly, an engine nacelle on each wing root, twin tails and a turret behind the cockpit.
- **Comm drone** (`drone.ts`): an uncrewed courier that is all drive and tankage. A sensor spike and an antenna cluster lead an armored data core, four field coils and four swept vanes round a single drive. It is unarmed.

The assembly station is also unarmed. Every other hull has a weapons range.

## How the models are built

Each hull is one file in `src/engine/jung/`, typed in thousandths of the length: station from the bow, distance from the keel line, height. The finished mesh is 400 units long with the bow at +200, like every other fleet model.

- `kit.ts` holds the shared pieces: a swept hull with a filleted section, raised armor plates that follow it, rounded slabs, towers, fins, twin turrets, square drives, window rows and lamps.
- Each hull file exports its geometry and the muzzles of its forward guns. `src/engine/jung/hulls.ts` lists them.
- `src/engine/jung-fleet.ts` is the one table for the fleet: names, roles, lengths, orbits, the drive positions for the halos, the two close views of each hull, the weapon timing, and an outline of each ship for its chart symbol. The outline is read from our own mesh.
- The weapons range fires the forward guns only. Each shot starts just ahead of a closed barrel tip.

To add a class, write its hull file, add it to `hulls.ts`, and give it a row in `jungFleet` or `jungSmall`, a length in `jungMetres` and, if it is armed, a row in `jungWeapons`. Its mounts go in `src/engine/fitting/fleet-frames.ts`, see [HARDPOINTS.md](HARDPOINTS.md). The fleet list, the encyclopedia, the chart symbol and the weapons range follow from those. `node --import tsx scripts/jung-views.ts <output directory> <class>` draws the hull from six angles, checks its muzzles and prints the outline row to paste into the table.

`src/engine/jung-fleet.test.ts` checks that every hull is finite, lit, the same on both sides and exactly 400 units long, that it stays inside its triangle budget, that the stored outline and drive positions still sit on the hull, and that the lengths keep the order the books imply. `src/engine/capitals.test.ts` checks every muzzle the range fires and the comparison with Aurora.

`node --import tsx scripts/jung-views.ts <output directory> [class ...]` draws each hull from above, from port, from the bow, from the stern and from two angles, and reports whether its muzzles are clear. A class is the name of its file, such as `cruiser`.

## Not built

- **The battle platform** on the covers of episodes 12 and 13. Ton-Emora is our own older design and stays as it is.
- **The Dusahn** of the later books are a separate people with their own ships.
- **Jung shuttles and landing craft.** Nothing describes them. The troopship’s bays show only the noses of its drop shuttles.
