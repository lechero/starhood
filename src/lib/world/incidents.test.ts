import { describe, expect, it } from 'vitest';

import { initialRelations, pairKey, relation } from './factions';
import { ForceSchedule, SQUADRON_BY_ID } from './forces';
import {
  INCIDENT_START_JD,
  IncidentLog,
  RIVALRIES,
  TALKS_PORT,
  sideOf,
} from './incidents';

const YEAR = 365.25;
const EARTH_MARS = pairKey('earth-accord', 'mars-commonwealth');
const HALDEN_OCCATOR = pairKey('halden', 'occator');

describe('incidents between rivals', () => {
  const END = INCIDENT_START_JD + 5 * YEAR;
  const log = new IncidentLog().through(END);
  const all = log.incidents;
  const acts = all.filter((x) => x.kind === 'boarding' || x.kind === 'blockade' || x.kind === 'shots');

  it('comes out the same every time', () => {
    const again = new IncidentLog().through(INCIDENT_START_JD + YEAR).incidents;
    const first = all.filter((x) => x.jd <= INCIDENT_START_JD + YEAR);
    expect(again.map((x) => `${x.id}:${x.kind}:${x.port}:${x.victim?.name}`)).toEqual(
      first.map((x) => `${x.id}:${x.kind}:${x.port}:${x.victim?.name}`),
    );
  });

  it('starts every rivalry where the relations table does, and keeps tension within 0 to 100', () => {
    for (const r of RIVALRIES) {
      expect(log.tension(r.a, r.b, INCIDENT_START_JD)).toBe(relation(initialRelations(), r.a, r.b).tension);
      for (let d = 0; d < 5 * YEAR; d += 7) {
        const t = log.tension(r.a, r.b, INCIDENT_START_JD + d);
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(100);
      }
    }
  });

  it('happens where the acting side has a squadron on station by its timetable', () => {
    const schedule = new ForceSchedule();
    expect(acts.length).toBeGreaterThan(0);
    for (const x of acts) {
      const status = schedule.status(SQUADRON_BY_ID.get(x.squadron!.id)!, x.jd);
      expect(status.kind === 'port' && status.port).toBe(x.port);
      expect(x.squadron!.faction).toBe(x.by);
      expect(x.victim).not.toBeNull();
      expect(x.against).not.toBe(x.by);
    }
  });

  it('flares often between Earth and Mars and now and then between Halden and Occator', () => {
    const perYear = (pair: string) => acts.filter((x) => x.pair === pair).length / 5;
    expect(perYear(EARTH_MARS)).toBeGreaterThan(25);
    expect(perYear(EARTH_MARS)).toBeLessThan(75);
    expect(perYear(HALDEN_OCCATOR)).toBeGreaterThan(0);
    expect(perYear(HALDEN_OCCATOR)).toBeLessThan(perYear(EARTH_MARS));
    expect(acts.some((x) => x.kind === 'blockade')).toBe(true);
    expect(acts.some((x) => x.kind === 'shots')).toBe(true);
  });

  it('lifts every blockade after 20 to 40 days, and never holds two at once for one rivalry', () => {
    const blockades = all.filter((x) => x.kind === 'blockade');
    for (const b of blockades.filter((x) => x.until! < END - 3)) {
      const days = b.until! - b.jd;
      expect(days).toBeGreaterThanOrEqual(20);
      expect(days).toBeLessThanOrEqual(40);
      const lifted = all.find((x) => x.id === `${b.id}:lifted`);
      expect(lifted?.jd).toBe(b.until);
      const overlap = blockades.filter((o) => o !== b && o.pair === b.pair && o.jd < b.until! && b.jd < o.until!);
      expect(overlap).toEqual([]);
      expect(log.blockadeAt(b.port, b.jd + 1)?.id).toBe(b.id);
      expect(log.blockadeAt(b.port, b.until!)).toBeNull();
    }
  });

  it('brings envoys to Ishtar a few days after shots are fired, and the talks cool things down', () => {
    for (const shot of all.filter((x) => x.kind === 'shots' && x.jd < END - 12)) {
      const talks = all.find((x) => x.kind === 'talks' && x.pair === shot.pair && x.jd >= shot.jd);
      expect(talks).toBeDefined();
      expect(talks!.port).toBe(TALKS_PORT);
      expect(talks!.change).toBeLessThan(0);
    }
  });

  it('keeps the news in date order', () => {
    for (let i = 1; i < all.length; i++) expect(all[i].jd).toBeGreaterThanOrEqual(all[i - 1].jd);
    const recent = log.recent(INCIDENT_START_JD + 2 * YEAR, 60);
    for (let i = 1; i < recent.length; i++) expect(recent[i].jd).toBeLessThanOrEqual(recent[i - 1].jd);
  });

  it('moves tensions in the relations table but never stances', () => {
    const base = initialRelations();
    const jd = INCIDENT_START_JD + 400;
    const moved = log.relationsAt(base, jd);
    expect(moved[EARTH_MARS].stance).toBe('rival');
    expect(moved[EARTH_MARS].tension).toBe(log.tension('earth-accord', 'mars-commonwealth', jd));
    expect(moved[pairKey('earth-accord', 'selene')]).toEqual(base[pairKey('earth-accord', 'selene')]);
  });
});

describe('sides', () => {
  it('puts Earth’s friends with Earth and Occator with Mars', () => {
    expect(sideOf('earth-accord', 'mars-commonwealth')).toEqual(
      expect.arrayContaining(['earth-accord', 'selene', 'meridian', 'halden']),
    );
    expect(sideOf('earth-accord', 'mars-commonwealth')).not.toContain('occator');
    expect(sideOf('mars-commonwealth', 'earth-accord')).toEqual(['mars-commonwealth', 'occator']);
    expect(sideOf('earth-accord', 'mars-commonwealth')).not.toContain('raiders');
  });
});
