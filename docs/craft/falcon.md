# The Falcon and the Super Falcon

The two jump fighters of the Karuzari. The Falcon is Ryk Brown's design, measured from his own pictures. The Super Falcon is ours: he names her and says how much floor she takes, and no drawing of her was found.

| | Falcon | Super Falcon |
| --- | --- | --- |
| Length | 23 m, measured, good to 1.5 m | 25 m, ours |
| Width over the drooped tips | 22.4 m | 21.2 m |
| Height on her wheels | 5.6 m | 7.1 m |
| Engines | One on the spine, one under the keel, two slots between them | Two on the back, and a slot across the whole stern |
| Guns | Ball turret with two guns | The same turret, and a cannon in each wing root |
| Bays | Two in the belly | Four in the belly |
| Triangles in flight, full and coarse | 39,212 and 3,916 | 57,404 and 4,780 |

## Where the code is

| What | Where |
| --- | --- |
| Hulls | `src/engine/aurora/falcon.ts` and `src/engine/craft/hulls/super-falcon.ts` |
| Plans | `src/engine/craft/plans/falcon.ts` and `super-falcon.ts` |
| One skin from nose to wingtip, and what lies on it | `src/engine/craft/blended-hull.ts` |
| Cockpit, turret, wheels and markings of both | `src/engine/craft/falcon-parts.ts` |
| The readings off the author's picture, and the camera | `src/engine/craft/falcon-sheet.ts` |
| Tests | `falcon-sheet.test.ts` and `falcon-family.test.ts` beside them |

Both are built at one unit to the meter. +X is forward, +Y port and +Z up. She stands on the ground at z = -3. `gear: true` puts her wheels down, for a hangar: `falconGeometry(0.4, { gear: true })` and `superFalconGeometry({ detail: 0.4, gear: true })`. A Super Falcon with wheels down and full detail has 62,184 triangles, so use the coarse one in a row.

## Sources

All are © Ryk Brown. Link to them. Never copy one into the repository.

| Source | What it gives |
| --- | --- |
| [Development drawing, 15 January 2014](https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-FalconIsometric-01-15-14.jpg) | The belly with its parts named, the stern, and an older shaded sketch |
| [Action shot, 29 January 2014](https://frontierssaga.com/wp-content/uploads/2014/01/Falcon-Action-Shot-1-29-14.jpg) | Her upper side, lit |
| [Ship size reference](https://frontierssaga.com/wp-content/uploads/2015/09/Ships-Size-Reference.jpg), from his [concept art page](https://frontierssaga.com/concept-art/) | Two Falcons on their wheels beside people, a ladder, trucks and other craft: the only picture with a scale |
| [His answer on fighter alleys, 24 November 2015](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) | Falcon and Super Falcon share one place in his list of floor space, after the shuttles and before the comm drone |

No length, crew, gun or engine figure was found anywhere on his site. The books were not read for this. The model had been 39 m long before, and no source for that was found.

## How she was measured

1. Points that can be found on both Falcons of the size reference were read to about a pixel: nose, wingtips, feet of the stabilizers, canopy, turret, wheels.
2. One camera, the place and heading of each craft, and one shape for both were solved together. A standing person of 1.8 m sets the scale.
3. The result explains nearly every reading to about a pixel, which is 6 cm on the near craft and 9 cm on the far one. The top of the spine is off by 7 pixels, because a round edge shows each view another point of it. The turret is off by 3.5.
4. The drawing and the action shot were then fitted with the same shape. They agree to a few tenths of a meter, with the exceptions below.

| | Meters |
| --- | --- |
| Length, nose to stern rim | 23 |
| Wing, tip to tip | 21.4 |
| Over the feet of the stabilizers | 22.2 |
| Ground to the top of the spine | 5.6 |
| Ground to the feet of the stabilizers | 0.6 |

**How sure this is.** A person of 1.7 or 1.9 m moves the length to 21.5 or 24 m. The ladder beside her gives rungs 28 cm apart, which is what a ladder has. So 23 m is good to about 1.5 m, and 39 m is ruled out.

**Where the pictures disagree.** The size reference is the latest, so it wins.

- The stern of the 2014 drawing is broader: 4.3 to 4.9 m from the middle to its edge, against 2.6 to 2.9 m.
- The canopy sits at a slightly different place.
- The older shaded sketch has a body of three lobes. Later pictures do not show them.

`falcon-sheet.test.ts` holds the mesh to this. It projects each mark through the solved camera and measures how far the built skin is from it.

## Drawn by the author, and ours

| Part | Drawn | Ours |
| --- | --- | --- |
| Falcon, shape | The delta, the spine, the keel, and the tips that bend down: “vertical stabilizer” | The exact curve of the skin between the marks |
| Engines | Two round “atmospheric engines”, one on the spine and one at the end of the keel. Two long slots for “space propulsion” | What is inside them |
| Lift | Two “vertical lift engines” under each wing, with fans, and louvers beside the forward one | The blades |
| Bays | A long “weapon bay” on each side of the belly | How deep it is, as one view cannot give a depth. Its doors, and what it holds |
| Nose | The “ball turret” with two barrels | The sight beside it |
| Cockpit | The “canopy” with its hoops | Two seats, the panels and the crew |
| Wheels | Two “landing gear bays” on each side, and legs with twin wheels | The doors |
| Jump field | Nothing | Every emitter on her |
| Colors | Dark grey, in the size reference | The violet, the stripes and the bird in a ring |
| Super Falcon | Nothing | Everything |

## The Super Falcon

She is what the Karuzari might build after flying Falcons for some years. What stays from our Falcon: one skin from nose to tip, the black leading edge, stabilizers that bend down, the ball turret, the tandem cockpit, the violet bars. What changes:

- **Two engines on her back,** each behind a raked intake with a duct and a fan at the end of it. The Falcon has one and no intake.
- **The field coil.** Eight hoops stand in the trench between the engines, and a boom with a lit point trims the field behind her. It takes the place of the two rows of emitters along the spine of our Falcon.
- **A sharper plan.** The leading edge breaks twice, so she is longer and narrower. Two fins lean out over the engines.
- **Cannons in the break of the wing,** beside the turret.
- **Buried lift fans,** two in each wing under a grid, where the Falcon hangs hers in pods.

Length times width is 529 m², against 515 m² for the Falcon. `falcon-family.test.ts` keeps the two within a tenth of each other, as the author has them in one class.

## Weapon bays

All of them face down. `openBays` leaves the doors off and the skin open. The sizes are the room inside, in meters.

| Bay | Size | Length, width, depth | Modules that would suit it |
| --- | --- | --- | --- |
| Falcon, `belly-port` and `belly-starboard` | XS | 7.3 × 1.5 × 1.05 | A rail with two slim anti-ship missiles in line, or a rack of four small interceptors. A jump decoy on one side |
| Super Falcon, `strike-port` and `strike-starboard` | S | 8 × 2.2 × 1.5 | A rotary launcher, or a heavy torpedo |
| Super Falcon, `cheek-port` and `cheek-starboard` | XS | 4.4 × 1.2 × 1 | Interceptor missiles on a swing-out rail, or a sensor and decoy pallet |

As built the Falcon carries a missile rack to port and a decoy pod to starboard. The Super Falcon has a rotary launcher in each strike bay, a rack in her port cheek and a decoy pod in the other. The ids are in saves, so they must not change.

## Her finish

Every small craft wears the coat in [`coat.ts`](../../src/engine/craft/coat.ts): no lamps, no open armor, no dirt and, on the stage, very low `relief`. A plan can change it with `coat`. The stage shows a craft far smaller than one unit to the unit of her hull, and `docs/SHIP-FINISH.md` warns that every seam gets deeper by as much. Without this coat each plate tilts enough to catch another part of the sky, and the smooth shell of the author's render turns into a patchwork of light and dark tiles.
