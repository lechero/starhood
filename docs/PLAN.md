# Starhood — build plan

A 3D map of what we know about the universe, starting at Sol and working outward.
The brief is in `INITIAL.md`; this file is how we get there and what is done so far.

## Stack

| Concern    | Choice                                                                        | Why                                                                                                        |
| ---------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| UI runtime | Solid 2.0 (`solid-js`, `@solidjs/web`)                                        | Latest stable. Async-first reactivity fits "load data when it is needed".                                  |
| App shell  | `@solidjs/vite-plugin` 3 + `@solidjs/router` 2 + `filesystem-routing`, Vite 8 | The official Solid 2 full-stack setup: streaming SSR, server functions, API routes, file routes.           |
| Styling    | Tailwind 4 with Geist fonts and Vercel-style tokens (`src/App.css`)           | "Vercel UI" has no Solid port, so the look is reproduced with tokens and a handful of small components.    |
| 3D         | three.js, used directly                                                       | No stable Solid 2 binding exists, and the render loop must stay outside the reactive graph anyway.         |
| Database   | SQLite through libSQL + Drizzle                                               | A local file in dev and in production (a volume on the cluster); the same code runs against Turso if ever needed. |
| Tests      | Vitest                                                                        | Orbit maths and scaling are pure functions and are covered by unit tests.                                  |

SolidStart is deliberately not used: its current release still targets Solid 1.9.

## Architecture

```
src/
  lib/astro/      pure maths, no DOM: time, Kepler solver, reference frames, scale model, star positions
  data/sol.ts     curated Sol system (JPL elements), bundled so the home view needs no request
  engine/         three.js scene; loaded with a dynamic import, never on the server
  engine/starfield.ts  the neighbouring stars: one point set that is both the sky and the map
  engine/galaxy.ts     the Milky Way beyond them: arms, landmarks, the disc as a volume and its star points
  data/galaxy-*.ts     the arm fits and the landmarks, each with its source
  engine/universe.ts   the other galaxies, quasars and the microwave background, out to the edge
  data/universe-places.ts, data/light-past.ts   named places out there, and what Earth was like when their light left
  components/     viewer UI (HUD, time bar, scale controls, body and neighbour lists, info panel) + ui/ primitives
  routes/         /  (Sol)   /systems  (catalog)   /systems/[id]  (any system in 3D)   /api/*
  server/db/      Drizzle schema, client (migrates and seeds Sol on first open), upsert store
  server/ingest/  source adapters + sync runner
  server/catalog.ts  catalog reads; the only path from pages and API routes to the database
  lib/catalog.ts  'use server' queries the UI calls
scripts/ingest.ts CLI wrapper around the sync runner
drizzle/          generated SQL migrations
```

Three rules hold the pieces together:

1. **One system shape.** Sol, and every system from the database, is a `StarSystem` (`src/lib/astro/types.ts`).
   The viewer renders that shape and nothing else, so a new data source needs an adapter, not viewer work.
2. **The render loop is not reactive.** Solid owns controls and panels; the engine owns the frame loop and
   reports back a small throttled snapshot (date, focus, scale bar). Signals drive the engine through setters.
3. **Heavy things load late.** three.js is a separate chunk loaded when a viewer mounts; the catalog page never
   downloads it. System data is fetched per system; the catalog is paged on the server.

## Scale model (`src/lib/astro/scale.ts`)

Distances and sizes span eleven orders of magnitude (Phobos is 11 km across, the Oort cloud ends near 100,000 AU),
so scale is an explicit, switchable model rather than a fixed fudge factor.

- **Distance: linear or logarithmic.** Log mode maps `d → d0 · ln(1 + d/d0)`: true scale close to the star,
  compressing outward, so planets, Kuiper belt and Oort cloud fit in one view. `d0` is derived from the innermost orbit.
- **Size: true or enlarged.** True uses real radii (bodies are found through screen-space markers and labels).
  Enlarged uses a log radius scale, auto-fitted per system so neighbouring bodies and moon systems never overlap.
- Switching modes animates, and both are honest on screen: decade rings (1, 10, 100 … AU) and a scale bar show the mapping.
- Rendering uses a focus-relative, camera-normalised scene with a logarithmic depth buffer, which keeps precision
  from a moon's surface out to the Oort cloud.

## Light time and measuring (`src/lib/astro/light-time.ts`, `src/lib/astro/relation.ts`)

With "Light travel time" on, distances read as the time light takes, and the view carries the ruler for it.

- **Rings round the star.** Dotted rings mark one-way light time from the star: 1 and 10 light-seconds, minutes
  and hours, 1 and 10 light-days, a light-month, then light-years. They follow the distance mode, so on the
  logarithmic map they crowd outward as the decade rings do.
- **Rings round the body in focus.** The same steps are drawn round whichever body is picked, and the star's own
  rings dim while they are read. No single map serves every ring (`SystemLayout.surroundings`): a ring no wider
  than the body's moon system is a circle at the scale its moons are drawn at, so the Moon sits just outside the
  Earth's 1 light-second ring in every mode; a wider ring is traced through the system map, so it passes through
  whatever really lies that far away and, on the logarithmic map, is not a circle. A wide ring that would fall
  inside an enlarged moon system is left out rather than drawn where it would mislead.
- **Measuring from one body to another.** "Measure to another body" in a body's card, or Shift-click on another
  body, keeps the focus and aims at the second one: a dotted line, a marker on the target and the distance beside
  the line, in light time and in length. The card lists what `createMeasure` works out from the same orbits the
  view is drawn from: distance, one-way and return light time, how fast the gap is closing or opening, the next
  closest and farthest approach, how often the pair comes round (one revolution for a moon and its planet, the
  synodic period otherwise), the angle between the two orbit planes, the angle from the star in the sky, how far
  the target stands off the origin's orbit plane, and how much of its lit side shows. Orbit planes are only
  compared in Sol, where every orbit is given in one frame.

## Neighbourhood (`src/engine/starfield.ts`, `src/lib/astro/stars.ts`)

Zooming out of a system does not end at its edge: the same view carries on to the stars around it.

- **One frame for everything.** Every system is drawn in axes parallel to Sol's J2000 ecliptic frame. A star's
  place relative to Sol comes from its right ascension, declination and parallax distance; the neighbours of any
  other system are those positions minus its own. So Sol is where it should be on every system's map, marked
  and joined to the system by a line.
- **One set of points, two readings.** Inside a system the points are its real sky: each star in its true
  direction, sized by how bright it looks from there. As the view pulls back they become a map: sized by true
  luminosity, with light-year range rings, stalks dropping to the reference plane for the nearest stars, and
  names. A single factor, driven by how far the view reaches compared with the nearest neighbour, blends
  between the two, so there is no switch of scene and nothing pops.
- **Legibility.** Only the stretch of space in view is bright and named; what lies in front of or behind it is
  dimmed, and the number of names is capped by screen area. The wheel speeds up across the empty gap between a
  compact system and its first neighbour. The logarithmic map switches to linear spacing beyond the
  system edge so that nearby stars keep their relative distances.
- **Going there.** A star can be picked on the map, by its label or from the "Nearest systems" list. "Go to"
  glides the camera to it, hands the camera pose to that system's viewer, and that view fades in over the last
  frame of the old one and zooms in. The route changes underneath, so each system keeps its own URL.
- **Loading.** A system's field is the 2,500 nearest catalogued systems: about 165 kB of JSON, requested by the
  viewer while the 3D engine loads rather than with the page, cached for the session, and fetched for the
  destination before a trip sets off. A snapshot of the nearest 80 systems around Sol provides an
  immediate map before catalog sync. The live field replaces it as soon as data is available.

## Galaxy (`src/engine/galaxy.ts`, `src/lib/astro/galaxy.ts`)

The same zoom carries on past the catalogued stars to the Local Bubble, the Orion Arm and the whole Milky Way.
Sources, the model and what is only illustrative are in [the Galaxy view](galaxy.md).

- **Still one frame.** The Galaxy is placed in the ecliptic axes every system shares, through the IAU galactic
  axes, with the disc centred on Sagittarius A* and the Sun 20.8 pc above its midplane. As the view widens the
  camera's pole turns from ecliptic north to galactic north, so every projection the labels and picking rely on
  keeps working.
- **Measured and modelled, kept apart.** Arm centrelines are the maser-parallax fits of Reid et al. 2019 where
  those exist (solid) and joins between them elsewhere (dashed). Landmarks carry catalogue distances and their
  source. The glow of the disc and its quarter of a million points come from a density model and stand for no
  real stars.
- **Built off the main thread.** The disc model is sampled on a grid in a web worker the first time the view
  reaches the Galaxy; the grid is painted as a picture and used as the odds for scattering the points. Arms,
  rings and landmarks draw at once and the rest fades in.
- **Somewhere to go.** A landmark can be picked on the map or in the list; the view glides to it in step with
  the zoom, so both ends stay in sight, and glides back when the user heads home. Only a viewer that asks for
  it (`galaxy: true`) gets any of this.

## Universe (`src/engine/universe.ts`, `src/lib/astro/cosmology.ts`)

Past the satellite galaxies the zoom carries on to the edge of what can be seen: the Local Group, the clusters
round us, the cosmic web, the quasars and the microwave background. Sources, method and limits are in
[the Universe view](universe.md).

- **Real catalogues.** Every dot is a galaxy or quasar from a survey, packed by `scripts/universe-data.ts` into
  1.1 MB of files under `public/universe`, which load only when a view gets that far.
- **Distance and light time part ways.** The map uses how far off a place is today. Its light has been under way
  for less time than that, and both are shown. `lightYearsAgo` and `distanceOfLight` turn one into the other.
- **Still one frame.** The camera's pole turns once more, from the Galaxy's to that of the flat sheet of
  galaxies we live in.

## Fleet command

**Nightwatch** is a standalone Earth-orbit defense level at `/command`. Three task groups defend Beacon for 40 simulated minutes against two raiding waves. Groups can screen the relay, move to a chosen waypoint, sustain fire on independent targets and combine launchers for synchronized missile salvos. A shared sensor plot preserves fog of war. The mission uses its own clock and fleet, with simplified station keeping and the existing projectile simulation. The [command guide](../MVP-STARHOOD.md#play-nightwatch) describes the controls and objectives.

## Motion

The [Starhood MVP](../MVP-STARHOOD.md) documents the explorer, 2D navigation chart and powered rendezvous planner.
Select a ship on the 2D chart, queue its trip while paused and run multiple orders on the shared fleet clock. Each ship budgets propellant for a departure burn and a capture burn separated by a long coast under gravity. The chart traces the moving origin and destination. The planner matches the future position and velocity of an orbiting station, where ships can refuel. Select **Long coast** to compare travel time and arrival reserves.

Use **+ Add leg** to build an itinerary from each predicted docking state. **Route** shows all stops in a shared Sun-relative frame, including planned refills. The fleet clock processes arrivals and fuel changes across time jumps. Passive sensors detect drive burns farther away than quiet ships. An active pulse records nearby positions and reveals the sender to listeners over a wider area. The friendly fleet remains selectable regardless of detection.

Use **Fleet → Form fleet** for a persistent group of ships at one body. They rendezvous on the simulation clock and then follow one route in a wedge, line or column. Station keeping maintains individual offsets from the reference trajectory. Combat and sensor readings use each ship’s actual position. Nearby members can cover one another using their own point defense reserves. Splitting preserves the active trip and fuel.

Enemy patrols fly in formation, share point defense and change orbit in response to sensor contacts. All friendly receivers share a single contact list on the 2D chart. A red diamond follows a live detection. Once contact drops, an amber diamond keeps the last measured position and its age. Tapping the sensor report centers the chart on that observation. Patrols and their future paths stay outside the player’s fleet data.

**Shipyard** equips frigates, destroyers, cruisers and carriers with a standard missile magazine, a class-compatible special weapon and a support module. Hull design affects armor, silent running, defensive stores, weapon capacity and the 3D model. All four use the same navigation drive.

**Fight** centers a bearing scope on the command ship. A listening watch can advance time between engagements. Passive sensing, emission controls, weapon cooldowns and evasive orders remain independent per ship. Patrols can return fire with MAC rounds, torpedoes and strike wings. The [flight guide](../MVP-STARHOOD.md#fight-from-the-bearing-scope) covers weapon behavior and limits.

**Combat map** lets each ship target a current fleet contact and launch a missile. The fleet clock advances missile motion, patrol retaliation and damage in short steps even at high warp. Both sides use the same gravity model and finite missile propellant. The chart shows friendly trajectories and detected threats. Disabled ships lose their orders, and surviving ships can repair and rearm at a station.

The **Salvo** controls select multiple launchers without replacing individual flight orders. Fire simultaneous waves or stagger launches to narrow the estimated arrival window. Both player and patrol salvos use the fleet clock and resolve from each ship’s live position and velocity. Sensors, range and ammunition are checked again at release. The player can cancel outstanding shots in the combat log.

Point defense and evasion are independent orders on each ship. A limited battery intercepts threats at close range. A maneuver pack draws one missile toward a decoy and shifts the ship away from its planned path before rejoining it. The offset affects sensors, launches and collision checks while leaving the confirmed itinerary intact. Patrols use the same defense rules automatically.

Body positions are evaluated at a simulation clock (Julian date), so time can run at any rate,
backwards, or jump, with no accumulated integration error. [Sol's orbits](sol-orbits.md) use JPL
planetary elements, local fits to Horizons and published satellite solutions. Explorer shows solar
system inclinations relative to the J2000 ecliptic and, for moons with a known parent pole, also to
the parent's equator. Exoplanet phases and orbital planes remain illustrative.

## Data and loading

- **Schema:** `systems` (one row per star system, with the columns the catalog sorts and filters on),
  `bodies` (stars, planets, moons, small bodies; `parent_slug` gives the hierarchy, `data` holds the full
  `Body`), `sync_runs` (ingest log).
- **Sources:** each adapter (`src/server/ingest/source.ts`) declares its one host and a refresh interval, and
  is handed a fetcher that refuses any other host, plain HTTP, and redirects. Rows are validated before storage.
  - Built in: Sol, seeded from `src/data/sol.ts`.
  - NASA Exoplanet Archive (TAP, `pscomppars`, controversial planets excluded): 6,429 planets in 4,843
    systems as of 2026-12-18. Refreshes weekly.
  - Fifth Catalogue of Nearby Stars (CNS5, Golovin et al. 2023; built on ESA Gaia EDR3 and Hipparcos, served
    over TAP by the GAVO data centre): every known star and brown dwarf within 25 parsecs, 5,908 objects
    grouped into 5,270 systems. It supplies the neighbours the exoplanet archive leaves out, which is most of
    them. Refreshes monthly.
  - JPL Horizons supplies the bundled small-body elements and satellite fits at development time.
- **One star, one row.** The two catalogues overlap. A star-only entry that lies within 5 arcminutes of a planet
  host and within 12 % of its distance is the same star: the host is kept, and a well-known name from the other
  entry is stored as its `alias` (shown first, and searchable). Wide companions such as Proxima are kept as
  their own points. A source's rows that it no longer lists are removed, unless that would drop more than a
  tenth of them at once.
- **Freshness:** a sync records its run; the server serves what it has and refreshes a stale source in the
  background (stale-while-revalidate), so an empty database fills itself on the first visit to `/systems`.
  Unchanged systems are skipped by content hash: a repeat sync reads the feed and writes nothing.
- **Reads:** the catalog is paged on the server (60 rows), each page is its own cached request loaded as the
  list is scrolled, and the filter lives in the URL. A system's bodies are fetched only when it is opened.
- Every derived or assumed value is flagged (`estimated`), and the UI says so. For exoplanets that means:
  planets are drawn coplanar (catalogue inclinations are relative to our line of sight), a missing orbit
  radius or period comes from Kepler's third law, a missing radius from a mass–radius relation, and colours
  are illustrative.

## Running it

With [go-task](https://taskfile.dev) installed (`brew install go-task`), two commands cover a fresh clone:

```bash
task setup   # install dependencies and fill the star catalog (needs Node 24+ and pnpm)
task dev     # run the app at http://localhost:3000
```

`task` on its own lists the rest: `check` (type-check, lint and test, side by side), `ingest`, `build`, `start`, `db:generate`,
`db:reset` and `clean`. Any task that needs dependencies installs them first, and re-installs only when
`package.json` or the lockfile changed. The tasks wrap these pnpm scripts, which also work directly:

| Command          | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`       | Dev server on http://localhost:3000. Creates `data/starhood.db` on first use. |
| `pnpm ingest`    | Pull every source now (optional; the server also does it when a source is stale). |
| `pnpm test`      | Unit tests for the orbit, scale and star-position maths.                      |
| `pnpm typecheck` | `tsc --noEmit`.                                                               |
| `pnpm lint`      | oxlint with the Solid 2 rules.                                                |
| `pnpm build`, `pnpm start` | Production build, then the Node server (`PORT`, default 3000).      |
| `pnpm db:generate` | Regenerate SQL migrations after editing `src/server/db/schema.ts`.          |

Environment (all optional; every task loads `.env` if present, as do `pnpm start` and `pnpm ingest`): `DATABASE_URL` (default `file:./data/starhood.db`; a `libsql://` URL for Turso),
`DATABASE_AUTH_TOKEN`, `STARHOOD_AUTO_SYNC=0` to turn off background refresh and rely on `pnpm ingest`.

JSON API: `GET /api/systems?q=&sort=distance|planets|recent|name&planets=all|hosts|multi&offset=&limit=`,
`GET /api/systems/:id` and `GET /api/systems/:id/neighbours?limit=` (the star field around a system),
`GET /api/health` (no database; the cluster's probes) and `GET /api/version` (the commit the image was built from).

## Deploying

Production is https://voidmogul.com, on the hardlysimple k3s cluster (Hetzner), namespace `starhood`. `www` redirects
there. The first address, https://starhood.hardlysimple.com, serves the same game from the same pod, because guests'
saves live in the browser under that host: carry them over before turning it into a redirect (`k8s/ingress.yaml`).
`task deploy` runs `task check`, builds the linux/amd64 image from the working tree (`Dockerfile`), pushes it to
Docker Hub as `fuentastic/starhood:<commit>`, applies `k8s/` over SSH on a node, and fails unless `/api/version`
on the live site names the commit it built. Needs Docker logged in to Docker Hub and root SSH to a node
(`CLUSTER_IP`, default 46.225.170.143). One replica, by design: the catalog is a SQLite file on a
ReadWriteOnce Hetzner volume, and it re-syncs itself if lost. `task deploy:status` and `task deploy:logs`
show what is running; `task image:run` runs the production image locally on port 3100.

## Phases

| #   | Scope                                                                                              | Status |
| --- | -------------------------------------------------------------------------------------------------- | ------ |
| 1   | Scaffold, design tokens, routing                                                                   | done   |
| 2   | Astro core: time, Kepler, frames, scale model, Sol dataset, unit tests                             | done   |
| 3   | Sol in 3D: bodies, moons, orbits, asteroid and Kuiper belts, Oort cloud, time and scale controls   | done   |
| 4   | Database, NASA ingest, catalog page, any system in the viewer                                      | done   |
| 5   | Neighbourhood: nearby stars (CNS5) as a navigable star field beyond the Oort cloud, travel between systems | done |
| 5b  | Galaxy: the Local Bubble, the Orion Arm and the Milky Way as the next zoom levels, with landmarks  | started, see [the Galaxy view](galaxy.md) |
| 5c  | Universe: galaxies, clusters, quasars and the first light, with a light-time scale                 | done, see [the Universe view](universe.md) |
| 6   | Fidelity: Earth close-up texture, moon orbits and small bodies                                  | Bundled, see [orbit accuracy](sol-orbits.md) |
| 7   | N-body mode for perturbations and close encounters; binary and multi-star systems                  | later  |
| 8   | Deployment: Docker image on the hardlysimple k3s cluster (`task deploy`); scheduled ingest         | deploy done, scheduled ingest later |

## Known gaps

- Sol uses approximate orbits. Satellite fits target 2000–2050 and small-body positions drift away
  from their epoch. See [sources and checks](sol-orbits.md).
- Multi-star systems draw only the planet-hosting star; circumbinary planets orbit a single star (phase 7).
- The archive lists Kepler-90 under its KOI name (KOI-351); search matches host names as catalogued. Aliases
  would need the archive's name-resolution table.
- Background refresh assumes a long-lived server process. On serverless hosting, run `pnpm ingest` on a schedule
  instead (phase 8).
- The star catalogue is complete only to 25 parsecs (about 80 light years) from Sol. Around a distant system the
  map shows other planet hosts and nothing else, which says where surveys looked, not where stars are.
- Stars sit at their catalogue positions; proper motion is not applied, so the map does not change with the clock.
- A multiple star is one point, its brightest member. Star sizes and temperatures from CNS5 are estimated from
  Gaia colour and brightness and flagged as such. A star with no measured size is drawn as a dwarf of its
  temperature.
- The Galaxy's far side is inferred, its star field is a model, and landmarks are dots without pictures:
  [known gaps](galaxy.md#known-gaps).
- Beyond it, only surveyed galaxies are drawn, so the map thins out where surveys stop:
  [known gaps](universe.md#known-gaps).
- Proper names come from a hand-kept table of 55 well-known neighbours, each checked against the catalogue's
  distance. Everything else is listed by its Gliese–Jahreiss number.

## Open decisions

- **Hosting.** One pod with a SQLite file on a volume: a deploy has a few seconds of downtime (Recreate), and it cannot scale out without moving to a hosted libSQL database.
- **"Vercel UI".** Implemented as Geist look-and-feel. If a specific kit was meant, the tokens are the only thing to swap.
- **Interactions.** Bodies follow fixed Kepler orbits, which shows orbital motion and hierarchy; gravitational
  interaction between bodies is phase 7.
