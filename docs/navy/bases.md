# The bases: where the second flight works

Norfolk is the home of the Navy, and the ships of the second flight ([the plan](README.md)) lie there beside the old ones for scale. Away from home they have places of their own. There are eight, scattered from Halfway to Titan. Each keeps station beside the berths of one world or balance point, so you see it every time you dock there.

| Base | Where | What it is | Who lies there |
| --- | --- | --- | --- |
| Midway | Halfway (Earth–Moon L1) | Fighter station. Two combs of 63 cells, and a deck to land on | The Gravely, 107 |
| Little Creek | The Moon | Landing craft. Seven pads on stalks, like a water lily | The Bataan, 5 |
| Holy Loch | Magpie Bridge (Earth–Moon L2) | Boats. Four pens cut into a rock, lit red | The Hake, 32, the Lamprey, 33, the Wahoo, 35, and the Tautog, 36, who comes and goes |
| Bremerton | O’Neill Yards (Earth–Moon L5) | The building yard | The Saratoga, 17, as far as she is finished |
| Ulithi | Cold Harbour (Sun–Earth L2) | Anchorage for a fleet. A ring of 18 islands | The Wasp, 18, the Porter, 104, and the Lawrence, 106 |
| Rota | Mars | A guest by treaty. A mole, gray on our side of a yellow line and red on theirs | The Preble, 100, the Gridley, 101, and the Truxtun, 103 |
| Adak | Callisto | Listening post. 48 masts in a ring | The Bainbridge, 96, and the Grayling, 37 |
| McMurdo | Titan | A town on a slab of ice, and a hospital | The Mercy, 19, an assault ship painted white |

They are named after places that the US Navy of the sea has or had. What stands there is our own.

Each has one idea that you can see from a berth two or three kilometers away, and a board with its name in letters that can be read from there. The rest is for whoever looks closer.

## Where everything is

| What | Where |
| --- | --- |
| Who lies where, how many people, how wide | `src/lib/world/navy-bases.ts`. The models, the pages and the tests read it there |
| What a ship is called | `shipNames` in `src/lib/world/space-navy.ts`, by number. Her stern says it too |
| The models | `src/engine/uncharted/navy-bases/<id>.ts`, one file a base |
| Parts that they share | `kit.ts` beside them: causeways, tanks, sheds, cranes, pads, boards, and the arms that hold a ship |
| What is drawn, and in which pieces | `index.ts` |
| The paint, and what flies about | `scene.ts` |
| Their pages | `src/data/starhood/navy-bases.ts`. The stage of the encyclopedia shows the same model, with its traffic |

## How a base hangs at a berth

- It is hung from the root of the pier in `small-ship-pier.ts`, in meters, in the frame of the station: +x is where the bow of the visitor points, +y is towards the world, +z is up.
- All eight stations of a world have it, as they all have Norfolk at the Earth.
- `at` in its file is where its middle is, and `turn` faces it to the visitor. The free place in the view is to the right of the ship, a good kilometer aside and nearly four off. Its top stays below z −1250: above that fly the ships of [the balance points](../UNCHARTED.md#way-stations-at-the-lagrange-points).
- **The stations of Mars and Titan go round in a plane that is tilted by 27 and 28 degrees.** A station leans with it, now one way and now the other, and a base that hangs three kilometers off would swing out of the view. `level: 0.5` takes half of the lean back. The test fails when a base needs it and does not have it.
- **Your own ship keeps clear of it without any rule.** Of 120 planned flights to and from the eight places, none came closer than 1.8 km. If you move a base, count again.
- It is built a piece at a time while you are still on your way (`baseParts`), and at most for 5 ms a picture if you load a save at the berth.
- A berth with a base draws 140,000 to 240,000 triangles in 21 to 34 calls, station and all.

## What moves

Each base has one to three squads, flown with `navy-routes.ts` as those of Norfolk are. They are drawn within 12 km of a berth, and keep still with reduced motion.

| Base | Who |
| --- | --- |
| Midway | Seven fighters leave comb A, one every 19 seconds, go round, land on the deck and ride down on a lift. Two pairs keep watch |
| Little Creek | Four landers to the Moon and back, and one that practices between the deck of the Bataan and pad 5 |
| Holy Loch | The Tautog backs out of her pen, is gone for a while and comes home. Three harbor boats |
| Bremerton | Two gantries over the dock, and four boats that carry plates |
| Ulithi | Two landers from the Wasp to Mog Mog, four fighters on watch and four harbor boats |
| Rota | Two landers with the mail for Phobos, a pair of fighters and three harbor boats |
| Adak | A pair of fighters and three harbor boats |
| McMurdo | Two landers as an ambulance, from the Mercy to Titan and back by way of the strip |

## The tests

`navy-bases.test.ts` checks every base:

- The ships of the sheet are the ships of the model, and the base has between 15,000 and 62,000 triangles.
- Nothing touches a ship but the claws at her collars.
- Nobody who flies hits anything, over the whole of each round. A craft counts as a flat ellipsoid, as large as she is.
- The base and its traffic stay clear of the station at all eight berths, and of whoever else flies there. Where it levels itself, at both ends of the lean too.

When one fails, it names who, where and when.

## To look at one

- In the encyclopedia: `/encyclopedia?object=base/<id>`. That is the quickest way, and it is the same model with the same paint.
- In the game: dock there, or stage a save. After a load the camera needs up to a minute to settle when the computer is busy. Judge nothing before that.
- After a change to a model, take its small picture again: [the encyclopedia](../ENCYCLOPEDIA.md) says how.

## To build another

1. Find the one idea. If you cannot say it in a sentence, it is not a base yet.
2. Write its sheet, with ships that have no other berth, and add their names to `shipNames`.
3. Write its file. Start with the ships, because they are the largest things, and put the base round them. `moor` gives the arms and where a pier has to reach.
4. Look at it from the berth, then from the other side and from below.
5. Write its page. Say nothing on it that the model does not show.

## What is not there

Nobody can dock at a base, and nobody there gives work or hails you. Pip does not talk about them yet. A captain with a reserve commission would be the first to have a reason to go.
