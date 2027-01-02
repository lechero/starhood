# The Dragon and the Super Dragon

Two heavy strike craft of our own. They are for targets a fighter cannot hurt, and they live by their weapons bays.

| | Dragon | Super Dragon |
| --- | --- | --- |
| Length | 55 m | 72 m |
| Wingspan | 52 m | 63 m |
| Height on her shoes | 15 m | 19 m |
| Crew | 3 | 4 |
| Guns | Two heavy plasma guns | Four horn rails |
| Weapons bays | 3, with room for 4 modules | 7, with room for 7 modules |
| Drives | 5 | 6 |
| Id | `strike-dragon` | `super-dragon` |
| Plan | [`plans/dragon.ts`](../../src/engine/craft/plans/dragon.ts) | [`plans/super-dragon.ts`](../../src/engine/craft/plans/super-dragon.ts) |
| Hull | [`hulls/dragon.ts`](../../src/engine/craft/hulls/dragon.ts) | [`hulls/super-dragon.ts`](../../src/engine/craft/hulls/super-dragon.ts) |

## What the sources say

Nothing that we found. On 2 January 2027 we looked for a craft called Dragon or Super Dragon here:

| Where | What was there |
| --- | --- |
| [The author’s site](https://frontierssaga.com/), searched for “dragon” | One result, and its excerpt does not have the word |
| [His forum](https://frontierssaga.com/community/), searched for “dragon” | A book title, a figure of speech about a “Jung dragon”, an episode of a TV series and dictation software |
| Forum threads on Part 3 ship designs, carriers, concept art, scout ships and fast attack craft, Reapers, and the fan-built Eagle | No Dragon |
| Two web searches | No Dragon |

We could not read the two Fandom wikis, which refuse automated readers, or a page of the books that no longer exists. We did not look through the book covers or search the text of the books. A Dragon may be in one of them.

The two names came from Miguel. **Everything else here is ours:** the shapes, the sizes, the crews, the guns, the bays, the numbers on the fins and the place in the Alliance. No page that we read calls them EDF craft, and we do not either. If a source turns up, it goes first.

## Why the id is `strike-dragon`

The encyclopedia already has a page `dragon`, the Kristang dropship of Expeditionary Force. Ids are shared by all universes and go into saves, so the strike craft has one of her own. Her name on screen is Dragon.

## Three sketches

We built three rough hulls and looked at each from above, from port and from the bow.

- **A, the wyvern.** A long neck, an open throat under it, cranked wings and five drives in a row.
- **B, the drake.** A broad flat body with a gun boom ahead of each shoulder.
- **C, the serpent.** A slim hull with four raked wings near the stern.

We chose A. No other craft in the hangar has that outline from above, from the side or from ahead, and there is a reason for each of its parts. The Super Dragon took the gun booms of B and the second pair of wings of C, so she has an outline of her own and is not the Dragon drawn larger.

## The Dragon, part by part

One unit of her builder is 2 m.

- **Neck and head.** The reactor and the drives are in the stern, and the crew is as far from them as the hull allows. Seven collars of armor overlap along the neck. The pilot and the gunner sit side by side, and the weapons officer sits behind and above them.
- **Throat.** The open intake under the neck takes in propellant where there is gas to take. Two fans stand deep inside it behind four guide vanes. Its trunk has a flat floor and flat walls, and the bays are there.
- **Wings.** They are radiators. A spar runs out to the wrist, three fingers spread from it, and glowing pipes lie between them. The crank keeps the hot faces clear of the hull and of the bays.
- **Scales.** Loose plates cover the reactor and can grow with the heat. They are dark at the neck, copper over the reactor and blue near the drives, as steel is that has been hot.
- **Drives.** Five in a row, the largest in the middle. Each has a banded barrel, an outer ring of petals and a throat with a spider in it.
- **Guns.** One on each shoulder of the trunk, close to the middle line, so their recoil hardly turns her.
- **Landing.** Four clawed shoes on short legs. The belly doors open between them.

## The Super Dragon, part by part

- **Two throats.** They stand on either side of a keel trunk, which ends in a ram of pale armor. She can lose one and fly on.
- **Gun horns.** A boom on each shoulder carries two rails past the cockpit. The crew does not look into the flash, and there is room behind the guns for a bay.
- **Four wings.** The great wings have four fingers. They stay under 64 m from tip to tip, the widest craft that the lift of the carrier takes. The small ones forward cool the guns.
- **Scales and keel plates.** A ridge of brass and iron plates runs down her back over the seam between the two reactors.
- **Six drives and a tail.** The tail parts the drives into two groups of three. It carries three vanes, and it holds the bay that looks astern.
- **Neck.** Short and thick, because the horns already hold her guns forward.

## Weapons bays

A size S station is 8 by 2.4 by 1.6 m, and an XS one is 4.5 by 1.2 by 1 m. Every station in both hulls is that large, so a module keeps its true size. `module` is not set in either plan: the modules come from the weapons-bays branch, and the last column has the ids they have there. It is what we would load.

**Dragon**

| Id | Where | Doors | Size, modules | Load |
| --- | --- | --- | --- | --- |
| `belly` | Floor of the trunk | Split | S, 2 side by side | Two torpedo cradles (`bay-torpedo`). This is her reason to fly. |
| `flank-port`, `flank-starboard` | Walls of the trunk under the wings | Fold | XS, 1 each | A missile rack (`bay-rack`) to port, decoys and a jammer (`bay-decoy`) to starboard |

**Super Dragon**

| Id | Where | Doors | Size, modules | Load |
| --- | --- | --- | --- | --- |
| `keel-fore` | Keel trunk, forward | Split | S, 1 | Plasma lance (`bay-lance`) |
| `keel-aft` | Keel trunk, aft | Split | S, 1 | Torpedo cradle (`bay-torpedo`) |
| `flank-port`, `flank-starboard` | Outer walls of the throats | Fold | S, 1 each | A rotary launcher (`bay-rotary`) in each |
| `shoulder-port`, `shoulder-starboard` | Crowns of the gun horns | Slide | XS, 1 each | A swarm pod (`bay-swarm`) in each. The darts leave upward and clear the wings. |
| `tail` | Under the tail | Slide | XS, 1 | Decoys and a jammer (`bay-decoy`), for whoever follows her |

With `openBays` both hulls leave the doors off and cut a real hole in the skin. The tests look straight into every bay: the shut door is flush, the skin round it is flat, no part of the hull is in the room, and no two rooms meet.

## Guns

| | Dragon | Super Dragon |
| --- | --- | --- |
| On the range | Two heavy plasma guns, slow and bright, 310 | Four horn rails in quick pairs, 345 |
| Catalog part of each gun | `plasma-xs` | `rail-xs` |

The parts are XS because the barrels are about 4.5 m long. A size S rail turret is 12 m long and weighs 100 t, and she could not carry four.

## For whoever changes them

- Both hulls share [`dragon-kit.ts`](../../src/engine/craft/hulls/dragon-kit.ts), with paints, plates, tubes, guns and shoes, and [`dragon-parts.ts`](../../src/engine/craft/hulls/dragon-parts.ts), with cockpits, throats, wings, fins and drives.
- Every cut comes before any part that is laid on the hull: `cutCockpit`, then `openBay`, then the rest.
- The Dragon has about 45,000 triangles and the Super Dragon about 52,000, and in a parked row about 9,000 and 12,000. The limit is 60,000. Keep some 7,000 free on the Super Dragon: the moving doors of the weapons-bays branch cost about 1,000 for each bay.
- After a change to a hull, trace the silhouette and take the small picture again. `scripts/silhouettes.ts` keeps a row that is there, so delete the row first.
- If you move a wing or a trunk, measure `outline`, `pylon` and `mesh` in the plan again.
