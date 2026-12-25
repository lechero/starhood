# The ships of The New Species

Ships from *The New Species* by **u/itsdirector**, a web serial that is also narrated on YouTube by SciFi Stories. The designs are Starhood's own. The peoples, names and events belong to the author.

These ships are guests. They appear in the encyclopedia, on the fitting screen and on the weapons range. They are not in `capitals`, so none of them ever flies on a live chart.

## Where things are

| What | Where |
| --- | --- |
| Lengths, roles, reasons | [`src/engine/new-species-fleet.ts`](../src/engine/new-species-fleet.ts) |
| Hulls | `src/engine/new-species/<name>.ts` |
| Mounts, drives, close views | `src/engine/new-species/<name>.data.ts` |
| Docks and hangars, and the looks that open them | `src/engine/new-species/docks.ts` and `looks.ts` |
| Colors and shapes of each fleet | [art direction](new-species/art-direction.md) and the `*-kit.ts` files |
| Every fact, with chapter and time | [`new-species/evidence.csv`](new-species/evidence.csv) |
| How sure we are of each size | [scale study](new-species/scale.md) |
| All ships to one scale | [line-up](new-species/line-up.svg) |
| Guns, reactors and other parts | [HARDPOINTS.md](HARDPOINTS.md) |
| Encyclopedia pages: species, factions, ships, guides | `src/data/new-species/` |
| The case study: [species](new-species/species.md), [machine minds](new-species/machine-minds.md), [factions and timeline](new-species/factions.md), [battles](new-species/battles.md) | `docs/new-species/` |
| A dossier for each fleet | [United Systems](new-species/fleet-united-systems.md), [Republic](new-species/fleet-republic.md), [Omni Union](new-species/fleet-omni-union.md), [others](new-species/fleet-others.md) |
| What book two adds. **It gives away both books** | [book-two.md](new-species/book-two.md) |

## How we know a size

The book states no length for any ship. It compares them: this one is twice that one, this one looks a little larger. Every row in the table says how its figure came about:

- **inferred:** it follows from a comparison. `at` gives the chapter and time, and `evidence` names the lines in the log.
- **ours:** the book is silent, and we chose.
- **stated:** the book gives it. No row has this yet.

A test holds every comparison. If the author gives a real number, change that one line and the tests show what has to move with it.

## Scripts

```sh
node --import tsx scripts/fleet-views.ts /tmp/views valor         # draw a hull and check it
node --import tsx scripts/new-species-scale.ts                    # the ranges in the scale study
node --import tsx scripts/fleet-lineup.ts new-species             # redraw the line-up
node --import tsx scripts/evidence.ts liberty-18                  # what rests on this fact
```

## Add a ship

1. Add her row to the table with a length, a reason and the evidence. Run the tests.
2. Read the art direction for her fleet. Use its kit.
3. Write `<name>.ts` with `geometry()` and `<name>.data.ts` with her mounts. Leave guns out of the mesh: they are parts and stand on her mounts.
4. Run the views script until the survey finds no problems, and look at the pictures.
5. Add her to `src/engine/new-species/hulls.ts`. Now she has a page, a place in her faction's fleet, a turn on the weapons range and a seat on the fitting screen.
6. Write her text in `src/data/new-species/ships/<fleet>.ts`: what she does in the story, how our hull is built, her crew and the ships she belongs with. Length, beam, height, crew and weapons come from the tables. Do not type them again.

## Docks and hangars

Thirteen ships and stations can take a guest. Their pages have the **Docking** view. All sizes are measured in our models, for the book gives none.

| Host | Bays | Usual guest | Good to know |
| --- | --- | --- | --- |
| Valor, Armstrong | A shuttle bay on each side | Drop shuttle | One bay is too short for her. She needs the look **Bulkhead folded**, where one hall runs through the ship |
| Liberty | A landing deck on each side | Drop shuttle | |
| Thanatos | 10 docks, 12 places for fighters | Valor | Shut or full as built. The look **Docks open** has room |
| Leviathan | 30 docks, 50 places for fighters | Liberty | The look **Docks open** again |
| Lacedaemon, Nidhogg | One dock in the port side | Valor | A ship lies in it as built. The second look has it empty |
| Ninel | A scout dock in each wing | Scout | The dock is a shallow frame. The scout lies along the wing, on a clamp over the rim |
| Tripoli | 4 shuttle docks with two places each | Drop shuttle | |
| Insurrection cruiser | A hangar on each side with two places | Envoy shuttle | |
| HSS Aurora | 5 docks | Valor | Two more are shut, and one holds the old destroyer. Liberty is too long |
| Omni Union carrier | 24 cells | Omni frigate | Each frigate shuts her own cell. The look **Cells empty** sends them out |
| Urona 3 | 2 repair bays | Lowelana | The broken cradle astern and the full shelf of shuttles take nobody |

No other model has an open door or a dock. [ENCYCLOPEDIA.md](ENCYCLOPEDIA.md#give-a-ship-a-docking-bay) says how to add a bay.

## Add a species or a faction

1. Add its id to `SpeciesId` or `Faction` in `src/data/new-species/text.ts`. The type checker then lists what is missing.
2. Write one file in `species/` or `org/`, and add it to the index beside it.
3. Give every fact a `tier`: `stated` with chapter and time, `worked` when it follows from other facts, `ours` when we chose it. The page shows it as a mark beside the fact.
4. A species that the book describes gets a figure in `src/components/encyclopedia/figures.ts`, drawn from the words alone. One that it does not describe gets none, and the page says so.
5. Link one way only. `related` finds the way back.

## Spoilers

- `book: 1` covers a section or a fact until the reader says that book one is finished. A ship whose row in the size table has a `spoiler` is covered as a whole page, with her name.
- Titles, labels, search words, one-line descriptions and the order of a list are never covered. Keep the ending out of them.
- The mark of a covered page in every list is the same: "A late discovery".
- Nothing from book two is on a page yet. When it is, it takes `book: 2`.

## Rules

- Our own designs only. Do not trace the pictures in the video or anybody's fan art.
- Facts in our own words. No quotes and no transcript in this repository.
- HSS Aurora is a ship in that story. Our UES Aurora is a different ship.
- Captions spell names by ear. Only Uleena, Urakari and Lowelana are confirmed. The others are working names until somebody has checked the written text.
