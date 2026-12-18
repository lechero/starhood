// GET /api/version — which build is running.
//
// The image stamps STARHOOD_COMMIT and STARHOOD_BUILT_AT at build time
// (see Dockerfile), and `task deploy` refuses to report success until the
// live site names the commit it just shipped. Outside an image both are null.
import type { APIHandler } from 'filesystem-routing/api';

export const GET: APIHandler = () => {
  const commit = process.env.STARHOOD_COMMIT || null;
  return Response.json(
    {
      commit,
      commitShort: commit ? commit.slice(0, 8) : null,
      builtAt: process.env.STARHOOD_BUILT_AT || null,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
};
