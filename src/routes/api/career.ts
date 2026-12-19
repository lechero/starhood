// GET /api/career — the signed-in player's saved career, if any.
// PUT /api/career { career, baseRevision } — save it over the revision last seen.
// Starting over is a save too: a new career over the current revision.
import type { APIHandler } from 'filesystem-routing/api';

import { currentUser, loadCareer, storeCareer } from '../../server/accounts';
import { json, sameOrigin } from '../../server/auth/http';
import { getDb } from '../../server/db/client';
import { parseCareer } from '../../lib/world/career';

/** A save is a few kilobytes; anything near this is not a save. */
const MAX_BYTES = 256 * 1024;

const signedOut = () => json({ error: 'Sign in to keep a career.' }, { status: 401 });

export const GET: APIHandler = async ({ request }) => {
  const user = await currentUser(request);
  if (!user) return signedOut();
  const stored = await loadCareer(await getDb(), user.id);
  if (!stored) return json({ career: null, revision: null, savedAt: null });
  // A save written by an older version of the game is not trusted blindly either.
  const parsed = parseCareer(stored.data);
  if (!parsed.ok) {
    console.error(`[career] stored save for ${user.id} no longer parses: ${parsed.error}`);
    return json({ error: 'Your saved career could not be read.', revision: stored.revision }, { status: 500 });
  }
  return json({ career: parsed.career, revision: stored.revision, savedAt: stored.savedAt.getTime() });
};

export const PUT: APIHandler = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request refused.' }, { status: 403 });
  const user = await currentUser(request);
  if (!user) return signedOut();
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return json({ error: 'That save is too large.' }, { status: 413 });
  let body: { career?: unknown; baseRevision?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'Expected JSON.' }, { status: 400 });
  }
  const parsed = parseCareer(body.career);
  if (!parsed.ok) return json({ error: `Not a valid career: ${parsed.error}` }, { status: 400 });
  const base = body.baseRevision;
  if (base !== null && !(typeof base === 'number' && Number.isInteger(base) && base > 0)) {
    return json({ error: 'baseRevision must be null or a positive integer.' }, { status: 400 });
  }
  const result = await storeCareer(await getDb(), user.id, parsed.career, base);
  if (!result.ok) {
    return json(
      { error: 'This career was saved from somewhere else in the meantime.', current: result.current && { revision: result.current.revision, savedAt: result.current.savedAt.getTime() } },
      { status: 409 },
    );
  }
  return json({ revision: result.revision, savedAt: result.savedAt.getTime() });
};
