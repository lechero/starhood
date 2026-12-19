// GET /api/auth/google/callback?code=…&state=… — Google sends the player back here.
import type { APIHandler } from 'filesystem-routing/api';

import { SESSION_COOKIE, SESSION_DAYS, createSession, upsertUser } from '../../../../server/accounts';
import {
  FLOW_COOKIE,
  FLOW_PATH,
  callbackPath,
  decodeFlow,
  exchangeCode,
  googleConfig,
  readIdToken,
} from '../../../../server/auth/google';
import { clearCookie, cookie, isSecure, publicOrigin, readCookie, redirect } from '../../../../server/auth/http';
import { getDb } from '../../../../server/db/client';
import { CAREER_PAGE } from '../../../../lib/world/career';

export const GET: APIHandler = async ({ request }) => {
  const secure = isSecure(request);
  const flow = decodeFlow(readCookie(request, FLOW_COOKIE));
  const params = new URL(request.url).searchParams;
  const clearFlow = clearCookie(FLOW_COOKIE, { path: FLOW_PATH, secure });
  const fail = (reason: string) => {
    const back = new URL(flow?.returnTo ?? CAREER_PAGE, 'http://local');
    back.searchParams.set('signin', reason);
    return redirect(back.pathname + back.search, [clearFlow]);
  };

  const config = googleConfig();
  if (!config) return fail('unavailable');
  if (params.get('error')) return fail('cancelled');
  const code = params.get('code');
  if (!flow || !code || params.get('state') !== flow.state) return fail('expired');

  try {
    const idToken = await exchangeCode(config, {
      code,
      verifier: flow.verifier,
      redirectUri: publicOrigin(request) + callbackPath,
    });
    const identity = readIdToken(idToken, {
      clientId: config.clientId,
      nonce: flow.nonce,
      nowSeconds: Math.floor(Date.now() / 1000),
    });
    const db = await getDb();
    const user = await upsertUser(db, identity);
    const session = await createSession(db, user.id);
    return redirect(flow.returnTo, [
      clearFlow,
      cookie(SESSION_COOKIE, session.token, { maxAge: SESSION_DAYS * 86_400, secure }),
    ]);
  } catch (error) {
    console.error('[auth] Google sign-in failed:', error);
    return fail('failed');
  }
};
