// GET /api/auth/session — who is signed in, and which ways to sign in exist.
// DELETE /api/auth/session — sign out.
import type { APIHandler } from 'filesystem-routing/api';

import { SESSION_COOKIE, currentUser, endSession } from '../../../server/accounts';
import { devLoginEnabled, googleConfig } from '../../../server/auth/google';
import { clearCookie, isSecure, json, readCookie, sameOrigin } from '../../../server/auth/http';
import { getDb } from '../../../server/db/client';

export const GET: APIHandler = async ({ request }) => {
  const user = await currentUser(request);
  return json({
    user: user && { name: user.name, email: user.email, picture: user.picture },
    google: !!googleConfig(),
    dev: devLoginEnabled(),
  });
};

export const DELETE: APIHandler = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request refused.' }, { status: 403 });
  await endSession(await getDb(), readCookie(request, SESSION_COOKIE));
  return json(
    { ok: true },
    { headers: { 'set-cookie': clearCookie(SESSION_COOKIE, { secure: isSecure(request) }) } },
  );
};
