# Ships from the author’s concept sheets

Six ships in the Earth fleet follow the concept art Ryk Brown publishes on [frontierssaga.com](https://frontierssaga.com/concept-art/). Open **/ship → Tactical**, tap a ship, then pick one from the fleet list.

| Ship | Model length | Against Aurora | Where the length comes from |
| --- | ---: | ---: | --- |
| Avendahl | 4,851 m | 3.28× | Aurora’s outline on the same sheet |
| Defender | 2,954 m | 2.00× | Aurora’s outline on the same sheet |
| Intrepid | 2,969 m | 2.01× | Aurora’s outline on the same sheet, docking spar included |
| Takaran cruiser | 2,183 m | 1.48× | Aurora’s outline on the same sheet, bow guns included |
| Takaran battleship | 3,250 m | 2.20× | Inferred. Her sheet has no scale |
| FTL scout | 90 m | 0.06× | Inferred. Its sheet has no scale |

Aurora is 1,477 m long. The author gives no written lengths for these ships. One pixel on a sheet is 2.4 to 5.8 m, so treat the drawn lengths as good to about 10 m, or 20 m for Avendahl.

Two ships are exceptions. Their proportions come from the sheets, but the lengths are our choice.

**Takaran battleship:** 3,250 m is the midpoint, by ratio, between the cruiser and Avendahl. Two things support a length between them. The books call the capital ships the largest Takaran ships, according to a reader on the author’s forum. And at 3,250 m her twin barrels sit 87 m apart, between the cruiser’s 27 m and Avendahl’s 127 m. If the author ever publishes a length, change `metres` in `canon-fleet.ts` and the `Model length` follows.

**FTL scout:** at 90 m its wings span 52 m, which fits the 61 m wide main hangar on the author’s B-deck plan of Aurora.

Avendahl’s sheet is titled *Takaran Capitol Ship*. It does not label her ends. We read the blunt end as the bow: the cruiser sheet has the same layout with an obvious bow on the left, Aurora’s outline points the same way, and both Takaran ships end in a white hood over a blue undercut. The battleship’s sheet is drawn the other way round: her barrels point right, toward the narrow end, so that end is the bow.

## What is drawn and what is ours

- **Drawn:** outline from above and from the side, main armor blocks, turret positions, color bands, the Defender’s bridge blister, the scout’s four domes, and Avendahl’s four twin batteries, six flank mounts and command tower. On the battleship, all ten twin turrets, all 32 ball mounts, the four gun wings and the boxed casemates beside the bow.
- **Ours:** ship roles in the Earth fleet, orbits, window rows, hangar doors, engine count and glow (on Avendahl, the thrust slots under the hood; on the battleship, four round drives, since no view shows her stern), weapon timing and the plasma or rail type of each battery.
- The battleship’s range fires her six forward turrets. The four on the stern wings stay quiet because their targets would sit on top of the forward wings.
- The scout has no weapons range because its sheet shows no guns.
- Defender and Intrepid stand for the two builds on one sheet: BV-01 and BV-02, then BV-03 to BV-06.

## How the models are built

`src/engine/canon-fleet.ts` holds the measurements: half beam, crown and keel at 41 even stations from the bow, in thousandths of the length. `src/engine/canon-hulls.ts` builds the hulls in the same unit, so a number read off a sheet can be typed straight in. Turret positions live in `src/engine/fleet-arsenal.ts` and feed both the hull and the weapons range.

`src/engine/canon-fleet.test.ts` slices each mesh at the stations and compares it with the measurements. The typical error must stay under 1% of the length. Masts and gun barrels are left out of the measurements. Avendahl’s barrels and the battleship’s turrets are large enough to matter, so the test builds both ships without them.

To add a ship, measure its sheet into `canon-fleet.ts`, write its builder, then add an entry in `capitals.ts`, a set of camera poses and drive halos in `capital-model.ts`, and its guns. The type checker lists what is missing.

The drawings are © Ryk Brown. Link to them. Do not copy them into the repository.
