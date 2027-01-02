# EAS Farragut, missile destroyer

`decatur-ii`, number 99, 390 m. What she is from, and the rules for all of the second flight, are in [README.md](README.md).

**In three sentences.** A destroyer down to where the water was, with one fine stem, one raked gray tower and a gun forward. There she has a dark waist, and under it hangs a second and smaller ship, upside down, with a tower, a gun and missiles of her own. Behind both stands a block of drives that is held by four beams, with a gap in front of it where her machinery lies open.

## What stands where

Stations count from 0 at the stern to 240 at the tip of the bow, and one of them is 1.625 m. Everything that stands on her is built about station 120 with its foot at 0, and `mounted` sets it down, on her back or upside down under her keel. So the lower gun is the same gun.

| Station | Above | Waist and flanks | Below |
| --- | --- | --- | --- |
| 235 | Staff with a white lamp | | |
| 199 to 215 | Gun at 199, lines to its circle | 99 on both bows at 207 | Telescope in the forefoot, 168 to 205 |
| 175 to 190 | 32 cells at 176 | Thrusters at 190 and 181 | Gun at 175 |
| 150 to 160 | Close-in gun at 151.5 | Forward collars at 160 | 32 cells at 158.5, close-in gun at 145.6 |
| 91 to 150 | Tower at 126: bridge, four radars, mast | Boats at 117, after collars at 103 | Tower at 120: small bridge, four radars, dome |
| 50 to 90 | Store hatch and crane, then the hangar with 32 cells at 66 and a close-in gun at 52.8 | Radiators in two rows, heat pipe in the waist | Close-in gun at 93, 32 cells at 80, 99 at 61 |
| 30 to 52 | Landing deck from 5 to 47 | Collar of armor, then the open gap with pipes | Collar and gap |
| 2 to 30 | A drone on the circle at 25 | Block of the drives, thrusters at 11 on all four beams | Plates and louvers |

## The numbers

| | |
| --- | --- |
| Triangles | 31,990 in `display`, 7,572 in `flight` |
| Size | 65.6 m wide (110 allowed), 84 m up (85), 60 m down (65) |
| Cells | 4 blocks of 32, which is 128 |
| Guns | 2 deck guns, 4 close-in guns |
| Drives | 2 large and 2 small, behind armor |
| Collars | 4: stations 103 and 160, both sides |

Her mast has one meter left above it. Whoever adds to it has to ask for more room.

## Her files

All begin with `src/engine/space-navy/hulls/decatur-ii`.

| File | What is in it |
| --- | --- |
| `.ts` | Where everything stands, and the collars |
| `-hull.ts` | The lines of both hulls, the waist, the telescope, the shoulders of the collars |
| `-tower.ts` | Both towers and the mast |
| `-stern.ts` | Drives, beams, landing deck, hangar, radiators |
| `-arms.ts` | Guns, drone, boat, decoys |
| `-deck.ts` | What is painted or bolted on her skin |
| `-parts.ts` | Small parts that the kit does not have |

**To change her shape,** edit `upper` and `lower` in `-hull.ts`. Each line is one long edge: how far out and how high it runs amidships, and where it meets the stem. The frames come from the lines, so the knuckles stay straight.

## For the kit

These parts are in `-parts.ts` and know nothing of this ship. They could move to `kit.ts` when nobody else works in it.

- `keep`: a house of eight sides with a narrow bevel along every upright edge, which catches the light. It gives each face back as a `Wall`, and a paint of -1 leaves a face open for doors.
- `array`: a radar with a dark face in a pale frame, with the seams of its tiles. The one in the kit is as pale as the wall behind it.
- `panes`, `louvers`, `door`, `hatch`, `rail`, `whip`, `dome`, `director`: what stands on a house. A door is 2 m high and says how large the rest is.
- `bulb`: a lamp that keeps its color up close. With the glow that the harbor needs, a red lamp is pink in the encyclopedia.
- `indoors`: builds a part with a little light of its own, for a bay where the sun does not come. Without it a drone in a hangar is black.
- `facing`: turns the front of every face to where it should look. See below.
- `gun`, `closeIn` and `drone` in `-arms.ts`.

**Faces that are wound inside out.** `slabHull` in the kit winds the whole starboard side of a hull the wrong way round, and so did the block of her drives. Such a face is drawn all the same, but the finish gives it the wrong shadow. `facing(c, away(z), build)` puts it right. Of all that you can see of her, 29% was the back of a face and now it is 3%. What is left are the insides of bells and nozzles, which the kit makes as single sheets.

`house().on` in the kit lifts inwards when a house is built downwards. Build upwards and set it down with `mounted`.

## Known, and not hers

On her page, the plates of the finish look like rows of bricks. `space()` in `src/engine/encyclopedia-view.ts` gives the finish a `relief` of 0.5 in meters, but the stage draws the ship two units long, so the seams are 195 times too deep. `relief: 0.5 * (2 / metres)` is right for her, and I looked at her with that. It is a shared file, so it is not changed here. The small picture was taken with the bricks; take it again after the fix.

## What next

- Her drives are cold. In the harbor she could show a glow when she gets under way.
- The radiators could swing out when she lies at an arm.
- The gun of the upper ship could train on something. It is one part with its own circle.
- Somebody on the wings of the bridge. There is a rail for them already.
