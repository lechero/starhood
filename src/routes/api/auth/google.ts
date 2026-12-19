// GET /api/auth/google?returnTo=/economy — leave for Google's sign-in page.
import type { APIHandler } from 'filesystem-routing/api';

import {
  FLOW_COOKIE,
  FLOW_PATH,
  authorizeUrl,
  callbackPath,
  encodeFlow,
  googleConfig,
  startFlow,
} from '../../../server/auth/google';
import { cookie, isSecure, json, publicOrigin, redirect, safeReturnTo } from '../../../server/auth/http';

export const GET: APIHandler = ({ request }) => {
  const config = googleConfig();
  if (!config) return json({ error: 'Google sign-in is not configured on this server.' }, { status: 503 });
  const flow = startFlow(safeReturnTo(new URL(request.url).searchParams.get('returnTo')));
  const redirectUri = publicOrigin(request) + callbackPath;
  return redirect(authorizeUrl(config, flow, redirectUri), [
    cookie(FLOW_COOKIE, encodeFlow(flow), { maxAge: 600, path: FLOW_PATH, secure: isSecure(request) }),
  ]);
};
