# Hardpoints, parts and fitting

A **hardpoint** is a place on a hull where a part can go. A **part** is a gun, a reactor, a bay or anything else that goes there. Any part fits any ship, if the mount is the right type and large enough and the ship can power, cool and carry it.

| What | Where |
| --- | --- |
| The standard and the one fit rule | `src/lib/fitting/hardpoints.ts` |
| The catalog of parts | `src/lib/fitting/components.ts`, one file per family in `components/` |
| Weapon reach and shot speed | `partReach` and `partSpeed` in `src/lib/flight/ranges.ts`, nowhere else |
| Material, hours, prices, and where work is done | `src/lib/fitting/recipes.ts` |
| Parts in store, fits and saves | `src/lib/fitting/locker.ts` |
| What a loadout is worth in a fight | `battleOf` in `src/lib/fitting/battle.ts` |
| Models of the parts, and parts on a hull | `src/engine/fitting/parts.ts`, `mount.ts`, `salvo.ts` |
| The screen | `src/components/fitting/FittingBench.tsx` and `src/engine/fitting/bench-view.ts` |
| The mounts of every ship | `fleet-frames.ts` in `src/engine/fitting`, `class-frames.ts` in `src/lib/fitting`, and the `*.data.ts` files of The New Species |

Nothing in `src/lib/fitting` knows three.js, Solid or the page. `src/engine/fitting/whole-path.test.ts` plays the whole way of one gun: made, fitted to two ships, fired, fought with, saved, taken off and scrapped.

## Sizes and mounts

| Size | Part length | Example |
| --- | --- | --- |
| XS | under 5 m | A missile pylon on a fighter |
| S | 5 to 15 m | Chain gun |
| M | 15 to 50 m | Mini-MAC, a frigate's reactor |
| L | 50 to 150 m | MAC cannon |
| XL | 150 m and more | A battleship's guns, a dock for a frigate |

| Mount | Takes |
| --- | --- |
| `turret` | Guns that turn. `arc` is the half angle they cover |
| `fixed` | Guns that point where the ship points |
| `bay` | Things behind a door: missile cells, hangars, docks, freight |
| `internal` | Machinery inside the hull: reactors, drives, shields |
| `external` | Fittings on the outside: radiators, plating, sensors, pylons |

A smaller part always fits a larger mount of the same type. A few very large parts also name the shortest hull that takes them (`minHull`).

The weapons bay of a small craft is a `bay` with doors: its mount is marked `indoors`. It takes only the eight modules made for it, which are marked the same way, and no open bay takes those. See [weapons bays](craft/weapons-bays.md).

## The rule

`fits(frame, loadout, id, part, lookup)` returns `''` when the part fits, or one sentence that says why not. It stops at the first problem: built in, wrong mount type, doors or none, too big, hull too short, power, heat, mass.

- **Power, heat and cooling are points.** They are made for play. No source gives megawatts, so nothing here pretends to.
- Parts that run all the time must stay inside the cooling. Guns are marked `burst`: with every gun firing, a ship may go to 1.5 times her cooling.
- `removable` refuses to take out a reactor that others need, and names them.
- Software has no mount. It goes in `loadout.upgrades` and needs a part of one family aboard.

## Give a ship her mounts

Write one row for each mount, or for each row of equal mounts:

```ts
{ id: 'flank', name: 'Flank gun', size: 'S', mount: 'turret',
  at: [40, 18, 6], up: [0, 1, 0], count: 9, step: [-12, 0, 0], mirror: true, part: 'chain-gun' }
```

- Positions are hull units: 400 to the length of the ship, bow at +200, +Y to port, +Z up. So an 8 m gun on a 160 m frigate is 20 units long, and on a 5,000 m battleship 0.64.
- `mirror` lays the same row on the starboard side. `count` and `step` make a row. Together they give ids such as `flank-port-3`. **Ids are in saves. Never rename or renumber them.**
- `part` is what sits there as built. Leave it out for a free mount.
- `builtIn` means part of the hull: shown and never removed.
- A small craft writes no rows. Her mounts come from `guns` and `bays` in her plan, through `craftRows` in `fleet-frames.ts`.

`frameOf(name, length, rows, lookup)` writes the mounts out, builds the standard loadout, and sizes power, cooling and mass so that the standard loadout uses four fifths of them. The length comes from the ship tables. Never type it a second time.

## Add a part

1. Find its family file in `src/lib/fitting/components/` and add a row. A part from The Black Ship goes in the folder `black-ship/` there, because that universe [waits for its author](ENCYCLOPEDIA.md#a-universe-can-wait).
2. `length` in meters sets the size and the model. `tonnes(length)` gives the mass.
3. `effect` says what the part does. The kinds are in `components/types.ts`. A new kind does nothing until `battleOf` in `battle.ts` counts it and `figuresOf` in `bench.ts` puts it on the fitting screen. No test tells you that either is missing.
4. A weapon names a row of `partReach`. If no row fits, add one to `ranges.ts`. A test fails when a reach is written anywhere else.
5. Say how we know: `stated('ch 34, 7:28:26')` when the source says it, `workedOut(...)` when it follows from the source, `ours` when we made it up.
6. `rating` is its weight in a raid, on the scale of `strengthOf` in `src/lib/world/raids.ts`, where a frigate is 2. A small part that does not fight has 0 to 0.3.
7. `bound: true` keeps a part out of every shop. The spinal MAC and the trap rack are laid down with their ships.
8. Give it a model: a function in `src/engine/fitting/parts/`, in the file of its family, and a line in `draws` in `parts.ts` that calls it. For a part from The Black Ship, both are in `parts/black-ship/`.
   - Build it in meters with the helpers in `shapes.ts`. +X is the way it looks, and +Z is out of the hull.
   - Seen close it has 300 to 3,000 triangles, or up to 6,000 at XL. Seen from afar it has 200 at most.
   - Return where its shots leave only when the effect is a gun, a launcher or a defense. Other parts return nothing.
   - `node --import tsx scripts/part-views.ts <output directory> <id>` draws it.
9. The range picks what a part fires by its family, in `salvo.ts`. A part that throws something new needs a row there too, or in `parts/black-ship/index.ts`. A module for a weapons bay has its own shots, in `src/engine/craft/bays/actions.ts`.
10. Run `pnpm exec vitest run src/lib/fitting src/engine/fitting`. The recipe, the price, the page in the encyclopedia and the place on the fitting screen follow from the row.

An agent that had never seen the code tried this page on 2026-12-25 with a grapple launcher, a part with a new effect. The page fell short on steps 3, 8 and 9, which are better now.

## Recipes and prices

A part has no recipe of its own. `price` in `recipes.ts` works it out from the family and the size, so a new part costs what its neighbors cost. When one part should take more or less than its family, give it a factor in `effort`. The four refits that the career sold before there were parts keep their old prices in `listed`.

- A part gives back 40% of its material as scrap, and a yard buys it for half its price. No part can be sold for more than its material costs. A test tries them all.
- Small parts can go on anywhere. Medium and large ones, and everything inside the hull, need a shipyard. XL parts need a navy yard.
- `held` lists parts that work and that no shop has. The disruptors are there until it is decided whether ships may be held back from a jump in live play.

Never in the catalog: the Nidhogg's lance, the A1 warhead and the guns of a Prime platform.

## Rooms and sensors at work

What a part does outside a gun duel is in three small places. `aboard.ts` has the rooms of a ship on her way, `clash.ts` has links and searches, and `heat.ts` has how far she shows. The career asks `aboard.ts` for the parts on Aurora, and nothing changes for a ship without them.

| Part | What it does |
| --- | --- |
| Small fabricator | Work goes a quarter faster, like one tier of tooling. |
| Full fabricator | Counts as tooling of tier 2: parts of size M without a dock. L and XL parts still need their yards. |
| Mining drone bay | A run brings home half as much ore again. |
| Probe rack | Racks for four more recon drones. In a duel a probe finds a hidden ship without a sound. |
| Active scanner | Finds everything cold and still within its reach. For a minute she shows from twice as far, and no skin hides her. In the career her sets see half as far again. |
| Tactical link | Two linked ships aim a tenth better, unless a scrambler is in reach. |
| Burner | Once in a duel, when the first missiles arrive: three times the thrust for twenty seconds. |
| Quiet drive | Her burn is seen from half as far. |
| Drazzan shell | Three percent of the hull grows back in a day. |

- Aurora has a mount for all of these but the drone bay. The full fabricator costs her the drive or the shield room, because those are the only rooms of size L inside her.
- Pod racks, the brig, the sick bay and the garden have a model, a price and a weight in a raid, and no rule. The game has no boarding, no prisoners, no hurt crew and no food. Their texts say so.
- A duel knows a linked friend only when it is told of one. The battles in `docs/black-ship/battles.md` are one ship against one, so links do not count there.
- As built, Noir Navio carries 98 parts. By the rules of this page they are worth 733,450 credits, or 56 tonnes of material and 2,812 hours in a fabricator. Six kinds of them no yard sells.

### Drills on the range

The fitting screen has a list beside the ship, *On the range*. What it offers follows from her parts: `drills.ts` in `src/lib/fitting` says which, and `black-ship-drills.ts` in `src/engine/fitting` plans the shots from the same rules a duel uses. The words above the picture say the true distances and counts. The picture is squeezed so that the eye can hold it.

| Drill | Needs | What it shows |
| --- | --- | --- |
| Pulse beam, at two cruisers | A gun that charges | The near one saw it charge and rises. The far one had no warning. |
| Hawks, one target each | A Hawk launcher | `shareOut` spreads the volley over twelve fighters. |
| Hawks, on a set course | A Hawk launcher | A ship seen and not locked: the Hawks fly a drawn line and `courseMeets` says how many meet her. |
| Hawks that sleep and wake | A Hawk launcher | They wait cold until a ship is within `partReach.mine`. Each battery fires only once: `screen(…, beside)`. |

### Two more ways to fight a duel

- **On a set course.** `sentAt` in `heat.ts` says whether a ship can lock on, only see, or do neither. A salvo without a lock flies on a set course. Decoys do not pull it away, and it does not follow.
- **Strike and leave.** `strikes: true` on a fighter with a skin: she fires until her heat gives her away, goes out of reach, cools down and comes back. It turns some lost fights of the Beak and the Corvus round, and against most others it is no better than staying. No battle of the book uses it.
- **The look of a stealth skin.** `veilOf` in `bench-view.ts` says how much of a hull it covers. She turns near black, and a violet line walks her from bow to stern. Hidden, only her rim shimmers. A ship that was born black keeps her own paint, and with reduced motion the line does not come.

### Drawings that no yard sells

`src/lib/flight/ship-finds.ts` has three places where one can turn up. **They are a proposal: the figures and the places are for Miguel to agree on.**

| Place | How often |
| --- | --- |
| The hold of a raider | With every second bounty |
| The pay for an order of material | With every sixth order |
| A present from a world she flies for | After every twenty jobs for that world |

- They go by counts that the save has kept all along, so a reload finds the same drawing and old saves need no change.
- A captain who knows all of them finds no more. While The Black Ship is closed to visitors nothing is found at all.
- Shell of the Drazzan still has no place in the game where it can be found.

## Balance

Fits of equal cost on the same hull, fought against each other with `src/lib/fitting/duel.ts`. Run on 2026-12-25 with `node --import tsx scripts/balance.ts`. It draws 384 fits for each hull, lets the weaker half drop out until 24 are left, and has each pair of those fight 200 times. The best eight are shown.

**Frigate, 16,000 credits of parts**

| Wins | Price | Parts added |
| ---: | ---: | --- |
| 78% | 15,400 | Point-defense laser, Missile pylon, Rail turret, Light rail turret, Shield generator |
| 73% | 15,900 | Point-defense laser, Fighter plasma gun, Missile box, Rail turret, Shield generator |
| 68% | 16,150 | Mini-MAC, Point-defense laser, Fighter pulse gun, Missile box, Shield generator |
| 61% | 15,600 | Missile box, Rail turret, Light rail turret, Shield generator |
| 60% | 16,100 | Twin chain gun, Point-defense laser, Point-defense laser, Missile box, Shield generator |
| 58% | 16,500 | Chain gun, Missile box, Rail turret, Fighter rail gun, Shield generator |
| 55% | 15,450 | Twin chain gun, Point-defense laser, Fighter pulse gun, Missile box, Shield generator |
| 55% | 16,150 | Mini-MAC, Point-defense laser, Fighter plasma gun, Missile box, Shield generator |

**Courier, 14,000 credits of parts**

| Wins | Price | Parts added |
| ---: | ---: | --- |
| 68% | 13,600 | Laser grid, Missile box, Missile box, Shield generator, Thruster set, light |
| 60% | 13,850 | Armor belt, Missile box, Missile box, Seeker head, Shield generator |
| 54% | 14,600 | Chain gun, Decoy packs, Shield emitter, Missile box, Shield generator, Tactical link |
| 53% | 13,700 | 50 mm autocannon, Shield emitter, Laser grid, Missile box, Radiator, Shield generator |
| 53% | 14,650 | Ship’s mind, Decoy packs, Flare box, Point-defense laser, Missile box, Shield generator |
| 52% | 13,700 | Decoy packs, Missile box, Military sensor suite, Shield generator |
| 52% | 13,600 | 50 mm autocannon, Flare box, Missile box, Radiator, Shield generator, Light shield |
| 52% | 14,400 | Chain gun, Shield emitter, Mine rail, Laser grid, Radiator, Seeker head, Shield generator |

| Target | Frigate | Courier |
| --- | --- | --- |
| No fit wins more than 60% | Missed: 78% | Missed: 68% |
| No part in more than 70% of the 24 best fits | Missed: shield generator, 96% | Missed: shield generator, 96% |
| Fights that ran out of time | 33% | 100% |

- The shield generator is the one right answer today. Its figures belong to ships that carry it as built, so they were not changed. A price of 9,000 credits did not help: it was then in every one of the best fits.
- A weaker generator was tried too, in six steps from 60 points of field down to 20 and from 0.3 points a second down to 0.03. The best Frigate then won 64 to 78% and the best Courier 86 to 98%, so its figures stayed. A Frigate has one free M room inside, and no other part for that room helps as much in a fight. A second good part for it is the next thing to try.
- A Courier cannot break another Courier's field in half an hour. The hull that is left decides every one of those fights, so read her table with care.
- No figure in the catalog was changed for this table.
- `node --import tsx scripts/balance.ts bays` does the same for the modules of the small craft. Its table is in [weapons bays](craft/weapons-bays.md#balance).
- The duel does not count sensors, baffles or tactical links, so those parts look worse here than they may be.

## Tactical reach

The Admiral takes the longest reaching gun on the installed frame. A missile rack in the battle manifest carries its light rounds. Heavy rounds need fitted tubes even when the manifest lists torpedoes. Friendly ships use the voyage locker. Opposing hulls use their standard fits.

Gun reach is muzzle speed times the useful flight time, which scales with the fourth root of damage. Guided rounds burn to speed and coast within the seeker window. Tune both with `REACH_TUNING` in [ranges.ts](../src/lib/flight/ranges.ts). Distances are in km.

| Weapon | Effective reach |
| --- | --- |
| Missile, torpedo, strike drone | 78,000 / 51,000 / 41,000 |
| Rail XS through XL | 4,000 / 5,500 / 7,500 / 9,700 / 13,000 |
| MAC mini through spinal | 6,400 / 11,000 / 17,000 / 25,000 / 28,000 |
| Plasma XS, M, L | 2,800 / 5,300 / 6,900 |
| Pulse XS, S | 1,900 / 2,700 |
| Chain, twin chain, autocannon | 610 / 720 / 140 |
| Weapons bays: dart, cold torpedo, plasma lance | 2,000 / 4,000 / 10,000 |

## Older tables that stay

- `BATTERIES` and `MODULES` in `src/lib/flight/shipyard.ts` belong to the ship designer of the simulated battles. The catalog reads its figures for the MAC, torpedoes and drones from there, so no number is written twice. They go when the battles in orbit range replace that simulation.
- `src/engine/fleet-arsenal.ts` keeps the muzzles of the canon and Jung ships by hand, because their guns are part of the hull's mesh.
- The career's four refits are gone. `mendParts` in `src/lib/world/refits.ts` turns them into parts when an old save is read.

## Where the ideas come from

The MACs, chain guns, disruptors and several other parts follow *The New Species* by [u/itsdirector](https://www.reddit.com/user/itsdirector/). Every length, mass and number of points is our own. The book gives none.
