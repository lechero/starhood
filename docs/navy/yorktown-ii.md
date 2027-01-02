# EAS Lexington

`yorktown-ii`, the fleet carrier of the second flight. 960 m long, 320 m wide, number 16.

## What she is

Two carriers back to back. A carrier on the sea has a flight deck above and a wet hull below. In space both sides are above, so she has a deck on each, and the hangar lies between them and is open from side to side.

From far away she has the outline of a US carrier: a long flat deck, the corner of the angle to port, an island to starboard. Then you see the second deck, the daylight that comes through her waist, and the drives.

**The rule that holds her together:** the lower half is the upper half, rolled half a turn about her long axis. It is not a mirror image. A pilot who comes in on either deck has the lane, the lifts and the island at the same hand. So all of her is written for the upper deck and the port side, and `both` and `rolled` in `yorktown-ii-plan.ts` do the rest. Only the islands differ in size.

## What stands where

Stations run from 0 at the stern to 240 at the bow. One unit is 4 m.

| Station | What |
| --- | --- |
| 2 to 46 | Two blocks of drives with two bells each, port and starboard. Between them is the stern gate of the hangar, with her name above and below it |
| 11, 20 | Thrusters in fours and the aft collars, on the armor of the drives |
| 11 to 27 | 16 missile cells per deck, in the roof of a drive block. 32 in all |
| 54 to 88 | Gills, ten on each side, in the shade of both decks |
| 84 to 112 | The islands, to starboard of each deck. The large one is 147 m high, the small one 92 m |
| 88 to 176 | The hangar, with four openings of 68 m on each side. The one aft has its shutter down in front of the lower floor |
| 122, 143, 163 | Three lifts per deck. The middle one is down, with a fighter on it |
| 184 | The forward collars, on a housing between the decks |
| 180 to 240 | The bow: a stem half way between the decks, and sides that lean out to both |

Each deck also has four catapults (two over the bow, two over the corner of the angle), four close-in guns, two orange boats under the overhang, tractors, a crane, and people in jackets of the right colors.

**72 fighters:** 24 on the upper deck, 24 on the lower and 24 in the hangar. The hangar has two floors that face each other, and no ceiling.

## Numbers

| | Is | May be |
| --- | --- | --- |
| `display` | 37,604 triangles | 60,000 |
| `flight` | 7,692 triangles | 8,000 |
| Beam | 320 m | 340 m |
| Up, down | 205 m, 150 m | 210 m, 150 m |

The lower mast ends exactly at the limit of her room. The sheet is as it was: 72 fighters, 32 cells, eight guns.

## Collars

Four, all on her middle line: a pair at station 19.8 on the drives, and a pair at station 184 forward of the hangar. The pair forward lies between the two decks, 2 to 3 m inside their edges. An arm can reach it from the side, level, and has to stay within the 80 m between the decks. Aft of it the corner of the angle stands out 80 m further, so the arm must come in straight and not from behind.

## Her files

| File | What |
| --- | --- |
| `yorktown-ii.ts` | Puts her together. Collars |
| `yorktown-ii-plan.ts` | Measures that more than one file needs, and the half turn |
| `yorktown-ii-deck.ts` | One flight deck with all that is on it and under its edge |
| `yorktown-ii-waist.ts` | Bow, hangar, gills, drives, stern gate |
| `yorktown-ii-island.ts` | One island |
| `yorktown-ii-craft.ts` | The one place where a fighter is drawn |
| `yorktown-ii-parts.ts` | Parts that the kit does not have |

## The Block II fighter

`yellowjacket()` in `yorktown-ii-craft.ts` calls `parked` from the kit. Put `parkedYellowjacketII` there, with the same arguments. Count first, because she draws it many times:

- `display` draws 72. There is room for about 300 more triangles each. 250 is a good limit.
- `flight` draws 56, and there is room for **five** more triangles each. Keep `parked` there (`c.fine ? parkedYellowjacketII : parked`), or draw fewer.

## What the kit lacks

All of this is in `yorktown-ii-parts.ts` and could move to the kit:

- `face`, a flat outline with holes in it, cut into triangles. Her decks and hangar walls are made of it.
- `walls`, `level`, `beam` and `block` for sides, lids, struts and housings.
- `onWall`, a place on any sloped wall, so that paint and plates can lie on it.
- `greatBell`, a drive with petals, hoops and a throat that is hot only deep inside. A flat bright disc looked like a target.
- `array` and `lens`, the radar and the lamp of the kit with far fewer triangles. Lamps alone were 24,000 before.
- `hazard`, yellow stripes. `crew`, people in jackets.

## What I would do next

1. The Block II fighter on her decks.
2. A fighter that lands, and one on a catapult. The lane, the landing glass and the raised screens are ready for it.
3. Lifts that move. The opening behind each of them is real.
