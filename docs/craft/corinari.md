# The Corinari

The strike fighter of Aurora’s allies from Corinair. Her shape is Ryk Brown’s, measured from his own drawing. Until 2 January 2027 the game had a hull of its own for her, with wings swept forward.

| | |
| --- | --- |
| Id | `corinari` |
| Length | 8 m, ours: the drawing has no scale |
| Width over the wingtips | 13.95 m. The wings do not fold |
| Height | 2.4 m in flight, 2.8 m on her legs |
| Crew | 1 |
| Engines | 2, one through each wing |
| Guns | 2 cannons, one in each wing root |
| Weapons bays | 2 XS, side by side in the belly |
| Triangles, full and coarse | 25,506 and 10,046 |

## Where the code is

| What | Where |
| --- | --- |
| Hull, landing gear, and where her jets blow | [`src/engine/aurora/corinari.ts`](../../src/engine/aurora/corinari.ts) |
| The readings off the drawing, and the two cameras | [`src/engine/craft/corinari-sheet.ts`](../../src/engine/craft/corinari-sheet.ts) |
| The test that holds the hull to them | `corinari-sheet.test.ts` beside it |
| Plan | [`src/engine/craft/plans/corinari.ts`](../../src/engine/craft/plans/corinari.ts) |
| The tools she is built with | `hulls/eagle-kit.ts` and `others-kit.ts` in `src/engine/craft` |

## The source

[The development drawing of the Corinari fighter, 15 March 2014](https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg), © Ryk Brown. Link to it. Never copy it into the repository. It was opened and measured on 2 January 2027.

It is a shaded sketch, 1920 by 1280 pixels, and it shows her twice: from above and from below. There is no square view from the top, the side or the front, no scale and no color.

## How she was measured

A slanted view does not show a length directly, so the cameras had to be found first.

1. 21 points that can be found again were read, most of them on both sides of her or in both views. That gave 41 readings.
2. Three things are known about her: she is the same on both sides, the flat of her belly is level, and the belly cannot be seen in the view from above. With those, both cameras and one shape were solved together.
3. The upper view looks at her from ahead and starboard, 22° above. The lower one looks from ahead and port, 13° below.
4. The places of the smaller things, such as vents, grilles, hatches and joints, were then cast from the drawing onto the finished hull.

**How good this is.** The cameras miss the readings by 17 pixels, taken together. A half-span is 720 to 780 pixels, so that is a little over 2 percent of it. He drew her by hand, and the two views are not quite of the same craft. The rear corner of the wingtip is the worst, by up to 44 pixels.

These are thousandths of her half-span at the front corner of a wingtip. Only the ratio between two figures matters.

| Place | Aft of the nose | Out | Up |
| --- | ---: | ---: | ---: |
| Nose | 0 | 0 | 0 |
| Keel, first corner | 95 | 0 | −22 |
| Keel, second corner | 146 | 0 | −39 |
| Canopy, fore end | 144 | 0 | 77 |
| Canopy, first bow | 255 | 0 | 149 |
| Canopy, second bow | 299 | 0 | 159 |
| Canopy, third bow | 334 | 0 | 164 |
| Crest, fore corner | 502 | 61 | 168 |
| Crest, foot | 490 | 128 | 157 |
| Wing root, leading edge | 447 | 273 | 77 |
| Wing root, trailing edge | 1,268 | 352 | 109 |
| Wingtip, front corner | 983 | 1,000 | −128 |
| Wingtip, rear corner | 1,270 | 1,111 | −171 |
| Fin, foot of the leading edge | 939 | 664 | −27 |
| Fin, top of the leading edge | 1,030 | 789 | 184 |
| Fin, top of the trailing edge | 1,252 | 856 | 201 |
| Intake, inner corner on the wing | 633 | 381 | 46 |
| Intake, outer corner on the wing | 701 | 607 | −8 |
| Belly, fore corner of the flat | 420 | 197 | −4 |
| Belly, after corner of the flat | 1,024 | 234 | −15 |
| Belly, top of its side | 1,024 | 253 | 62 |

## The outline of the model

The test compares the built mesh with the table. Every place is on the skin to within 4 thousandths, on both sides. The fore corner of the belly is the exception, at 11: see the bays below.

| Seen from | What is compared | Within |
| --- | --- | ---: |
| The top | Leading edge, wingtip, and the stern in one line from tip to tip | 10 |
| The side | Keel, canopy, crest, the top of the fin, the droop of the tip | 10 |
| The front | The top of the fin and the droop of the tip | 10 |

From the top she is 1,270 long and 2,215 broad. So she is nearly twice as broad as she is long, which no other craft here is.

## What is drawn and what is ours

**Drawn:** the pointed nose with its chine, the canopy with three bows, the two grilles beside it, the hatch and the joints on the nose, the low shell behind with its thick lip and the slits under it, the crest, the two vents on each shoulder, the drooping wings, the engine through each wing with its slanted mouth and two small windows, the fins that lean outward, the arrowhead and the flat of the belly, and two doors side by side in it.

**Ours:**

- Her size. See below.
- Her colors, number and lamps.
- The nozzles. In the upper view the fairing of the engine hides the place behind it, and in the lower one the fairing ends before the stern. Ours stand on the wing behind the barrel.
- The guns. The drawing shows none.
- The landing gear, the small jets that turn her, and the hard point under each wing.
- The cockpit inside.
- What the bays hold, how deep they are, and how far forward they start.

## How long she is, and why

8 m. The drawing gives her shape and not her size, and three things pull on it.

1. **Aurora’s tubes.** Her wings do not fold, and the author says so. A launch tube takes 15 m at most, and a side lock on his own deck plan is 14 m wide. So 14 m across is the most she can have and still fly from Aurora, and 8 m long follows from her shape.
2. **Her glass.** A canopy of that share would fit a person better on a craft of 12 to 14 m. Ours is snug.
3. **His list of floor space.** He puts the Corinari above the Eagle. At 8 by 14 m ours takes less floor than our Eagle.

The second and the third ask for a craft about half as large again, or more, and that one could not pass the tubes. We gave the tubes the last word, because Aurora carries a full wing of her in the game. She was 21 m before, when her wings were narrow. Her length is one figure, `lengthM.corinari` in [`airframes.ts`](../../src/engine/aurora/airframes.ts), and everything else follows from it. `aurora.test.ts` says what fits.

## Weapons bays

He draws two doors side by side in the flat of the belly, and there they are. They tilt outward by 8.5°, as the belly does.

| Id | Where | Doors | First choice |
| --- | --- | --- | --- |
| `bay-fore` | Port | split | `bay-rack` |
| `bay-aft` | Starboard | split | `bay-rack` |

- The ids are from her older hull, where one bay lay behind the other. Saves hold them, so they stay.
- The doors start at 378 and not at about 580 as drawn, because a module needs the length. The fore corner of the belly moved forward for that, from 420 to about 374.
- A room is 4.1 by 1.1 m, and 0.8 m deep. Modules are made for 4.5 by 1.2 m, so hers are drawn a tenth smaller.

To look at them: `node --import tsx scripts/bay-views.ts <folder> --craft=corinari --bay=bay-fore`.

## What the flight deck reads from her

She shares no part with the Eagle any more. `corinariGear()` are her own legs, which are longer than the Takaran’s because her belly is higher, and they end on the same shoes. `corinariJets` says where her engines and her small jets blow.
