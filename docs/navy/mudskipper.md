# The Mudskipper, lander of the assault ships (`mudskipper`)

A box that wants to be a frog. Her face does most of it: two glass eyes that lean out, with a pilot in each, and a wide mouth whose lower jaw is the ramp. The rest follows: four legs with webbed feet that throw her off the ground, and four engines that swing at her corners.

**Every part has a reason.** The legs push her clear before the engines light, so that nobody who has just got out is burned. The webbed feet do not sink. The yellow eyes on her spine are what the arms of the assault ship hold her by. The fans in the top of the engine pods are coolers and not air intakes.

## What stands where

A metre is 5.22 units. Stations run from 0 at the stern to 240 at the bow.

| Part | Where |
| --- | --- |
| Hold with 34 red seats and a truck on six wheels | stations 38 to 186, behind the mouth |
| Ramp, let down to the ground | hinged at station 200 |
| Side doors, slid back, with a twin gun in each | stations 105 to 127 |
| Eyes | station 203, y ±20 |
| Engine pods | on arms at y ±69, two ahead and two aft |
| Main bells | the stern |
| Radiators and the spine with three yellow eyes | her back, stations 45 to 115 |
| 07 | both flanks, roof and belly |

`mudskipper-parts.ts` holds the tools that both craft are built with.

## For the other files

- `parkedMudskipper(c, s, y, z, long, folded, level)` puts one on a deck or in an alcove. `s` is her middle, `z` is the deck and `long` is her length in units of that ship. `folded` draws in the legs and engines. `level` is 2 for a close look, 1 for a harbor and 0 for the air. Without it, `c.fine` decides.
- `far` is for the air, in metres about the spot that she stands on, with lamps as `navyLander` has them.

## Numbers

| | |
| --- | --- |
| Triangles in `display` | 38,986 of 60,000 |
| Triangles in `flight` | 6,702 of 8,000 |
| Triangles in `far` | 288 of 300 |
| Size | 45.3 m long, 32.1 m across, 11.4 m up and 8.5 m down. Her `room` is 48, 20 and 14 |

The sheet said 60 marines or two vehicles. She has 34 seats and one truck, so now the sheet says that.

## What I would do next

- Move her. `swung` in `mudskipper-parts.ts` turns a pod about its arm, and the legs are built from a hip, a knee and a foot. An exhibit that folds and unfolds her would need little more than an angle.
- A version with her mouth shut, for flight up close. Today she always has the ramp down in `display` and `flight`.

## The kit: faults and parts

What I found in `kit.ts` and worked around in my own files. A face that is wound inwards gets the wrong shadow in the encyclopedia, although flat pictures look right, because the material draws both sides.

| In the kit | What is wrong |
| --- | --- |
| `slabHull` | the starboard side and the keel look inwards |
| `driveBlock`, and `kit.bell` in the classes | the walls of the block and the bells look inwards |
| `radiator` | of its two faces one always looks inwards, whatever the order of the corners |
| `thrusters` | the four bells look inwards |
| `blade`, and a few faces of `tube`, `slab`, `box` and `closeIn` | the same, small enough to leave |

`plateHull`, `bell`, `facing`, `solid`, `member`, `plate` and `rim` in `mudskipper-parts.ts`, and `cooler` and `jets` in `tarawa-ii-parts.ts`, do the same work with every face outwards. They could move to the kit.
