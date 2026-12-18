// GET /api/systems?q=&sort=distance|planets|recent|name&planets=all|hosts|multi&offset=&limit=
// The same catalog page the UI lists, as JSON.
import type { APIHandler } from 'filesystem-routing/api';

import { listSystems } from '../../server/catalog';

const numberParam = (value: string | null) => (value === null || value === '' ? undefined : Number(value));

export const GET: APIHandler = async ({ request }) => {
  const params = new URL(request.url).searchParams;
  const page = await listSystems({
    q: params.get('q') ?? undefined,
    sort: params.get('sort') ?? undefined,
    // `multi=1` is the older spelling of `planets=multi`.
    planets: params.get('planets') ?? (params.get('multi') === '1' ? 'multi' : undefined),
    offset: numberParam(params.get('offset')),
    limit: numberParam(params.get('limit')),
  });
  return Response.json(page, { headers: { 'cache-control': 'public, max-age=60' } });
};
