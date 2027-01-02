# The Yellowjacket Block II

A carrier fighter of the US Navy at first sight, a spacecraft at second. Two seats under a long canopy, two fins, two engines and folding wings are where everyone expects them. Then one sees that a jet would breathe where she has brakes, that her tailplanes are radiators, and that her wheel wells have no doors, because there is no wind to keep out.

## The numbers

| | |
| --- | --- |
| Size | 31.7 m long, 23.2 m across the pods, 6.4 m up and 2.0 m down. Her `room` is 26, 8 and 6 m |
| Wings folded | 17.7 m wide, with the outer wings at 112 degrees |
| `display` | 58,008 triangles |
| `flight` | 7,150 |
| `far` | 118, of which 64 are flames and lamps |
| `parkedYellowjacketII` | 198 folded and 190 spread for `display`, 26 for `flight` |

## What stands where

Stations run from 0 at the stern to 240 at the bow.

| Station | What |
| --- | --- |
| 2 to 52 | Two main engines on ball joints, with rams and hoses across the joint. The lip of the bell is at 2, as on every ship of the game |
| 10 to 104 | A boom outside each engine with a fin, a radiator and four small bells. Between the engines a third boom with the hook |
| 60 to 137 | The wings. The fold is 53 units from the middle. Radiators are set in both sides of the inner part, and a pod with two lamps and 24 small bells is at each tip |
| 88 to 104 | The yellow bands |
| 118 and 144 | A flat eight-sided radar on her back and one under her |
| 134 | The port for a tanker |
| 148 to 158 | A braking engine in the front of each nacelle |
| 147.6 | The line along which the front comes off as a lifeboat |
| 145 to 198 | The cockpit: two seats, two pilots, screens, and a glass ahead of the pilot |
| 174 to 224 | A cannon in each cheek |
| 199 | The eye under her chin |
| 214 to 240 | The dark nose |

Eight missiles: on each side two on a rack inside the fold, one outside it, and one in the tunnel between the engines. Her number is on both sides of the nose, on top of the starboard wing and under the port wing. The star is on the other two. Nothing is painted across the fold. LX on the fins stands for EAS Lexington, and the wasp for her squadron, the Uninvited.

## The files

All of them are in `src/engine/space-navy/hulls`.

| File | What is in it |
| --- | --- |
| `yellowjacket-ii-form.ts` | The curves of the body, and a `Place` on every surface of her |
| `-body`, `-wings`, `-drives`, `-cockpit`, `-marks` | Her parts. `wings(c, fold)` takes an angle in radians |
| `-small` | `far` and the parked ones |
| `-tools` | What the kit does not have |

## For whoever builds a deck

`parkedYellowjacketII` takes the arguments of `parked`, and `long` is in units of your ship. She stands on three legs with her feet at `z`.

- With `c.fine` she has legs, pods, open bells and a yellow top to each fin, in about 200 triangles.
- Without it she has 26, where the old `parked` has 22. Her fins and wings have one face, as on the old one, and she has no belly. The notes of the Lexington leave room for 27, so `parked` can be swapped for her there without a condition.

## What the kit lacks

These are in `yellowjacket-ii-tools.ts` and could move:

- `both`, a builder that mirrors a part. It also cuts every quad along the mirrored line, or paint sinks on one side and not on the other.
- `swung`, a builder that turns a part about a hinge.
- `lathe` on any axis, and `pipe` through points.
- `decal`, `scribe`, `seam` and `word`, which bend with the skin under them. The `lettering` of the kit is flat and breaks on a curved side.

## Faults in shared code

I did not change any of it. Hers are her own copies.

- **Caps that face inwards.** `fan` in `src/engine/aurora/surfaces.ts` always looks the way that the part runs. So `capAft` of `body`, `root` of `wing` and the aft end of `block` are inside out. They are drawn all the same, because the material draws both sides, but their shadows are wrong. `lid` closes an end the right way, and `rounded` is a block that is right at both ends.
- **The small bells of `thrusters` in `kit.ts` are inside out.** Turn the ring the other way round, as `jets` does.
- **The seams are far too deep on a small craft.** `space(id)` in `src/engine/encyclopedia-view.ts` gives every ship `relief: 0.5`, and the plates of a fighter look like bricks. I tried `relief: 0.5 * (2 / spaceNavy[id].metres)`, which the notes of the Farragut propose, and she is then as smooth as she is built. It is one line, and it should be changed before she is shown.
- Flat pictures from `scripts/navy-views.ts` draw both sides of a face, so they hide faces that are inside out. I counted them from 26 directions instead.

## What I would do next

1. Change the relief, and take her small picture again.
2. Swing the engines and fold the wings on her page. `wings` takes the angle already, and the bells turn about `ENGINE.pivot`.
3. Move the flames of `far` from 1.6 m to 2.6 m off the middle, where her engines are. The shader only changes their `x`, so it should be safe, but they are left exactly where the first flight has them.
4. Draw the legs down, for a close look on the deck of the Lexington.
