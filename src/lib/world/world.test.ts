import { describe, expect, it } from 'vitest';

import { AU_KM } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import { jdFromIso } from '../astro/time';
import { registry } from '../flight/registry';
import { planCourse } from '../flight/navigation';
import { FlightSimulation } from '../flight/simulation';
import { AWAY_RATE, STARTER_PORT, newCareer, parseCareer, resumeCareer, worldJd } from './career';
import {
  FACTION_IDS,
  canFlare,
  disposition,
  initialRelations,
  pairKey,
  relation,
  standingTier,
} from './factions';
import { SQUADRONS } from './forces';
import { PORTS, PORT_IDS } from './ports';
import { SecurityMap, flightSeconds, levelFor } from './security';
import { livingSol } from './system';

const DEC_2026 = jdFromIso('2026-12-18T00:00:00Z');

describe('the living Sol', () => {
  it('has a body for every port', () => {
    for (const id of PORT_IDS) expect(livingSol.bodies.some((b) => b.id === PORTS[id].bodyId)).toBe(true);
  });

  it('gives every squadron a real port and power, and every port a known owner', () => {
    for (const s of SQUADRONS) {
      expect(PORT_IDS).toContain(s.base);
      expect(FACTION_IDS).toContain(s.faction);
    }
    for (const id of PORT_IDS) {
      const owner = PORTS[id].owner;
      if (owner) expect(FACTION_IDS).toContain(owner);
    }
  });
});

describe('relations between the powers', () => {
  const relations = initialRelations();

  it('is symmetric', () => {
    expect(pairKey('mars-commonwealth', 'earth-accord')).toBe(pairKey('earth-accord', 'mars-commonwealth'));
    expect(relation(relations, 'mars-commonwealth', 'earth-accord').stance).toBe('rival');
  });

  it('makes the raiders everyone’s enemy and only them', () => {
    for (const id of FACTION_IDS) {
      if (id === 'raiders') continue;
      expect(disposition(relations, id, 'raiders')).toBe('foe');
      for (const other of FACTION_IDS) if (other !== 'raiders') expect(disposition(relations, id, other)).not.toBe('foe');
    }
  });

  it('starts Earth and Mars as rivals tense enough to flare into incidents', () => {
    expect(canFlare(relations, 'earth-accord', 'mars-commonwealth')).toBe(true);
    expect(canFlare(relations, 'halden', 'occator')).toBe(false);
    expect(canFlare(relations, 'meridian', 'selene')).toBe(false);
  });

  it('names standing tiers from Hostile to Partner', () => {
    expect([-80, -20, 0, 30, 90].map(standingTier)).toEqual(['Hostile', 'Wary', 'Neutral', 'Trusted', 'Partner']);
  });
});

describe('security is travel time', () => {
  it('uses the flight time the planner itself chooses', () => {
    const sim = new FlightSimulation(livingSol, 'earth', DEC_2026);
    const course = planCourse(livingSol, sim.order('mars', 3));
    const layout = new SystemLayout(livingSol);
    layout.updatePositions(DEC_2026 + course.departure / 86_400);
    const at = (id: string) => [0, 1, 2].map((k) => layout.abs[layout.indexOf(id) * 3 + k] * AU_KM);
    const [earth, mars] = [at('earth'), at('mars')];
    const range = Math.hypot(mars[0] - earth[0], mars[1] - earth[1], mars[2] - earth[2]);
    // Station orbits shift the endpoints by a few thousand km on a lane of a hundred million.
    expect((course.arrival - course.departure) / flightSeconds(range, 3)).toBeCloseTo(1, 3);
  });

  it('rates ports by how fast help can come, December 2026', () => {
    const security = Object.fromEntries(new SecurityMap().at(DEC_2026, initialRelations()).map((s) => [s.port, s]));
    expect(security.highport).toMatchObject({ level: 'high', responder: { faction: 'earth-accord', days: 0 } });
    expect(security['phobos-yard']).toMatchObject({ level: 'high', responder: { faction: 'mars-commonwealth', days: 0 } });
    expect(security.shackleton.level).toBe('high');
    expect(security.shackleton.responder?.days).toBeCloseTo(0.56, 1);
    for (const id of ['ishtar', 'terminator', 'occator', 'rheasilvia'] as const) expect(security[id].level).toBe('medium');
    expect(security.occator.responder?.faction).toBe('mars-commonwealth');
    expect(security['psyche-deep'].level).toBe('low');
    expect(security['psyche-deep'].responder!.days).toBeGreaterThan(30);
    expect(security['pallas-freehold']).toMatchObject({ level: 'none', responder: null });
  });

  it('keeps rival navies out of each other’s ports', () => {
    const security = new SecurityMap().at(DEC_2026, initialRelations());
    for (const s of security) {
      const owner = PORTS[s.port].owner;
      if (owner === 'earth-accord') expect(s.responder?.faction).toBe('earth-accord');
      if (owner === 'mars-commonwealth') expect(s.responder?.faction).toBe('mars-commonwealth');
    }
  });

  it('lets strong local guards hold a far port at medium', () => {
    expect(levelFor(60, 0)).toBe('low');
    expect(levelFor(60, 8)).toBe('medium');
    expect(levelFor(null, 8)).toBe('none');
    const security = Object.fromEntries(new SecurityMap().at(DEC_2026, initialRelations()).map((s) => [s.port, s]));
    expect(security.occator.guards).toBeGreaterThanOrEqual(3);
    expect(security['pallas-freehold'].guards).toBe(0);
  });
});

describe('a career', () => {
  const now = Date.UTC(2026, 11, 19, 12);

  it('starts a free captain with a paid-off ship and no debt', () => {
    const career = newCareer(now, 'test');
    expect(career.credits).toBeGreaterThan(0);
    expect(career.ships).toHaveLength(1);
    expect(career.ships[0]).toMatchObject({ dockedAt: STARTER_PORT, fuelKg: registry.Courier.tank * 1000 });
    expect(standingTier(career.standing.raiders)).toBe('Hostile');
    for (const id of FACTION_IDS) if (id !== 'raiders') expect(career.standing[id]).toBe(0);
    expect(parseCareer(JSON.parse(JSON.stringify(career)))).toEqual({ ok: true, career });
  });

  it('keeps Sol running while nobody plays', () => {
    const career = newCareer(now, 'test');
    const later = now + 3 * 86_400_000;
    const { career: back, awayDays } = resumeCareer(career, later);
    expect(awayDays).toBeCloseTo(3 * AWAY_RATE, 6);
    expect(back.clock.jd).toBeCloseTo(career.clock.jd + 3 * AWAY_RATE, 6);
    expect(back.clock.atMs).toBe(later);
    expect(back.log.at(-1)?.text).toMatch(/while you were away/);
    expect(worldJd(career.clock, now - 1000)).toBe(career.clock.jd);
  });

  it('refuses saves that do not hold together', () => {
    const career = newCareer(now, 'test');
    expect(parseCareer({ ...career, version: career.version + 1 }).ok).toBe(false);
    expect(parseCareer({ ...career, ships: [] }).ok).toBe(false);
    expect(parseCareer({ ...career, credits: Number.NaN }).ok).toBe(false);
    expect(parseCareer({ ...career, ships: [{ ...career.ships[0], dockedAt: 'atlantis' }] }).ok).toBe(false);
    expect(parseCareer({ ...career, standing: { ...career.standing, halden: 400 } }).ok).toBe(false);
    expect(parseCareer('career').ok).toBe(false);
  });
});
