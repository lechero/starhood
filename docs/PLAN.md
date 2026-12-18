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
| Database   | SQLite through libSQL + Drizzle                                               | A local file in dev, the same code against Turso when deployed (Vercel has no persistent disk).            |
| Tests      | Vitest                                                                        | Orbit maths and scaling are pure functions and are covered by unit tests.                                  |

SolidStart is deliberately not used: its current release still targets Solid 1.9.

## Architecture

```
src/
  lib/astro/      pure maths, no DOM: time, Kepler solver, reference frames, scale model
  data/sol.ts     curated Sol system (JPL elements), bundled so the home view needs no request
  engine/         three.js scene; loaded with a dynamic import, never on the server
  components/     viewer UI (HUD, time bar, scale controls, body list, info panel) + ui/ primitives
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

## Motion

Positions are analytic Kepler orbits evaluated at a simulation clock (Julian date), so time can run at any rate,
backwards, or jump, with no accumulated error. Planet elements are JPL's approximate elements with secular rates;
the Moon uses mean elements with precessing node and perigee. Other moons have real size, shape, period and orbital
plane, but their phase along the orbit is illustrative until an ephemeris source is wired in (phase 6).
The same holds for exoplanets: the catalogue gives orbit size, period and shape, not where the planet is today.

## Data and loading

- **Schema:** `systems` (one row per star system, with the columns the catalog sorts and filters on),
  `bodies` (stars, planets, moons, small bodies; `parent_slug` gives the hierarchy, `data` holds the full
  `Body`), `sync_runs` (ingest log).
- **Sources:** each adapter (`src/server/ingest/source.ts`) declares its one host and a refresh interval, and
  is handed a fetcher that refuses any other host, plain HTTP, and redirects. Rows are validated before storage.
  - Built in: Sol, seeded from `src/data/sol.ts`.
  - NASA Exoplanet Archive (TAP, `pscomppars`, controversial planets excluded): 6,429 planets in 4,843
    systems as of 2026-12-18. Refreshes weekly.
  - Planned: ESA Gaia DR3 (nearby stars), JPL SBDB (small bodies), JPL Horizons (ephemerides).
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

`task` on its own lists the rest: `check` (type-check, lint, test), `ingest`, `build`, `start`, `db:generate`,
`db:reset` and `clean`. Any task that needs dependencies installs them first, and re-installs only when
`package.json` or the lockfile changed. The tasks wrap these pnpm scripts, which also work directly:

| Command          | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`       | Dev server on http://localhost:3000. Creates `data/starhood.db` on first use. |
| `pnpm ingest`    | Pull every source now (optional; the server also does it when a source is stale). |
| `pnpm test`      | Unit tests for the orbit and scale maths.                                     |
| `pnpm typecheck` | `tsc --noEmit`.                                                               |
| `pnpm lint`      | oxlint with the Solid 2 rules.                                                |
| `pnpm build`, `pnpm start` | Production build, then the Node server (`PORT`, default 3000).      |
| `pnpm db:generate` | Regenerate SQL migrations after editing `src/server/db/schema.ts`.          |

Environment (all optional; every task loads `.env` if present, as do `pnpm start` and `pnpm ingest`): `DATABASE_URL` (default `file:./data/starhood.db`; a `libsql://` URL for Turso),
`DATABASE_AUTH_TOKEN`, `STARHOOD_AUTO_SYNC=0` to turn off background refresh and rely on `pnpm ingest`.

JSON API: `GET /api/systems?q=&sort=distance|planets|recent|name&multi=1&offset=&limit=` and
`GET /api/systems/:id`.

## Phases

| #   | Scope                                                                                              | Status |
| --- | -------------------------------------------------------------------------------------------------- | ------ |
| 1   | Scaffold, design tokens, routing                                                                   | done   |
| 2   | Astro core: time, Kepler, frames, scale model, Sol dataset, unit tests                             | done   |
| 3   | Sol in 3D: bodies, moons, orbits, asteroid and Kuiper belts, Oort cloud, time and scale controls   | done   |
| 4   | Database, NASA ingest, catalog page, any system in the viewer                                      | done   |
| 5   | Neighbourhood: Gaia nearby stars as a navigable star field beyond the Oort cloud                   | later  |
| 6   | Fidelity: surface textures loaded on focus, moon ephemerides (Horizons), small bodies (SBDB)       | later  |
| 7   | N-body mode for perturbations and close encounters; binary and multi-star systems                  | later  |
| 8   | Deployment (Nitro or Vercel adapter, Turso), scheduled ingest                                      | later  |

## Known gaps

- Small-body and moon elements in `src/data/sol.ts` were entered by hand and have not been checked against
  JPL SBDB or Horizons. Planet positions are tested against known events (see `astro.test.ts`).
- Multi-star systems draw only the planet-hosting star; circumbinary planets orbit a single star (phase 7).
- The archive lists Kepler-90 under its KOI name (KOI-351); search matches host names as catalogued. Aliases
  would need the archive's name-resolution table.
- Background refresh assumes a long-lived server process. On serverless hosting, run `pnpm ingest` on a schedule
  instead (phase 8).
- The HUD is laid out for desktop and tablet; on phones the body list and info panel are hidden.

## Open decisions

- **Hosting.** Local SQLite works now; deploying to Vercel needs a hosted libSQL database.
- **"Vercel UI".** Implemented as Geist look-and-feel. If a specific kit was meant, the tokens are the only thing to swap.
- **Interactions.** Bodies follow fixed Kepler orbits, which shows orbital motion and hierarchy; gravitational
  interaction between bodies is phase 7.
