# Small craft

The fighters, strike craft and gunships of our side and her allies. Each one is two files, and every table of the game reads her from there.

| What | Where |
| --- | --- |
| Name, size, guns, bays, sources, cameras | `src/engine/craft/plans/<id>.ts` |
| Her hull | `src/engine/craft/hulls/<id>.ts`. The first four are older: `falcon.ts`, `eagles.ts`, `corinari.ts` and `takaran.ts` in `src/engine/aurora` |
| The contract both follow | `src/engine/craft/types.ts` |
| Where a hull meets her weapons bays | `src/engine/craft/bay-kit.ts` |
| The list of craft, in hangar order | `src/engine/craft/plans.ts` and `hulls.ts` |

The chart, the battle, the encyclopedia, the fitting screen, the weapons range and the hangar need no edit for a craft. A craft with `ready: false` is in none of them.

## What we know about them

Ryk Brown owns these names and designs. Link to his drawings. Never copy one into the repository, and never upload one.

| Craft | What there is | Who says it |
| --- | --- | --- |
| Falcon | [An isometric development drawing](https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-FalconIsometric-01-15-14.jpg) and [an action shot](https://frontierssaga.com/wp-content/uploads/2014/01/Falcon-Action-Shot-1-29-14.jpg), and [a size reference with people](https://frontierssaga.com/wp-content/uploads/2015/09/Ships-Size-Reference.jpg). 23 m long: see [her own page](falcon.md) | The author. The length is our measurement |
| Eagle | [The development drawing of the EDF fighter](https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-for-EDF-Fighter.jpg). Its title block says “EDF FIGHTER (EAGLE)”. See [eagle.md](eagle.md). A lifting body, with retracting wings, intakes, and fans for vertical flight | The author. The lifting body is a reader’s word |
| Corinari | [A development drawing](https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg). Her wings do not fold. Our hull is measured from it: see [corinari.md](corinari.md). It has no scale, so her 8 m are ours | The author |
| Takaran | No drawing found. Her wings do not fold | The author |
| Super Eagle | No drawing found. She takes the floor space of an Eagle. A jump drive would cost her the fans and room for weapons, and nobody says she has one | [The author](https://frontierssaga.com/community/frontiers-saga-ship-designs/jump-drive-equipped-super-eagle/) |
| Super Falcon | No drawing found. She takes the floor space of a Falcon. [Our design](falcon.md) | [The author](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) |
| Reaper | No drawing found. A jump craft with more ordnance than an Eagle, and a centre pod that comes off | [Readers](https://frontierssaga.com/community/frontiers-saga-ship-designs/reapers/), who do not agree |
| Cobra | No drawing found. A fast attack gunship, smaller than a scout, with many guns. A reader gives 100 by 50 by 20 m | [The author on the type, a reader on the figures](https://frontierssaga.com/community/frontiers-saga-ship-designs/scout-ships-fast-attack-craft/) |
| Dragon, Super Dragon | Nothing found on the author’s site on 2027-01-02. The names came from Miguel | Nobody yet |

By floor space, largest first, the author ranks scout and gunship, troop shuttle, Falcon and Super Falcon, comm drone, anti-ship missile, torpedo, Corinari and Takaran fighter, personnel shuttle, Eagle and Super Eagle, utility shuttle.

Where no drawing exists the design is ours, and her page and her notes say so. Never write that a book says something unless you have read it there.

## To build or rebuild one

1. Read the drawing in the browser, if there is one, and measure it. `docs/CANON-FLEET.md` shows how the Jung fighter was done.
2. Build the hull with `src/engine/aurora/surfaces.ts` and `mesh.ts`. +X is forward, +Y port and +Z up. Stay under 60,000 triangles, and honor `detail` for parked rows.
3. Declare her bays in the plan with a `module` and the `paint` of their doors, and shut them with `shutDoors` from `bay-kit.ts`. With `openBays` leave the doors off and the skin open.
4. Look at her: `node --import tsx scripts/craft-views.ts <output directory> <id>` takes about two seconds.
5. Bring `mesh`, `guns`, `outline`, `views` and `pylon` up to date. `src/engine/craft/craft.test.ts` holds the plan to the mesh.
6. Set `ready: true`. Then draw her outline with `node --import tsx scripts/silhouettes.ts <id>`, and take her small picture as `docs/SHIP-FINISH.md` says.
7. Write down what is drawn and what is ours in `docs/craft/<family>.md`.

Aurora’s tubes, lifts and bays are built round the Eagle, the Corinari and the Takaran. Their landing shoes and folded width stand where the catapult expects them, and `jets` in `eagles.ts` says where the engines of each blow: see `airframes.ts`. Ids of mounts and bays are in saves, so they never change.
