import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import {
  beltFields,
  capacity,
  gather,
  gatherFix,
  gatherIssue,
  inbound,
  industrySchema,
  launch,
  materialIds,
  openIndustry,
  quoteGathering,
  ready,
  setGatherRepeat,
  settle,
  shift,
  siteHaul,
  siteLeft,
  siteProven,
  standDown,
  stored,
  type Industry,
} from './ship-industry';
import { localSites, siteOf } from './ship-sites';
import { stationWorlds } from './ship-stations';

const epoch = 2461400.5;
const [drift, , lift] = localSites('earth');
const hidden = localSites('earth').find((site) => site.hidden)!;
const send = (s: Industry, site = drift, repeat = false, at = 0) =>
  gather(s, { craft: 'harvester', site: site.id, repeat }, at);
const empty = (): Industry => ({ ...openIndustry(), stores: { ice: 0, basalt: 0, hydrate: 0, metal: 0, pgm: 0 } });

describe('local sites', () => {
  it('charts every world Aurora can lie at, with one site left to prove', () => {
    for (const world of stationWorlds) {
      const sites = localSites(world);
      expect(sites.length, world).toBeGreaterThan(2);
      expect(sites.filter((site) => site.hidden)).toHaveLength(1);
      for (const site of sites) {
        expect(siteOf(site.id)).toBe(site);
        expect(materialIds).toContain(site.material);
        expect(siteHaul(openIndustry(), site, 0)).toBeGreaterThan(0);
      }
    }
    expect(siteOf('earth/99')).toBeUndefined();
    expect(siteOf('nowhere/0')).toBeUndefined();
  });

  it('books a load as the harvester leaves and lands it once she is home', () => {
    const load = siteHaul(empty(), drift, 0);
    const away = send(empty());
    expect(ready(away, 'harvester')).toBe(0);
    expect(inbound(away)).toBe(load);
    expect(siteLeft(away, drift, 0)).toBe(drift.reserve - load);
    const { total } = quoteGathering(empty(), drift, 'harvester');
    expect(settle(away, epoch, total - 1).stores[drift.material]).toBe(0);
    const home = settle(away, epoch, total);
    expect(home.stores[drift.material]).toBe(load);
    expect(home.local.runs).toHaveLength(0);
    expect(ready(home, 'harvester')).toBe(1);
  });

  it('shares its craft with the belt', () => {
    const away = send(empty());
    const field = beltFields(epoch)[0];
    expect(launch(away, { craft: 'harvester', field: 0, deposit: 0 }, epoch, 0, [AU_KM, 0, 0] as Vec3)).toBe(away);
    const scouting = launch(empty(), { craft: 'scout', field: field.index }, epoch, 0, [AU_KM, 0, 0] as Vec3);
    expect(gatherIssue(scouting, hidden, 'scout', 0)).toBe('Scout is away');
  });

  it('proves a hidden site with a scout before a harvester can work it', () => {
    expect(siteProven(empty(), hidden)).toBe(false);
    expect(gatherIssue(empty(), hidden, 'harvester', 0)).toBe('Scout this site first');
    const { leg, work, total } = quoteGathering(empty(), hidden, 'scout');
    const scouting = gather(empty(), { craft: 'scout', site: hidden.id }, 0);
    expect(siteProven(settle(scouting, epoch, leg + work - 1), hidden)).toBe(false);
    const known = settle(scouting, epoch, leg + work);
    expect(siteProven(known, hidden)).toBe(true);
    expect(ready(known, 'scout')).toBe(0);
    const home = settle(known, epoch, total);
    expect(ready(home, 'scout')).toBe(1);
    expect(send(home, hidden, false, total).local.runs).toHaveLength(1);
  });

  it('gives the same answer for one jump of the clock as for many steps', () => {
    const start = send(empty(), drift, true);
    const end = 9 * DAY;
    let stepped = start;
    for (let t = 0; t <= end; t += 1700) stepped = settle(stepped, epoch, t);
    expect(settle(stepped, epoch, end)).toEqual(settle(start, epoch, end));
  });

  it('works a site down, rests while it renews, and never overfills the bunkers', () => {
    const worked = settle(send(empty(), lift, true), epoch, 3 * DAY);
    expect(stored(worked)).toBeLessThanOrEqual(capacity(worked));
    expect(worked.local.runs).toHaveLength(0);
    expect(worked.log[0].text).toContain('standing down');
    const left = siteLeft(worked, lift, 3 * DAY);
    expect(siteLeft(worked, lift, 9 * DAY)).toBeGreaterThan(left);
    expect(siteLeft(worked, lift, 1000 * DAY)).toBe(lift.reserve);
  });

  it('drops standing orders at a world she leaves, and keeps those where she stays', () => {
    const away = send(empty(), drift, true);
    expect(standDown(away, 'earth')).toBe(away);
    const left = standDown(away);
    expect(left.local.runs[0].repeat).toBeUndefined();
    const { total } = quoteGathering(empty(), drift, 'harvester');
    // The run in hand still comes home, once.
    expect(settle(left, epoch, 5 * total).stores[drift.material]).toBe(away.local.runs[0].kg);
    expect(setGatherRepeat(left, 0, true).local.runs[0].repeat).toBe(true);
    expect(setGatherRepeat(left, 3, true)).toBe(left);
  });

  it('reads a run’s place along its way', () => {
    const run = send(empty()).local.runs[0];
    expect(gatherFix(run, run.leg / 2)).toMatchObject({ phase: 'outbound', u: 0.5 });
    expect(gatherFix(run, run.leg + 1)).toMatchObject({ phase: 'working', u: 1 });
    expect(gatherFix(run, 2 * run.leg + run.work)).toMatchObject({ phase: 'inbound', u: 0, home: 0 });
  });

  it('reads back from a save, and opens a save from before it had any', () => {
    const busy = gather(send(empty(), drift, true), { craft: 'scout', site: hidden.id }, 0);
    expect(v.parse(industrySchema, JSON.parse(JSON.stringify(busy)))).toEqual(busy);
    const { local: _, ...old } = empty();
    expect(v.parse(industrySchema, JSON.parse(JSON.stringify(old)))).toEqual(empty());
    const crowded = { ...busy, local: { ...busy.local, runs: [...busy.local.runs, ...busy.local.runs] } };
    expect(v.is(industrySchema, crowded)).toBe(false);
    const lost = { ...busy, local: { ...busy.local, proven: ['earth/99'] } };
    expect(v.is(industrySchema, lost)).toBe(false);
  });

  it('moves material in and out without going below nothing or over the brim', () => {
    const s = openIndustry();
    expect(shift(s, 'metal', -240).stores.metal).toBe(0);
    expect(shift(s, 'metal', -241)).toBe(s);
    expect(shift(s, 'metal', capacity(s))).toBe(s);
    // Bunkers over their capacity can still give material up.
    const full = { ...s, stores: { ...s.stores, ice: 9000 } };
    expect(shift(full, 'metal', -40).stores.metal).toBe(200);
  });
});
