// POST /api/auth/dev — sign in as a local test captain, without Google.
//
// Only on a development server started with STARHOOD_DEV_LOGIN=1. A
// production build (NODE_ENV=production, as the image and the cluster set it)
// answers 404 whatever the flag says.
import type { APIHandler } from 'filesystem-routing/api';

import { SESSION_COOKIE, SESSION_DAYS, createSession, upsertUser } from '../../../server/accounts';
import { devLoginEnabled } from '../../../server/auth/google';
import { cookie, isSecure, json, sameOrigin } from '../../../server/auth/http';
import { getDb } from '../../../server/db/client';

export const POST: APIHandler = async ({ request }) => {
  if (!devLoginEnabled()) return json({ error: 'Not found' }, { status: 404 });
  if (!sameOrigin(request)) return json({ error: 'Cross-site request refused.' }, { status: 403 });
  const db = await getDb();
  const user = await upsertUser(db, { subject: 'dev:local', email: null, name: 'Test captain', picture: null });
  const session = await createSession(db, user.id);
  return json(
    { ok: true },
    { headers: { 'set-cookie': cookie(SESSION_COOKIE, session.token, { maxAge: SESSION_DAYS * 86_400, secure: isSecure(request) }) } },
  );
};
