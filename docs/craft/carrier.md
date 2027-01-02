# The Simurgh

A fleet carrier, 1,920 m long, that takes every small craft of our side and shows them off. Her name, her shape and every number here are **our own**. No book and no drawing shows her.

| | |
| --- | --- |
| Look at her | `/carrier` |
| The gallery | `/carrier?deck=gallery` |
| One craft in it | `/carrier?craft=eagle`, or the id of any finished craft |
| Her page | `/encyclopedia?object=simurgh`. “Enter her gallery” is under the model |
| On the chart | In orbit of Earth, at 1.59 ring radii, and in the Fleet list of Admiral |

## What we read first

Ryk Brown owns the Frontiers Saga. We link to these pages and copy nothing from them.

| Source | What it says | Who |
| --- | --- | --- |
| [Carrier Class](https://frontierssaga.com/community/frontiers-saga-ship-designs/carrier-class/), January 2016 | A massive carrier is a fine idea, and a poor investment for the Alliance for now. Super Eagles intercept and give close air support | The author |
| The same, April 2016 | It depends on the mission. Fighters do little against ships that can jump away. They shine over a planet: ground support and command of the air. Battle platforms might grow into something like a super carrier | The author |
| The same | Carriers of 100 to more than 300 fighters. Pilots are the real limit. A deck on the outside makes rearming hard | Readers |
| [Fighter alleys](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/), 2015 | Small craft by floor space. Only the main hangar takes a scout or a gunship | The author |
| The same | 26 interceptors in the port alley, two ready and 24 behind them | A reader, from episode 6. We have not checked it |
| [Scout ships and fast attack craft](https://frontierssaga.com/community/frontiers-saga-ship-designs/scout-ships-fast-attack-craft/) | A gunship is smaller than a frigate and larger than a scout | The author |
| The same | 100 by 50 by 20 m | A reader |

So she is a ship for holding the sky over a world, and not for a duel. She has many tubes, four twin guns, point defense, and escorts.

**The name.** The Simurgh is the great bird of Persian legend. In Attar’s poem, thirty birds set out and find that they are what they were looking for: “si murgh” means thirty birds. She has thirty tubes. A web search on 2027-01-02 found no ship of this name in the saga. That is no proof that there is none.

## One way through

A pilot, a fighter and a torpedo each move through her in one direction, and no two ways cross.

1. **Home.** A craft comes in over the stern, into an open lane 104 m wide that runs to the bow. Whoever misses the deck flies on and out. The drives sit outboard, so nobody lands through her exhaust.
2. **Small craft** turn off through doors in the walls of the lane, into the alleys behind the tubes. They take on fuel, then rounds, as they move up the line, and leave by the front.
3. **Broad craft** ride on to the lift, 126 by 74 m, and go down to the gallery and the heavy hangar. They leave through the mouth in the bow, 84 by 42 m.
4. **Rounds** come up from the armored keel, straight under the alleys. They never cross a deck where craft move.
5. **Pilots** sleep in the shoulders beside the lane, one deck from their craft.

One tower over the starboard wall sees the whole lane. Seen from above she is a bird with spread wings. Aurora has a smooth closed hull, and the Jung carrier has a flat roof with two tunnels under it. Nobody takes this ship for either.

| Room | From the bow | Length |
| --- | --- | --- |
| Lip and throat, with the catapult | 0 m | 136 m |
| Lift | 136 m | 134 m |
| Gallery | 270 m | 480 m |
| Heavy hangar | 750 m | 780 m |
| Workshops | 1,530 m | 130 m |
| Reactors and drives | 1,660 m | 260 m |

## The sum behind her size

`sizing` in `src/engine/carrier/ship.ts` does this sum from the true size of every craft in `plans.ts`, finished or not. `layout.test.ts` fails if she no longer has the room.

| She carries | Of each kind |
| --- | --- |
| Small craft, which fit a tube | 24 |
| Medium craft, up to 60 m | 6 |
| Large craft | 2 |
| One more of each | On show in the gallery |

“The ten” is what the craft measured on 2027-01-02, on the branches that rebuilt them. The next column adds a gunship of 100 by 50 by 20 m, as the reader gives it.

| What it asks | The ten | With a gunship | She has |
| --- | --- | --- | --- |
| Craft in the wing | 124 | 126 | |
| Small craft in line behind 30 tubes | 96, so 4 to a tube | 96 | 4 to a tube |
| One tube, its lock and its line | 226 m | 226 m | 226 m |
| Heavy hangar, craft along both walls | 500 m | 606 m | 780 m |
| Gallery, one of each | 349 m | 420 m | 480 m |
| Rounds for ten flights each | 6,720, or 235,200 m³ | 7,200, or 252,000 m³ | |
| Fuel for ten flights each | 565,711 m³ | 732,378 m³ | |
| Magazine and tanks together | 800,911 m³ | 984,378 m³ | 2,376,000 m³ in the keel |
| Crew: fly, work the decks, run the ship | 252, 888, 600 | 270, 948, 600 | |
| Berths, at 40 m² a head | 69,600 m² | 72,720 m² | 492,000 m² |

The hangar is long because it was first measured for craft up to 100 m: those ten ask for 763 m. The room left over is for what comes next.

The rooms in a row make 1,920 m. Aurora is 1,477 m with 48 fighters and 12 shuttles, by the author’s own sheet. The Simurgh is a third longer and carries a little over twice as many.

The largest craft she takes is 120 m long, 64 m across and 30 m high.

## The gallery

`arrange` in `layout.ts` places any number of craft of any size. Small ones stand nearest the lift, in two rows, on tables that turn. A craft that is too long to turn gets a fixed berth. Nothing in it is written for one craft by name: a craft is on show as soon as her plan says `ready: true`.

The tests hold these for the ten craft on this branch, the ten as the other branches built them, the same with a gunship, one alone, ten of the largest, and forty random wings:

- No stand, bench or way of a craft overlaps another.
- Every craft clears her doors, the lift, the mouth and the lane, with room to spare.
- No flight jumps, and none touches the hull. `hull.test.ts` flies each craft against the armor as it is built.

| File in `src/engine/carrier` | What it does |
| --- | --- |
| `ship.ts` | Her rooms, doors, guns and drives, and the sum. Plain data, in meters |
| `layout.ts`, `measure.ts` | The stands, and the true size of a craft |
| `sortie.ts` | One flight on one clock: stand, catapult, pass, lane, lift, stand |
| `hull.ts`, `hall.ts` | The ship and the hall. `open: true` cuts the lift well and the windows |
| `show.ts` | The scene: sky, ship in the sun, hall under its lamps, with one camera |
| `sights.ts` | The places on the outside with a closer view |
| `page.ts` | What the encyclopedia says. No 3D code |
| `bay-demo.ts` | The weapons bays of the craft on the raised post |
| `flight-gear.ts` | Her deck in a battle: 44 berths, their tubes, the lane and the lift |
| `flagship.ts` | What she brings when she leads an exercise: hull, rounds and deck |

The page is in `src/components/carrier`. It loads the scene only when it is opened. On a phone it builds the craft at half detail. With reduced motion the camera cuts instead of flying, the tables stand still, and a launch plays as a row of stills.

| Key | |
| --- | --- |
| Left, right | The craft before and after. On the picture itself they turn the camera |
| L | Launch |
| Space | Pause and go on |
| Escape | One step back |

## The weapons bays in the gallery

`bayDemo.make` in `bay-demo.ts` is `galleryBays` of [the weapons bays](weapons-bays.md). The page works without it, and another function can take its place. It gets the chosen craft on her raised post: her frame in builder units, her hull, her paint, and an empty bench beside her for loose modules. It returns the modules to choose from, and what opens the doors. The page then shows the buttons by itself. Give the craft a hull without doors with `craftGeometry(id, { openBays: true })`.

## Where she keeps out of the way

- She is under your flag in Admiral, and you can steer and refit her. She cannot be sent alone against a raider: see `posted` in `fleet-intercepts.ts`.
- Uncharted offers her as no stop, because she has no captain. One needs a name, a greeting and a portrait in `src/lib/uncharted/captains.ts`.
- Aurora’s wings, saves and money are as they were.

## In a battle

She leads the last exercise in the list, **Simurgh**, off Mars. Open it straight in the air wing's view with `/admiral?cac=simurgh`. She takes Aurora's place there, and nothing in it touches Aurora's wing, saves or money. [Combat air control](../CAC.md#running-the-deck) says how to run a deck.

| Squadron | Craft | Leaves by |
| --- | --- | --- |
| Alpha | 12 Super Eagles | The tubes |
| Bravo | 12 Corinari | The tubes |
| Charlie | 12 Takaran | The tubes |
| Delta | 8 Super Falcons, too wide for a tube | The mouth, two every five seconds |

A squadron is away in about eight seconds. One that is overhead is below 42 seconds after you recall it, two together take 64 seconds and the whole wing 104. She has eight deck crews on each side.

Her guns are weak and she has no missiles, so the fighters have to meet the raiders far out. Left alone, she was lost in two of six trial fights.

What is still missing:

- The rest of her 236 craft. 44 is what a phone can draw and steer beside the raiders.
- One platform for the whole lift. In the battle each fighter goes down on her own place on it.
- An enemy that wants her most. Raiders choose their targets as they do with Aurora.
- A voyage of her own. She fights in this exercise only.
