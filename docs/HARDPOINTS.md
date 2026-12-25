# Hardpoints, parts and fitting

A **hardpoint** is a place on a hull where a part can go. A **part** is a gun, a reactor, a bay or anything else that goes there. Any part fits any ship, if the mount is the right type and large enough and the ship can power, cool and carry it.

| What | Where |
| --- | --- |
| The standard and the one fit rule | `src/lib/fitting/hardpoints.ts` |
| The catalog of parts | `src/lib/fitting/components.ts`, one file per family in `components/` |
| Weapon reach and shot speed | `partReach` and `partSpeed` in `src/lib/flight/ranges.ts`, nowhere else |

Nothing in `src/lib/fitting` knows three.js, Solid or the page.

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

## The rule

`fits(frame, loadout, id, part, lookup)` returns `''` when the part fits, or one sentence that says why not. It stops at the first problem: built in, wrong mount type, too big, hull too short, power, heat, mass.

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

`frameOf(name, length, rows, lookup)` writes the mounts out, builds the standard loadout, and sizes power, cooling and mass so that the standard loadout uses four fifths of them. The length comes from the ship tables. Never type it a second time.

## Add a part

1. Find its family file in `src/lib/fitting/components/` and add a row.
2. `length` in meters sets the size and the model. `tonnes(length)` gives the mass.
3. A weapon names a row of `partReach`. If no row fits, add one to `ranges.ts`. A test fails when a reach is written anywhere else.
4. Say how we know: `stated('ch 34, 7:28:26')` when the source says it, `workedOut(...)` when it follows from the source, `ours` when we made it up.
5. `rating` is its weight in a raid, on the scale of `strengthOf` in `src/lib/world/raids.ts`, where a frigate is 2.
6. `bound: true` keeps a part out of every shop. The spinal MAC and the trap rack are laid down with their ships.

Never in the catalog: the Nidhogg's lance, the A1 warhead and the guns of a Prime platform.

## Where the ideas come from

The MACs, chain guns, disruptors and several other parts follow *The New Species* by [u/itsdirector](https://www.reddit.com/user/itsdirector/). Every length, mass and number of points is our own. The book gives none.
