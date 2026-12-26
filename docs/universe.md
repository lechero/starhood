# The Universe view

Keep zooming out of [the Galaxy](galaxy.md) and it shrinks to one spiral among many: Andromeda and the Local
Group, then the Virgo Cluster, the web of walls and voids, the quasars, and last the oldest light there is. It
is the same continuous view from the planets outward, across fourteen powers of ten.

- **Getting there.** Scroll, pinch, drag the ruler or pick one of its stops. **Zoom to the edge** makes the
  whole trip in one go, and **Fall back home** makes it in reverse. Touching the wheel takes over.
- **Light scale.** The line at the bottom says when the light from the edge of the view set out, and what Earth
  was like then. The clock button under the ruler switches every distance to light time, and the rings with it.
- **Places.** The list on the left holds the named galaxies, clusters, walls, voids and record holders. Pick
  one and the view travels there; pick one on the map and its card opens.
- **Known** shows only what was catalogued. **Known + model** adds the drift lines and the look of galaxies up
  close.

## What is measured and what is not

| On the map                 | What it is                                                              | How well it is known |
| -------------------------- | ----------------------------------------------------------------------- | -------------------- |
| Dots near us               | 868 galaxies whose distances were measured one by one                   | Measured, to 5 to 25% |
| Dots farther out           | 43,346 galaxies, placed by redshift                                     | Direction exact, distance good to a few Mpc |
| Quasars                    | 44,040 of the 860,037 with a spectrum: 1 in 20, and all past redshift 5 | Measured redshifts |
| The outer sphere           | The microwave background as WMAP saw it, on the sphere its light left   | Measured |
| Glow round crowded places  | The dots themselves, blurred and added up                               | Follows the dots |
| Colour of a galaxy         | Gold for smooth old ones, blue for spirals, from its catalogued type    | Type measured, colour by type |
| Spirals up close           | 20 galaxies with their measured size, tilt and direction                | Arms illustrative |
| Drift lines                | Where the pull of the mapped galaxies would carry matter                | A model |

## Distance and light time (`src/lib/astro/cosmology.ts`)

Space stretches while light crosses it, so "how far" has more than one answer. The map places everything at its
comoving distance: how far off it is today. The model is flat ΛCDM with the Planck 2018 values, H₀ = 67.66
km/s/Mpc and Ωm = 0.3111 (Planck Collaboration VI 2020). It gives:

| Light left           | Redshift | The place is now     |
| -------------------- | -------: | -------------------- |
| 1 million years ago  | 0.00007  | 1 million ly away    |
| 1 billion years ago  | 0.073    | 1.04 billion ly away |
| 5 billion years ago  | 0.47     | 6.1 billion ly away  |
| 10 billion years ago | 1.7      | 15.9 billion ly away |
| 13.8 billion years ago | 1,090  | 45.3 billion ly away |

In light-time mode the far rings stand at even steps of time, so they crowd and spread as the table does. The
dates behind "On Earth then" are in `src/data/light-past.ts` with their sources.

## Sources (`scripts/universe-data.ts`)

The script packs four files from NASA into `public/universe`, 1.1 MB in all. They load when a view first gets
that far, nearest first.

| File                                 | Catalogue |
| ------------------------------------ | --------- |
| `heasarc_neargalcat.tdat.gz`         | Updated Nearby Galaxy Catalog, Karachentsev et al. 2013, AJ 145, 101 |
| `heasarc_twomassrsc.tdat.gz`         | 2MASS Redshift Survey, Huchra et al. 2012, ApJS 199, 26 |
| `heasarc_milliquas.tdat.gz`          | Million Quasars Catalog, Flesch 2023, OJAp 6, 49 |
| `wmap_ilc_9yr_v5.fits`               | WMAP nine-year Internal Linear Combination map, Bennett et al. 2013, ApJS 208, 20 |

The first three are in [HEASARC's table files](https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/), the
last at [LAMBDA](https://lambda.gsfc.nasa.gov/data/map/dr5/dfp/ilc/). To rebuild:

```bash
node --import tsx scripts/universe-data.ts /path/to/sources
```

What is done to them:

- **Velocities** are taken relative to the Local Group (Karachentsev & Makarov 1996) before they become
  distances.
- **Fingers of God.** Galaxies race about inside a cluster, and on a map made from redshift that stretches the
  cluster into a finger pointing at us. Members of a group are found by friends of friends (after Crook et al.
  2007), and each group of four or more, 17,655 galaxies in all, is drawn as deep as it is wide. So the
  order of galaxies along the line of sight inside a cluster is not known, and the map does not know it either.
- **Virgo** is put at its measured 16.5 Mpc (Blakeslee et al. 2009). Its redshift would put it 2 Mpc short.
- **Doubles.** 144 galaxies in both lists keep the measured distance.

## The drift

Galaxies fall toward the crowded places. In linear theory the drift at any spot points along the summed pull of
everything around it, so the map itself says which way things go. Each line follows that pull downstream from
a spot within 110 Mpc of us. Each galaxy stands for its own light and for the fainter ones the survey misses
at its distance, and the strip hidden by our own dust is filled by mirroring what lies on either side.

One check is possible: our own motion is known from the microwave background. The model has the Local Group
pulled toward l = 254°, b = 43° at 676 km/s. The measured motion is toward l = 276°, b = 30° at 627 km/s. So it
is 22° off, with the speed 8% high. That is good enough to show the pattern and not to settle
where any one line ends. In particular the lines do **not** reproduce the outline of Laniakea (Tully et al.
2014), which was drawn from measured motions; ours ends at the Virgo Cluster.

## How it is drawn (`src/engine/universe.ts`)

- The view's north turns from the Galaxy's pole to the supergalactic pole between 1.5 and 40 million light
  years, which lays the sheet of nearby galaxies flat.
- A survey sees faint galaxies only close by, which would draw a bright knot around us that is not there. Wide
  views therefore dim galaxies that could not be seen halfway to the edge.
- Every dot is held down as more of them share a pixel, and more so on a small screen.
- The 20 portraits are discs in space with their measured inclination and position angle
  (`src/data/galaxy-portraits.ts`), so they hold their shape from every side.

## Known gaps

- The map shows where surveys looked. The 2MASS survey thins out past 600 million light years. The quasars form two
  wedges mostly because the Sloan survey covered those parts of the sky; the universe has no such shape.
- Dust in the Milky Way hides a strip all the way round the sky, marked on the map. The Great Attractor lies
  partly behind it.
- Between about 1.5 billion light years and the bulk of the quasars there is little to see. Deeper galaxy surveys exist
  (Sloan, DESI) and are not in here.
- A redshift distance ignores each galaxy's own motion, which can put a nearby one off by several Mpc.
- Which edge of a galaxy's disc is nearer to us is known for Andromeda and guessed for the other portraits.
- Everything is placed where it is today and shown as it looked when its light left. Nothing moves with the
  clock: at this scale a million years is not enough to see.
- Records do not last. The most distant galaxies were right in 2025.
