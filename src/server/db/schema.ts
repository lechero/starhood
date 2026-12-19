import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { Body, BodyKind, Region, SystemSource } from '../../lib/astro/types';

/**
 * One row per star system. The columns are what the catalog lists, sorts and
 * filters on; everything the viewer needs lives in `bodies`.
 */
export const systems = sqliteTable(
  'systems',
  {
    /** URL slug, e.g. `trappist-1`. */
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** A better-known name for the same star from another catalogue, e.g. `Tau Ceti` for `tau Cet`. */
    alias: text('alias'),
    /** Adapter that owns this row (see server/ingest). */
    source: text('source').notNull(),
    sourceInfo: text('source_info', { mode: 'json' }).$type<SystemSource>().notNull(),
    raDeg: real('ra_deg'),
    decDeg: real('dec_deg'),
    distancePc: real('distance_pc'),
    starCount: integer('star_count').notNull().default(1),
    planetCount: integer('planet_count').notNull().default(0),
    moonCount: integer('moon_count').notNull().default(0),
    spectralType: text('spectral_type'),
    starTempK: real('star_temp_k'),
    starColor: text('star_color').notNull().default('#ffffff'),
    /** Absolute G magnitude of the primary star: how bright it is intrinsically. Lower is brighter. */
    absMag: real('abs_mag'),
    /** Year the first planet was found. */
    discoveryYear: integer('discovery_year'),
    regions: text('regions', { mode: 'json' }).$type<Region[]>().notNull(),
    note: text('note'),
    /** Content hash; an ingest skips systems whose hash has not changed. */
    hash: text('hash').notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('systems_name_idx').on(t.name),
    index('systems_distance_idx').on(t.distancePc),
    index('systems_source_idx').on(t.source),
  ],
);

/** Stars, planets, moons and small bodies. `parentSlug` gives the hierarchy within a system. */
export const bodies = sqliteTable(
  'bodies',
  {
    /** `<system id>/<slug>`. */
    id: text('id').primaryKey(),
    systemId: text('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    parentSlug: text('parent_slug'),
    kind: text('kind').$type<BodyKind>().notNull(),
    name: text('name').notNull(),
    /** Order within the system. */
    position: integer('position').notNull(),
    radiusKm: real('radius_km').notNull(),
    massKg: real('mass_kg'),
    semiMajorAxisAu: real('semi_major_axis_au'),
    periodDays: real('period_days'),
    eccentricity: real('eccentricity'),
    /** The full body, exactly as the viewer consumes it. */
    data: text('data', { mode: 'json' }).$type<Body>().notNull(),
  },
  (t) => [index('bodies_system_idx').on(t.systemId, t.position), index('bodies_name_idx').on(t.name)],
);

/** Log of every ingest, and the basis for deciding when a source is stale. */
export const syncRuns = sqliteTable(
  'sync_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source').notNull(),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
    status: text('status').$type<'running' | 'ok' | 'error'>().notNull(),
    rowsFetched: integer('rows_fetched'),
    systemsSeen: integer('systems_seen'),
    systemsChanged: integer('systems_changed'),
    error: text('error'),
  },
  (t) => [index('sync_runs_source_idx').on(t.source, t.startedAt)],
);

// ── Accounts and careers (the living Sol at /living) ──────────────────────

/** A player, known by their Google account. */
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    /** The provider and its stable subject id, e.g. `google:1098…`. */
    subject: text('subject').notNull(),
    email: text('email'),
    name: text('name'),
    picture: text('picture'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    lastSeenAt: integer('last_seen_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('users_subject_idx').on(t.subject)],
);

/** A signed-in browser. The cookie carries a random token; only its SHA-256 is stored. */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/** One career per player: the whole save as JSON, with a revision so two tabs cannot overwrite each other. */
export const careers = sqliteTable('careers', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  revision: integer('revision').notNull(),
  data: text('data', { mode: 'json' }).notNull(),
  /** Sol's date in the save, for a glance without parsing it. */
  worldJd: real('world_jd').notNull(),
  savedAt: integer('saved_at', { mode: 'timestamp_ms' }).notNull(),
});
