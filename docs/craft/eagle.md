# Eagle and Super Eagle

The Eagle is Aurora’s own fighter, 48 of them on B deck. Her hull follows the author’s drawing. The Super Eagle is our own design, because no drawing of her was found.

| | Eagle | Super Eagle |
| --- | --- | --- |
| Hull | `src/engine/aurora/eagles.ts` | `src/engine/craft/hulls/super-eagle.ts` |
| Plan: guns, bays, cameras | `src/engine/craft/plans/eagle.ts` | `src/engine/craft/plans/super-eagle.ts` |
| Test | `src/engine/aurora/eagle-sheet.test.ts` | `src/engine/craft/hulls/super-eagle.test.ts` |
| Length | 17 m, ours | 18.4 m, ours |
| Span, wings out | 12.9 m | 14.7 m |
| Width, wings in | 8.3 m | 9.5 m |
| Guns | 2 railguns | 4 railguns |
| Weapons bays | 1 | 4 |

Both are built with `src/engine/craft/hulls/eagle-kit.ts` and share the cockpit in `eagle-cockpit.ts`. All figures there are laid out as on a drawing sheet: aft from the nose, out to port, and up from the thrust line, in thousandths of the Eagle’s length.

## Is the EDF fighter the Eagle?

Yes. The title block of [the author’s drawing](https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-for-EDF-Fighter.jpg) reads “EDF FIGHTER (EAGLE)”.

The sheet has two views from above and ahead: her wings out, for an atmosphere, and her wings in, for space. It gives no scale and no color.

## How she was measured

A slanted view does not show a length directly, so the camera had to be found first. She is the same on both sides, and that gives enough pairs of points to solve for it. The best fit looks at her from 65° off the bow and 26° above, with the picture turned by 7°. The corners of the drawing then fall within 1 to 2 percent of her length of where that camera puts them. That is how good every figure below is.

These are thousandths of her length. The test holds the model to all 25 measured corners, each to within 10.

| Corner | Aft of the nose | Out | Up |
| --- | ---: | ---: | ---: |
| Foot of the windscreen | 102 | 0 | 2 |
| Canopy at its hoop | 204 | 0 | 26 |
| Rear of the canopy | 300 | 0 | 35 |
| Upper lip of the intake | 174 | 84 | −17 |
| Front of the slot in the wing | 411 | 146 | −19 |
| Rear corner of the inner wing | 832 | 260 | −46 |
| Tip of the outer wing | 672 | 402 | −43 |
| Front of the fin at its foot | 797 | 80 | −5 |
| Front of the fin at its tip | 939 | 137 | 112 |
| Lip of the nozzle | 937 | 0 | 33 |
| End of the tailplane | 1,064 | 82 | −9 |

She ends at 1,064 and not at 1,000, because the first count of her length stopped short of the tailplane. Only the ratio between two figures matters.

## What is drawn and what is ours

**Drawn:** the chined nose with a step in it, the long canopy with one hoop, the curved door behind it and the D-shaped hatch after that, the raked cheek intakes, two square recesses with round vents on each cheek, the small teardrop with a grille, the shoulder fairings, the inner wing with its flap, the slot and the outer panel that comes out of it, one round nozzle with petals, two canted fins with a gap before the rudder, and tailplanes that each have a small panel of their own.

**Ours:**

- Her length. 17 m is the figure the game already had, and Aurora’s deck is laid out for it.
- Her paint and lamps.
- The guns. The step in the chine looks like a place for one, and the sheet does not say so.
- Her belly, which neither view shows: the weapons bay, the gear, a pylon under each inner wing, and the exits of the lift fan.
- The cockpit inside.
- How the outer panel moves. The sheet shows it out and in, and we turn it about the front end of the slot.

**From the forum:** the author writes that [a jump drive would take the place of the fans, their ducts and the weapons](https://frontierssaga.com/community/frontiers-saga-ship-designs/jump-drive-equipped-super-eagle/). So she has fans, ducts and a place for weapons. That the door behind the cockpit covers the fan is a reader’s idea, and so are the words “lifting body”.

## On Aurora

- Her wings stay in for space and come out only in air, as the sheet says. The deck, the catapult and the battle all show them in.
- She has one engine on the middle line. The Corinari and the Takaran keep two. `jets` in `eagles.ts` says where each of the three blows, and the flight deck and the battle read it from there.
- Her shoes stand where the clamps and the pads expect them, 1.575 units below her origin. Nothing on the decks had to move.
- `eagleParts` still hands out all three bodies. `gear` and `legs` are the Eagle’s own, and `struts` are for the other two.

## The Super Eagle

**What the author says:** she takes the floor space of an Eagle, and a jump drive would cost her the fans and the room for weapons. Nobody says she has one, so she has none.

**What is ours:** everything else. She is meant as the next step from the drawing above.

- **Kept from the Eagle:** the chined nose, the raked intakes, the vents on the cheeks, the slotted wing that holds its own outer panel, the canted fins, the flash and the chevrons.
- **New:** two seats under a longer canopy, two engines side by side with flat nozzles that turn up and down, a broad flat belly, strakes below the tail, and guns in both shoulders.
- **Darker paint**, so that nobody takes one for the other.

With her wings in she is 18.4 by 9.5 m. The stands of a wing of Eagles are 20.0 m apart, nose to tail, so 1.6 m stay free between two of them. She also passes the 14 m side locks. The test checks both.

### To put her on Aurora

She is not one of the wings in `wingTypes`. That would take:

1. Her name in `wingTypes` in `src/lib/flight/aurora/grid.ts`. Saves hold that name, so it never changes afterwards.
2. Her length in `airframes.ts`, and the 12 stands to a row that the Eagle has in `parking`.
3. Her cost in `ship-assembly.ts`, and her number of stands in `wingStands`.
4. Her body, panels, gear and `jets` in `eagleParts` and `makeEagle`. She has no landing gear yet, only its doors.
5. A way for `rig`, the cutaway and the battle view to ask whether a craft folds. They ask for `'eagle'` by name today.
6. A look at the launch tubes. Her lane is 15.8 m wide, and her fins stand higher than an Eagle’s.

## Weapons bays

Every bay is size XS, 4.5 by 1.2 by 1 m, with one station. This is what the plans load. The Super Eagle has the rack to port and the rail pod to starboard:

| Craft | Bay | Where | Module |
| --- | --- | --- | --- |
| Eagle | `belly` | Under the spine, behind the lift fan | Missile rack |
| Super Eagle | `belly-port`, `belly-starboard` | Side by side in the flat belly | One missile rack and one rail pod |
| Super Eagle | `cheek-port`, `cheek-starboard` | In the side wall of each cheek, and open sideways | Swarm pod on one side, decoy and jammer pod on the other |

The test looks straight through every door: shut it lies flush, and open there is nothing in the room.
