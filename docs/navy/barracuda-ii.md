# EAS Moray, the attack boat

`barracuda-ii`, 260 m, number 31. The Barracuda without the water: one smooth black body, a sail, and nothing that shines. From the side she is a submarine at once. What makes her a spaceship you find later: the drive is a flame round a dark plug, the rudders are antennas, and there is a store for her heat where a keel would be.

Her frame is 240 units long, with station 0 at the stern and 240 at the bow. A unit is 1.083 m.

## What stands where

| Part | Station | What it is |
| --- | --- | --- |
| Shroud | 2 to 33 | A ring with a lip of 16 teeth. It hides the glow from every side but dead astern. Behind it a plug in the middle of the flame, and 13 vanes for the cold gas that runs round it |
| Fins | 34 to 74 at the root, their pods 19 to 54 | Four in an X. Each is an antenna, with a pod at the tip that has eight thruster mouths and a spike. Nothing on them moves |
| Name | 72 | MORAY in gray, high on both sides |
| Hatches | 66 to 130 | Two rows of eight on the flat of her back, each with a hinge outboard. A white line on either side says how far it is safe to walk |
| Rescue hatch | 138 | In a white ring, behind the sail |
| Star | 150 | Two grays |
| Sail | 147 to 188 at its foot | It grows out of her back in one curve. Number 31 on both sides, an eight-sided array, rungs, four masts, and two planes that are antennas. The two small running lights on their tips are her only lamps |
| Flank arrays | 80, 106 and 149 | Three long plates on each side |
| Thrusters | 182 | Four flush sets of four mouths, above and below on both sides |
| Tubes | 190 and 194 | Three on each side. Each is a trough that runs out level to the bow, with a steel door that looks ahead |
| Cheek arrays | 206 | Four, eight-sided and flush |
| Nose | from 219 | One smooth cap that ends aft in teeth |
| Heat store | 50 to 196, under her keel | A long flat ridge. On it an array (78), the double door (104, 35 m long, white corners) and eight caps for ice (134 to 161) |

What her sheet says can be counted on her: six tubes and 16 hatches.

The collars are at station 128, 18.7 units to either side and 0.6 below the middle. A white ring is painted round each.

## Numbers

| | |
| --- | --- |
| `display` | 57,410 triangles |
| `flight` | 7,026 triangles. The tubes are paint there, and the teeth of the nose are left out |
| Size | 257 m long, 44 m over the fins, 45 m up to the masts and 22 m down, so she is well inside her `room` |

## Her files

`barracuda-ii.ts` puts her together and picks the tone of each tile. The others are `-form` (the body as one surface, and the ways to work on it), `-paint`, `-bow`, `-deck` (back, flanks and belly), `-sail` and `-stern`.

## Her finish is not right yet

The encyclopedia draws her with the numbers that all ships of the second flight share, in `space` in `src/engine/encyclopedia-view.ts`. They cover her in small bright plates, and she is meant to be the smooth one. This is what I would give her, tried in a scratch page with the same material, light and shadows:

```ts
{ grown: true, open: 0, worn: 0.1, relief: 0.0015, lamps: 0, gloss: 0.6 }
```

- `grown` leaves out the plates. She has tiles and seams of her own.
- `relief: 0.0015` is 0.2 × 2 / 260. The view scales a ship down to two units, and the depth of a seam has to shrink with her. With 0.5 × 2 / 260 and the other numbers as they are the bricks go, but the worn spots stay, and on black they look like confetti.
- `lamps: 0`, because she has no window.

Her small picture in the list was taken with the old numbers. Take it again after they change.

## Parts that could move to the kit

All of them are in `barracuda-ii-form.ts` unless it says otherwise.

- `facing(rows, out)` turns a sheet of points so that it looks outward. A face that is wound inside out is lit almost right, but the encyclopedia gives it the wrong shadow. About a third of mine were. A drawing in flat color does not show it.
- `skin`, `laid`, `drawn`, `stood` and `hoop`: a place on a curved hull, and paint, lines, plates and rings that bend with it. The kit's own lie flat and sink into a round body.
- `ridge` and `onRidge`: a flat deck that grows out of a round hull.
- `lane`: a trough cut into a hull, for a tube or a recess.
- `array`: the Navy's eight-sided radar, flush and dark.
- `mouth`, in `barracuda-ii-stern.ts`: one small thruster mouth, flush.

## What I would do next

1. Set her finish and take her small picture again.
2. Look at her in the Roads, in the light of the harbor, when the arms are there. She is dark, so she needs a lamp or the Earth behind her.
3. Open one tube and a pair of hatches for a close look. Both are deep enough to be given an inside. There are 2,600 triangles left, and the vanes could give up some more.
4. Let her go dark: no running lights and no blue ring when her drive is cold.
