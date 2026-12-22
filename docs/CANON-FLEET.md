# Ships from the author’s concept sheets

Four ships in the Earth fleet follow the concept art Ryk Brown publishes on [frontierssaga.com](https://frontierssaga.com/concept-art/). Open **/ship → Tactical**, tap a ship, then pick one from the fleet list.

| Ship | Model length | Against Aurora | Where the length comes from |
| --- | ---: | ---: | --- |
| Defender | 2,954 m | 2.00× | Aurora’s outline on the same sheet |
| Intrepid | 2,969 m | 2.01× | Aurora’s outline on the same sheet, docking spar included |
| Takaran cruiser | 2,183 m | 1.48× | Aurora’s outline on the same sheet, bow guns included |
| FTL scout | 90 m | 0.06× | Inferred. Its sheet has no scale |

Aurora is 1,477 m long. The author gives no written lengths for these four ships. One pixel on a sheet is 2.4 to 4.9 m, so treat the drawn lengths as good to about 10 m.

The scout is the exception. Its proportions come from the sheet, but the length is our choice. At 90 m its wings span 52 m, which fits the 61 m wide main hangar on the author’s B-deck plan of Aurora.

## What is drawn and what is ours

- **Drawn:** outline from above and from the side, main armor blocks, turret positions, color bands, the Defender’s bridge blister and the scout’s four domes.
- **Ours:** ship roles in the Earth fleet, orbits, window rows, hangar doors, engine count and glow, weapon timing and the plasma or rail type of each battery.
- The scout has no weapons range because its sheet shows no guns.
- Defender and Intrepid stand for the two builds on one sheet: BV-01 and BV-02, then BV-03 to BV-06.

## How the models are built

`src/engine/canon-fleet.ts` holds the measurements: half beam, crown and keel at 41 even stations from the bow, in thousandths of the length. `src/engine/canon-hulls.ts` builds the hulls in the same unit, so a number read off a sheet can be typed straight in. Turret positions live in `src/engine/fleet-arsenal.ts` and feed both the hull and the weapons range.

`src/engine/canon-fleet.test.ts` slices each mesh at the stations and compares it with the measurements. The typical error must stay under 1% of the length. Masts and gun barrels are left out of the measurements.

To add a ship, measure its sheet into `canon-fleet.ts`, write its builder, then add an entry in `capitals.ts`, a set of camera poses and drive halos in `capital-model.ts`, and its guns. The type checker lists what is missing.

The drawings are © Ryk Brown. Link to them. Do not copy them into the repository.
