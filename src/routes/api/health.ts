// GET /api/health — answers whenever the Node server is up.
//
// Deliberately touches no database and no upstream catalogue: the cluster's
// liveness and readiness probes call it, and a probe that fails while an
// ingest holds the SQLite writer would restart a healthy pod mid-sync.
import type { APIHandler } from 'filesystem-routing/api';

export const GET: APIHandler = () => Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
