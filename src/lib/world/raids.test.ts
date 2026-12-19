import { describe, expect, it } from 'vitest';

import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import { jdFromIso } from '../astro/time';
import { initialRelations } from './factions';
import { ForceSchedule, SQUADRONS, SQUADRON_BY_ID, flightSeconds } from './forces';
import { PORTS, type PortId } from './ports';
import {
  DISPATCH_DAYS,
  MAX_RESPONSE_DAYS,
  NO_EFFECTS,
  RaidLog,
  type Raid,
  squadronStrength,
} from './raids';
import { RESPONSE_DRIVE } from './security';
import { livingSol } from './system';

const JUN_2027 = jdFromIso('2027-06-01T00:00:00Z');
const DEC_2026 = jdFromIso('2026-12-18T00:00:00Z');
const squadron = (id: string) => SQUADRON_BY_ID.get(id)!;
const shape = (raids: Raid[]) => raids.map((r) => [r.id, r.outcome, r.response?.squadron.id ?? r.unanswered]);

function rangeKm(a: PortId, b: PortId, jd: number) {
  const layout = new SystemLayout(livingSol);
  layout.updatePositions(jd);
  const i = layout.indexOf(PORTS[a].bodyId) * 3;
  const j = layout.indexOf(PORTS[b].bodyId) * 3;
  const abs = layout.abs;
  return Math.hypot(abs[i] - abs[j], abs[i + 1] - abs[j + 1], abs[i + 2] - abs[j + 2]) * AU_KM;
}

describe('raids', () => {
  const log = new RaidLog().through(JUN_2027);
  const answered = log.raids.filter((r) => r.response);

  it('come out the same however the time is cut', () => {
    const steps = new RaidLog();
    for (let jd = DEC_2026 - 400; jd < JUN_2027; jd += 7.3) steps.through(jd);
    steps.through(JUN_2027);
    expect(shape(steps.raids)).toEqual(shape(log.raids));
    expect(log.raids.length).toBeGreaterThan(20);
  });

  it('only strike where the crew is the stronger side, and only at ports away from home', () => {
    for (const r of log.raids) {
      expect(r.crew.dark).toBe(true);
      expect(r.port).not.toBe(r.crew.base);
      expect(r.attack).toBe(squadronStrength(r.crew));
      if (r.outcome === 'deterred') expect(r.attack).toBeLessThan(r.defence);
      else expect(r.attack).toBeGreaterThanOrEqual(r.defence);
    }
    expect(new Set(log.raids.map((r) => r.outcome))).toEqual(new Set(['deterred', 'repelled', 'taken']));
  });

  it('are answered only after a raid succeeds, at full drive, when help can come within the limit', () => {
    expect(answered.length).toBeGreaterThanOrEqual(2);
    for (const r of answered) {
      const d = r.response!;
      expect(r.outcome).toBe('taken');
      expect(d.squadron.taskGroup && !d.squadron.homeGuard).toBe(true);
      expect(d.depart).toBeCloseTo(r.jd + DISPATCH_DAYS, 9);
      expect(d.arrive - r.jd).toBeLessThanOrEqual(MAX_RESPONSE_DAYS);
      const days = flightSeconds(rangeKm(d.from, r.port, d.depart), RESPONSE_DRIVE) / DAY;
      expect(d.arrive - d.depart).toBeCloseTo(days, 6);
    }
    // Psyche Deep is two months from any navy: nobody comes.
    const psyche = log.raids.filter((r) => r.port === 'psyche-deep' && r.outcome === 'taken');
    expect(psyche.some((r) => r.unanswered === 'too far')).toBe(true);
  });

  it('fly the answering task group on the map, and give it back to its timetable afterwards', () => {
    for (const r of answered) {
      const d = r.response!;
      const s = d.squadron;
      const out = log.schedule.status(s, (d.depart + d.arrive) / 2);
      expect(out.kind).toBe('transit');
      if (out.kind === 'transit') expect([out.leg.sortie, out.leg.to, out.leg.drive]).toEqual([r.id, r.port, RESPONSE_DRIVE]);
      const there = log.schedule.status(s, d.arrive + 1);
      expect(there.kind === 'port' && there.port).toBe(r.port);
      const home = log.schedule.status(s, d.home + 0.01);
      expect(home.kind === 'port' && home.port).toBe(d.from);
      // Its timetable has nothing for it to miss while it is away.
      expect(new ForceSchedule().status(s, d.home + 0.01)).toMatchObject({ kind: 'port', port: d.from });
    }
  });

  it('see the crew leave before the navy gets there', () => {
    const fled = answered.filter((r) => r.crewLeft !== null);
    expect(fled.length).toBeGreaterThan(0);
    for (const r of fled) {
      expect(r.crewLeft!).toBeLessThan(r.response!.arrive);
      expect(log.lurkers(r.port, r.response!.arrive)).not.toContain(r.crew);
      expect(log.raids.some((x) => x.crew === r.crew && x.jd > r.crewLeft! && x.jd < r.crewLeft! + 60)).toBe(false);
    }
  });

  it('never send a home guard, and keep one answer per port at a time', () => {
    for (const s of SQUADRONS.filter((x) => x.homeGuard))
      expect(answered.some((r) => r.response!.squadron === s)).toBe(false);
    const sorted = [...answered].sort((a, b) => a.jd - b.jd);
    for (const [i, r] of sorted.entries())
      for (const other of sorted.slice(i + 1))
        if (other.port === r.port) expect(other.jd).toBeGreaterThan(r.response!.leave);
  });

  it('have the Tacks working Rheasilvia as new careers start, and the Earth Navy on its way', () => {
    expect(log.lurkers('rheasilvia', DEC_2026)).toContain(squadron('raiders-tacks'));
    const status = log.schedule.status(squadron('en-reserve'), DEC_2026);
    expect(status.kind === 'transit' && status.leg.to).toBe('rheasilvia');
  });
});

describe('a captain on patrol', () => {
  it('lets the guards see the crew coming, which can turn a raid', () => {
    const plain = new RaidLog().through(JUN_2027);
    const target = plain.raids.find((r) => r.port === 'occator' && r.outcome !== 'deterred')!;
    const duty = { port: target.port, from: target.jd - 2, until: target.jd + 2 };
    const watched = new RaidLog(new ForceSchedule(), { ...NO_EFFECTS, duties: [duty] }).through(JUN_2027);
    const same = watched.raids.find((r) => r.id === target.id)!;
    expect(same.withPlayer).toBe(true);
    expect(same.defence).toBeGreaterThan(target.defence);
    // Raids before the watch are untouched.
    expect(shape(watched.raids.filter((r) => r.jd < duty.from))).toEqual(shape(plain.raids.filter((r) => r.jd < duty.from)));
  });

  it('who drives a crew off sends it home for the rest of its stay', () => {
    const tacks = squadron('raiders-tacks');
    const plain = new RaidLog().through(JUN_2027);
    const first = plain.raids.find((r) => r.crew === tacks && r.jd > DEC_2026 - 40)!;
    const at = first.jd + 0.5;
    const log = new RaidLog(new ForceSchedule(), {
      relations: initialRelations(),
      duties: [],
      scattered: [{ crew: tacks.id, at }],
    }).through(JUN_2027);
    expect(log.lurkers(first.port, at + 0.01)).not.toContain(tacks);
    const status = log.schedule.status(tacks, at + 1);
    expect(status.kind === 'transit' && status.leg.to).toBe(tacks.base);
    const stay = plain.raids.filter((r) => r.crew === tacks && r.jd > at && r.jd < at + 100).length;
    expect(stay).toBeGreaterThan(0);
    expect(log.raids.filter((r) => r.crew === tacks && r.jd > at && r.jd < at + 100).length).toBe(0);
  });
});
