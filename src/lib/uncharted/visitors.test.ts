import { describe, expect, it } from 'vitest';
import { captainOf, callers } from './captains';
import { people } from './crew';
import { escort, departures } from './convoys';
import { stations } from './stations';
import { keepers, towns } from './towns';
import { DAY, HOUR, townIds } from './types';
import { cargoOf, dueAt, everyVisitor, flagOf, visitorHulls, visitorOf, visitsAt, whereIs } from './visitors';

const days = Array.from({ length: 40 }, (_, i) => i * 4.3 * DAY);

describe('the ships at the berths', () => {
  it('puts one ship at a berth, and a captain in one place', () => {
    for (const at of days) {
      const seen = new Set<string>();
      for (const s of stations) {
        const visits = visitsAt(s.key, at);
        expect(new Set(visits.map((v) => v.berth)).size, s.key + ' day ' + at / DAY).toBe(visits.length);
        for (const v of visits) {
          expect(seen.has(v.visitor.id), v.visitor.id).toBe(false);
          seen.add(v.visitor.id);
          expect(v.since).toBeLessThanOrEqual(at);
          expect(v.until).toBeGreaterThan(at);
        }
      }
    }
  });

  it('keeps every port in company, with empty berths too', () => {
    const counts = days.flatMap((at) => stations.map((s) => visitsAt(s.key, at).length));
    const share = (n: number) => counts.filter((c) => c === n).length / counts.length;
    expect(share(0)).toBeLessThan(0.1);
    expect(share(1) + share(2) + share(3)).toBeGreaterThan(0.75);
    expect(Math.max(...counts)).toBe(4);
  });

  it('sends every captain where they said they would go', () => {
    for (const s of stations) for (const v of visitsAt(s.key, 12 * DAY)) {
      expect(whereIs(v.visitor.id, 12 * DAY)).toEqual(v);
      const next = whereIs(v.visitor.id, v.until + 1)!;
      expect(next.station).toBe(v.other);
      expect(next.since).toBeCloseTo(v.docks, 0);
      expect(next.call).toBe(v.call + 1);
      expect(visitsAt(v.other, v.docks + HOUR).some((x) => x.visitor.id === v.visitor.id)).toBe(true);
    }
  });

  it('announces the next arrivals', () => {
    for (const s of stations.slice(0, 30)) for (const next of dueAt(s.key, 0).slice(0, 2)) {
      expect(next.since).toBeGreaterThan(0);
      expect(visitsAt(s.key, next.since + 60).some((v) => v.visitor.id === next.visitor.id)).toBe(true);
    }
  });

  it('gives everybody a name of their own', () => {
    const all = everyVisitor();
    expect(new Set(all.map((v) => v.id)).size).toBe(all.length);
    expect(new Set(all.map((v) => v.name)).size).toBe(all.length);
    expect(new Set(all.map((v) => v.ship)).size).toBe(all.length);
    const known = new Set([
      ...Object.values(people).map((p) => p.name), ...Object.values(keepers).map((k) => k.name),
      ...callers.map((c) => captainOf(c.to)!.name),
      ...townIds.flatMap((id) => departures(id, 0).map((s) => escort(s).captain)),
    ]);
    expect(all.filter((v) => known.has(v.name))).toEqual([]);
    const lead = new Set(townIds.flatMap((id) => departures(id, 0).flatMap((s) => [escort(s).lead, escort(s).wing])));
    expect(all.filter((v) => lead.has(v.ship))).toEqual([]);
    expect(all.every((v) => visitorOf(v.id) === v && v.id.length <= 60)).toBe(true);
    expect(visitorOf('visitor/trader/earth-3/99')).toBeUndefined();
    expect(visitorOf('visitor/nobody')).toBeUndefined();
  });

  it('flies all three kinds of flag', () => {
    const all = everyVisitor();
    for (const side of ['government', 'corporation', 'independent'] as const)
      expect(all.filter((v) => flagOf(v.flag).side === side).length / all.length, side).toBeGreaterThan(0.15);
  });

  it('carries what the port sells, within the hull', () => {
    for (const s of stations) for (const v of visitsAt(s.key, 30 * DAY)) {
      const cargo = cargoOf(v);
      if (v.berth === 'cutter') expect(cargo).toBeUndefined();
      else {
        expect(towns[s.town].sells).toContain(cargo!.goods);
        expect(cargo!.pods).toBeLessThanOrEqual(visitorHulls[v.berth].pods);
      }
    }
  });
});
