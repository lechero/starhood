// Players, their signed-in browsers and their saved careers.
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { and, eq, lt } from 'drizzle-orm';

import { CAREER_VERSION, type Career } from '../lib/world/career';
import { getDb, type Db } from './db/client';
import { careers, sessions, users } from './db/schema';
import { readCookie } from './auth/http';

export const SESSION_COOKIE = 'sh_session';
export const SESSION_DAYS = 30;
const DAY_MS = 86_400_000;

export type User = typeof users.$inferSelect;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function upsertUser(
  db: Db,
  identity: { subject: string; email: string | null; name: string | null; picture: string | null },
  now = new Date(),
): Promise<User> {
  const [row] = await db
    .insert(users)
    .values({ id: randomUUID(), ...identity, createdAt: now, lastSeenAt: now })
    .onConflictDoUpdate({
      target: users.subject,
      set: { email: identity.email, name: identity.name, picture: identity.picture, lastSeenAt: now },
    })
    .returning();
  return row;
}

/** Start a session. The token goes in the cookie; the database keeps only its hash. */
export async function createSession(db: Db, userId: string, now = new Date()) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
  await db.insert(sessions).values({ id: hashToken(token), userId, createdAt: now, expiresAt });
  // Expired sessions are swept whenever a new one starts.
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  return { token, expiresAt };
}

export async function userForToken(db: Db, token: string | null, now = new Date()): Promise<User | null> {
  if (!token) return null;
  const [row] = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, hashToken(token)))
    .limit(1);
  if (!row || row.expiresAt <= now) return null;
  return row.user;
}

export async function endSession(db: Db, token: string | null) {
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

/** The signed-in player for a request, or null. */
export async function currentUser(request: Request): Promise<User | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  return userForToken(await getDb(), token);
}

export interface StoredCareer {
  data: unknown;
  revision: number;
  savedAt: Date;
}

export async function loadCareer(db: Db, userId: string): Promise<StoredCareer | null> {
  const [row] = await db
    .select({ data: careers.data, revision: careers.revision, savedAt: careers.savedAt })
    .from(careers)
    .where(eq(careers.userId, userId))
    .limit(1);
  return row ?? null;
}

export type StoreResult =
  | { ok: true; revision: number; savedAt: Date }
  | { ok: false; current: { revision: number; savedAt: Date } | null };

/**
 * Save a career over the revision the browser last saw. Two tabs saving from
 * the same revision: the first wins and the second is told, instead of one
 * silently erasing the other. `baseRevision` null means "there is no save yet".
 */
export async function storeCareer(
  db: Db,
  userId: string,
  career: Career,
  baseRevision: number | null,
  now = new Date(),
): Promise<StoreResult> {
  const values = { version: CAREER_VERSION, data: career, worldJd: career.clock.jd, savedAt: now };
  const written =
    baseRevision === null
      ? await db
          .insert(careers)
          .values({ userId, revision: 1, ...values })
          .onConflictDoNothing()
          .returning({ revision: careers.revision })
      : await db
          .update(careers)
          .set({ ...values, revision: baseRevision + 1 })
          .where(and(eq(careers.userId, userId), eq(careers.revision, baseRevision)))
          .returning({ revision: careers.revision });
  if (written.length) return { ok: true, revision: written[0].revision, savedAt: now };
  const current = await loadCareer(db, userId);
  return { ok: false, current: current && { revision: current.revision, savedAt: current.savedAt } };
}
