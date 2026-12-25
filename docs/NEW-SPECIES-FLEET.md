# The ships of The New Species

Ships from *The New Species* by **u/itsdirector**, a web serial that is also narrated on YouTube by SciFi Stories. The designs are Starhood's own. The peoples, names and events belong to the author.

These ships are guests. They appear in the encyclopedia, on the fitting screen and on the weapons range. They are not in `capitals`, so none of them ever flies on a live chart.

## Where things are

| What | Where |
| --- | --- |
| Lengths, roles, reasons | [`src/engine/new-species-fleet.ts`](../src/engine/new-species-fleet.ts) |
| Hulls | `src/engine/new-species/<name>.ts` |
| Mounts, drives, close views | `src/engine/new-species/<name>.data.ts` |
| Colors and shapes of each fleet | [art direction](new-species/art-direction.md) and the `*-kit.ts` files |
| Every fact, with chapter and time | [`new-species/evidence.csv`](new-species/evidence.csv) |
| How sure we are of each size | [scale study](new-species/scale.md) |
| All ships to one scale | [line-up](new-species/line-up.svg) |
| Guns, reactors and other parts | [HARDPOINTS.md](HARDPOINTS.md) |

## How we know a size

The book states no length for any ship. It compares them: this one is twice that one, this one looks a little larger. Every row in the table says how its figure came about:

- **inferred:** it follows from a comparison. `at` gives the chapter and time, and `evidence` names the lines in the log.
- **ours:** the book is silent, and we chose.
- **stated:** the book gives it. No row has this yet.

A test holds every comparison. If the author gives a real number, change that one line and the tests show what has to move with it.

## Scripts

```sh
node --import tsx scripts/new-species-views.ts /tmp/views valor   # draw a hull and check it
node --import tsx scripts/new-species-scale.ts                    # the ranges in the scale study
node --import tsx scripts/new-species-lineup.ts                   # redraw the line-up
node --import tsx scripts/evidence.ts liberty-18                  # what rests on this fact
```

## Add a ship

1. Add her row to the table with a length, a reason and the evidence. Run the tests.
2. Read the art direction for her fleet. Use its kit.
3. Write `<name>.ts` with `geometry()` and `<name>.data.ts` with her mounts. Leave guns out of the mesh: they are parts and stand on her mounts.
4. Run the views script until the survey finds no problems, and look at the pictures.
5. Add her to `src/engine/new-species/hulls.ts`.

## Rules

- Our own designs only. Do not trace the pictures in the video or anybody's fan art.
- Facts in our own words. No quotes and no transcript in this repository.
- HSS Aurora is a ship in that story. Our UES Aurora is a different ship.
- Captions spell names by ear. Only Uleena, Urakari and Lowelana are confirmed. The others are working names until somebody has checked the written text.
