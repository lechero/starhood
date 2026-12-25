# Ships from the author’s concept sheets

Six ships in the Earth fleet follow the concept art Ryk Brown publishes on [frontierssaga.com](https://frontierssaga.com/concept-art/). A seventh, Aurora EV-01, has no concept sheet and follows his book covers. Open **/ship → Tactical**, tap a ship, then pick one from the fleet list.

| Ship | Model length | Against Aurora | Where the length comes from |
| --- | ---: | ---: | --- |
| Avendahl | 4,851 m | 3.28× | Aurora’s outline on the same sheet |
| Defender | 2,954 m | 2.00× | Aurora’s outline on the same sheet |
| Intrepid | 2,969 m | 2.01× | Aurora’s outline on the same sheet, docking spar included |
| Takaran cruiser | 2,183 m | 1.48× | Aurora’s outline on the same sheet, bow guns included |
| Takaran battleship | 3,250 m | 2.20× | Inferred. Her sheet has no scale |
| FTL scout | 90 m | 0.06× | Inferred. Its sheet has no scale |
| Aurora EV-01 | 490 m | 0.33× | Inferred. She has no sheet. See [Aurora EV-01](#aurora-ev-01) |

Aurora is 1,477 m long. The author gives no written lengths for these ships. One pixel on a sheet is 2.4 to 5.8 m, so treat the drawn lengths as good to about 10 m, or 20 m for Avendahl.

Three ships are exceptions: their lengths are our choice. The encyclopedia, the fleet list and the ship cards mark those lengths as inferred. The battleship and the scout take their proportions from their sheets.

**Takaran battleship:** 3,250 m is the midpoint, by ratio, between the cruiser and Avendahl. Two things support a length between them. The books call the capital ships the largest Takaran ships, according to a reader on the author’s forum. And at 3,250 m her twin barrels sit 87 m apart, between the cruiser’s 27 m and Avendahl’s 127 m. If the author ever publishes a length, change `metres` in `canon-fleet.ts` and the `Model length` follows.

**FTL scout:** at 90 m its wings span 52 m, which fits the 61 m wide main hangar on the author’s B-deck plan of Aurora.

Avendahl’s sheet is titled *Takaran Capitol Ship*. It does not label her ends. We read the blunt end as the bow: the cruiser sheet has the same layout with an obvious bow on the left, Aurora’s outline points the same way, and both Takaran ships end in a white hood over a blue undercut. The battleship’s sheet is drawn the other way round: her barrels point right, toward the narrow end, so that end is the bow.

## What is drawn and what is ours

- **Drawn:** outline from above and from the side, main armor blocks, turret positions, color bands, the Defender’s bridge blister, the scout’s four domes, and Avendahl’s four twin batteries, six flank mounts and command tower. On the battleship, all ten twin turrets, all 32 ball mounts, the four gun wings and the boxed casemates beside the bow.
- **Ours:** ship roles in the Earth fleet, orbits, window rows, hangar doors, engine count and glow (on Avendahl, the thrust slots under the hood; on the battleship, four round drives, since no view shows her stern), weapon timing and the plasma or rail type of each battery.
- The battleship’s range fires her six forward turrets. The four on the stern wings stay quiet because their targets would sit on top of the forward wings.
- The scout has no weapons range because its sheet shows no guns.
- Defender and Intrepid stand for the two builds on one sheet: BV-01 and BV-02, then BV-03 to BV-06.

The rest of the Jung fleet, sixteen ships and two small craft of our own design, is in [JUNG-FLEET.md](JUNG-FLEET.md).

## Aurora EV-01

Aurora EV-01 is the ship of Part 3, *Fringe Worlds*. She is a new ship, not a refit of CV-01. Open **/ship → Tactical** while Aurora is at Earth, tap a ship, then pick **Aurora EV-01** from the list. She is also under **Ships** in the encyclopedia. **Scale** sets her beside the first Aurora.

| | Model | In thousandths of the length |
| --- | ---: | ---: |
| Length | 490 m, inferred | 1,000 |
| Beam across the cheeks | 156 m | 318 |
| Depth, keel shell to raised deck | 98 m | 201 |

**The length is inferred.** The author has published no length, sheet or plan for her. [A reader’s review](https://www.goodreads.com/book/show/59697608-aurora) calls her about a third the size of the first Aurora. A third of 1,477 m is about 490 m. A third by volume instead would make her about 1,020 m. If the author ever publishes a length, change `metres` in `canon-fleet.ts` and everything else follows.

**The covers disagree on her shape.** Episode 1 shows a stubby hull. Episodes 3 and 5 show a long one. The model follows the long hull.

- [Episode 3](https://frontierssaga.com/wp-content/uploads/2022/05/Liberty-and-Truth-500x800-1.jpg) carries the ship’s patch, the only view of the whole hull. It sets the outline.
- [Episode 5](https://frontierssaga.com/wp-content/uploads/2022/11/0_03_05-Escape-500x800-Cover-Reveal-and-Promotional.jpg) shows a sister ship, EV04, from below, and two more in the distance. It gives the stacked shells, the dark joint between them, the red lamp under the bow and the lit opening on the quarter.
- [Episode 1](https://frontierssaga.com/wp-content/uploads/2021/11/Aurora-EV01-500x800-Cover-Reveal-and-Promotional.jpg) gives detail only: the color, the grille in the intake, the three rows of windows, the violet deck with its lit bridge and the notch behind it.

**The patch is one picture, so the view had to be worked out with the shape.** The best fit looks at her from port, 37° abaft the beam and 29° above. In that view the model’s outline stays within half a percent of her length of the traced one. No picture shows her from straight ahead, abeam or above, so her breadth against her depth is good to about a tenth.

What is drawn and what is ours:

- **Drawn:** the pointed bow, the cheek intakes with their rolled lips, the neck behind them, the sunken trough with its curled rails, the long oval deck with the cabin on it, the shoulder line, the long dark slot and the rail under it, the shorter keel shell with its ports, and the seam round the stern.
- **Ours:** the length, the starboard side as a mirror of the port side, most of the belly, the four drives under the stern, the glow, the exact paint, her orbit, her thrust and her reserve. No cover shows a drive nozzle. Episode 1 shows four trails from under the hull, so she has four drives there.
- She has no weapons range because no picture shows a gun.
- The fleet list calls her an *Expedition ship*. The author’s blurb for Episode 12 speaks of Expedition-class ships, but no page says that EV stands for it.

`ev01Patch` in `src/engine/canon-fleet.ts` holds the traced outline and the view. `src/engine/canon-fleet.test.ts` lays the model on it.

## The Jung fighter

The Jung fighter follows the author’s [five-view development drawing](https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Jung-Fighter-03-15-14.jpg). Open **/ship → Tactical** while Aurora is at Earth, tap a ship, then pick **Jung fighter** from the list. It is also under **Small craft** in the encyclopedia. It is a hostile type shown for recognition, so it has no **Equip on Aurora** button. **Lineup** sets it beside Aurora’s own fighters.

| | Model | In thousandths of the length |
| --- | ---: | ---: |
| Length, muzzle to fin tips | 14 m | 1,000 |
| Wingspan | 12.1 m | 864 |
| Canard span | 3.9 m | 282 |
| Body at its widest, across the drives | 4.4 m | 312 |
| Height, keel strakes to fin tips | 4.7 m | 337 |
| Canopy | 1.0 m wide, 3.0 m long | 74 and 211 |

**The length is our choice.** The sheet has no scale, no figure and no other craft on it. At 14 m the canopy seats one pilot. Matching the canopy width of the Eagle instead would make the fighter about 24 m long. If the author ever publishes a length, change `metres` in `canon-craft.ts` and everything else follows.

**The views are perspective renders, not true projections.** They disagree with each other by 10% to 35%. In the side view the near wing reaches a third of a length behind the tail, and the body is 35% deeper for its span than in the rear view. So each figure is read from the view where it lies flat in the picture:

- The outline from above, the wings and the canards come from the top view.
- The profile of everything on the centreline comes from the side view.
- The front and rear views give only the gull break of the wing, the cant of the fins and the layout of the three drives.
- The fins stand off the centreline, towards the side view’s camera. Their height is the side view’s, cut by 13%. The rear view makes them 26% lower.

What is drawn and what is ours:

- **Drawn:** the gun block and its chin fairing, the collar that carries the canards, the wedge forebody and canopy, the two side pods, the raked intake grilles, the gull wings, the twin canted fins, the keel strakes, the three boxed drives, and grey upper works over a red belly.
- **Ours:** the length, the second bore inside the one shrouded muzzle on the sheet, the rail gun and its timing, the wingtip and fin lamps, the drive glow and the exact paint.

`src/engine/canon-craft.ts` holds the measurements: 38 body stations every 25 thousandths, and the corners of the wing, canard and fin. `src/engine/jung-fighter.ts` builds the model in the same unit. `src/engine/canon-craft.test.ts` slices the bare body at the stations. The typical error is 1 to 3 thousandths and must stay under 10, which is 1% of the length. It also checks the wingspan, the canard span, the fin height and cant, and the gull break.

`node --import tsx scripts/craft-views.ts <output directory>` draws the model from above, from port, from the bow and from the stern, with the measured lines in red.

## The Seiiki

The Seiiki is Captain Navarro’s yacht *Mirai*, flown by Connor Tuplo. Open **/ship → Tactical** while Aurora is at Earth, tap a ship, then pick **Seiiki** from the list. She is also under **Small craft** in the encyclopedia. She carries no guns, so she has no **Weapons** view and no **Equip on Aurora** button. **Lineup** sets her beside the fighters.

| | Model | In thousandths of the length |
| --- | ---: | ---: |
| Length, nose to the ends of the wing drums | 24 m | 1,000 |
| Hull, nose to transom | 20.6 m | 860 |
| Beam at the chine | 11.1 m | 464 |
| Span across the wing drums | 22.0 m | 915 |
| Hull depth, keel to roof | 5.8 m | 242 |
| Door | 1.7 m wide, 2.4 m high | 72 and 101 |
| Cargo bay, and the suite above it | 6.1 m square | 254 |
| Main deck and suite | 187 m², 2,015 sq ft | |

**There is no sheet.** The only published picture is the [cover of *Rescue*](https://frontierssaga.com/pt02-02/), Part 2 Episode 2. It shows her from off the port bow and from above. No picture shows her stern, her starboard side or her belly.

**The size is the author’s floor area.** In [a forum thread on her size](https://frontierssaga.com/community/general-discussion/approximate-size-of-seiiki-mirai/) he gives no dimensions. He describes a cockpit, a galley and a salon, with stairs up to a master suite. Under the suite is a cargo bay the size of a two-car garage, with two crew cabins on each side of it. He puts the whole at about 2,000 square feet. At 24 m the model’s main deck and suite come to 2,015. A door 2 m high on the cover would make her about 18 m long, which is too small for those decks, so the floor area governs and the door stands 2.4 m. If the author ever publishes a length, change `metres` in `canon-craft.ts` and everything else follows.

**The cover is a painting with perspective, read as a parallel view.** The edges of the roof give the angle: 27° off the port beam and 19° above the deck. From that come the breadth of the roof, the height of the flank and the door, and where the door, the round hatch and the roof pod stand along the deck. The nose reads large, so the breadths and heights are good to about a fifth.

What is drawn and what is ours:

- **Drawn:** the blunt domed nose and its three dark panes, the wedge that is widest at the stern, the flat roof with its round hatch, square hatch, gridded panel and dark skylights, the pod on the roof with a grille on its brow, the pale band along the flank with its door, the blue stripe along the chine, the three vents on the quarter, and the swept wing that droops to a dark drum with a grille and a round cap.
- **Ours:** the length, the whole starboard side as a mirror of the port side, the belly, the stern with its cargo ramp and two drives, the lamps and the exact paint.
- The pod on the roof is our reading. The cover shows a long pod above the deck. It does not fit as a mirror of the wing drum, so it stands on the centreline.

`src/engine/canon-craft.ts` holds the landmarks as pixels of the cover and works out the view from them. `src/engine/seiiki.ts` builds the model in thousandths of the length. `src/engine/canon-craft.test.ts` holds the model to the cover’s proportions within a fifth, to the positions along the deck within a twentieth of its length, and to the author’s floor area within a twentieth.

`node --import tsx scripts/craft-views.ts <output directory>` draws her from above, from port, from the bow, from the stern and from the cover’s angle. The main deck, the cargo bay and the floor line are in red.

## How the models are built

`src/engine/canon-fleet.ts` holds the measurements: half beam, crown and keel at 41 even stations from the bow, in thousandths of the length. `src/engine/canon-hulls.ts` builds the hulls in the same unit, so a number read off a sheet can be typed straight in. Turret positions live in `src/engine/fleet-arsenal.ts` and feed both the hull and the weapons range.

`src/engine/canon-fleet.test.ts` slices each mesh at the stations and compares it with the measurements. The typical error must stay under 1% of the length. Masts and gun barrels are left out of the measurements. Avendahl’s barrels and the battleship’s turrets are large enough to matter, so the test builds both ships without them.

To add a ship, measure its sheet into `canon-fleet.ts`, write its builder, then add an entry in `capitals.ts`, a set of camera poses and drive halos in `capital-model.ts`, and its guns. Give it mounts in `src/engine/fitting/fleet-frames.ts` as [HARDPOINTS.md](HARDPOINTS.md) describes. The type checker lists what is missing.

The drawings are © Ryk Brown. Link to them. Do not copy them into the repository.
