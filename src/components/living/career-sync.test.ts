import { afterEach, expect, it, vi } from 'vitest';
import { CareerStore, readGuest } from './career-sync';
import { fetchSession } from '~/lib/session';
import { newCareer } from '~/lib/world/career';

afterEach(() => vi.unstubAllGlobals());

it('continues offline as a guest and refuses a late write from the other bridge', async () => {
  const values = new Map<string,string>();
  vi.stubGlobal('localStorage', { getItem:(k:string) => values.get(k) ?? null, setItem:(k:string,v:string) => values.set(k,v) });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const session = await fetchSession();
  const c = newCareer(Date.now());
  const report = vi.fn();
  const { store:first } = await CareerStore.open(session, () => c, report, Date.now());
  await first.save();
  const { store:other } = await CareerStore.open(session, () => ({ ...c, credits:42 }), report, Date.now());
  await other.save();
  await first.save();
  expect(first.canLeave).toBe(false);
  expect(report).toHaveBeenLastCalledWith({status:'conflict'});
  expect(readGuest()?.credits).toBe(42);
});

it('keeps the account revision through a handoff and blocks offline or conflicting navigation', async () => {
  const c = newCareer(Date.now());
  const request = vi.fn().mockResolvedValueOnce(Response.json({career:c, revision:7}))
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(Response.json({revision:8}))
    .mockResolvedValueOnce(Response.json({}, {status:409}));
  vi.stubGlobal('fetch', request);
  const { store } = await CareerStore.open({user:{name:null,email:null,picture:null},google:true,dev:false}, () => c, vi.fn(), Date.now());
  await store.save();
  expect(store.canLeave).toBe(false);
  await store.save();
  expect(store.canLeave).toBe(true);
  await store.save();
  expect(JSON.parse(request.mock.calls[3][1].body).baseRevision).toBe(8);
  expect(store.isStopped).toBe(true);
});
