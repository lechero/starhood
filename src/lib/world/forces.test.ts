import { describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { jdFromIso } from '../astro/time';
import { planCourse, sampleCourse } from '../flight/navigation';
import { passiveRange } from '../flight/sensors';
import { FACTIONS, initialRelations } from './factions';
import { CYCLE_ANCHOR_JD, ForceSchedule, SQUADRONS, SQUADRON_BY_ID, forcesOf, squadronQuiet, type LegRun } from './forces';
import { PORT_IDS } from './ports';
import { SecurityMap } from './security';
import { livingSol } from './system';
import { PLAYER_SIGNAL, Watch, legOrder, plottable } from './watch';

const DEC_2026 = jdFromIso('2026-12-18T00:00:00Z');
const squadron = (id: string) => SQUADRON_BY_ID.get(id)!;
const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('order of battle', () => {
  it('fields 47 lawful ships and 12 raiders', () => {
    const lawful = SQUADRONS.filter((s) => !s.dark).reduce((n, s) => n + s.ships.length, 0);
    const raiders = SQUADRONS.filter((s) => s.dark).reduce((n, s) => n + s.ships.length, 0);
    expect([lawful, raiders]).toEqual([47, 12]);
    expect(forcesOf('earth-accord').map((f) => [f.name, f.ships])).toEqual([
      ['Earth Navy', 9],
      ['Orbital Guard', 6],
    ]);
  });

  it('runs dark only for outlaws, and gives every government a task group at home', () => {
    for (const s of SQUADRONS) expect(!!s.dark).toBe(FACTIONS[s.faction].kind === 'outlaws');
    for (const id of ['earth-accord', 'mars-commonwealth'] as const)
      expect(SQUADRONS.some((s) => s.faction === id && s.taskGroup && !s.itinerary && s.base === FACTIONS[id].home)).toBe(true);
  });

  it('flies closed loops that start and end at the base', () => {
    for (const s of SQUADRONS) {
      const it = s.itinerary;
      if (!it) continue;
      expect(it.legs[0]).toMatchObject({ from: s.base, day: 0 });
      expect(it.legs.at(-1)!.to).toBe(s.base);
      it.legs.forEach((leg, i) => {
        expect(PORT_IDS).toContain(leg.to);
        expect(leg.from).not.toBe(leg.to);
        if (i) expect(leg.from).toBe(it.legs[i - 1].to);
        if (i) expect(leg.day).toBeGreaterThan(it.legs[i - 1].day);
        expect(leg.day).toBeLessThan(it.period);
      });
    }
  });
});

describe('the timetable', () => {
  const schedule = new ForceSchedule();

  it('has every leg arrive at least a day before the next one leaves, for 20 years', () => {
    let legs = 0;
    for (const s of SQUADRONS) {
      const it = s.itinerary;
      if (!it) continue;
      const cycles = Math.ceil((20 * 365.25) / it.period);
      for (let cycle = 0; cycle < cycles; cycle++)
        for (let i = 0; i < it.legs.length; i++) {
          const leg = schedule.run(s, cycle, i);
          const next = schedule.run(s, cycle, i + 1);
          expect(next.depart - leg.arrive, leg.key).toBeGreaterThan(1);
          legs++;
        }
    }
    expect(legs).toBeGreaterThan(300);
  });

  it('is closed form: a jump of months lands where walking day by day does', () => {
    const walked = new ForceSchedule();
    for (let jd = DEC_2026; jd < DEC_2026 + 180; jd += 1) walked.presence(jd);
    const jumped = new ForceSchedule();
    const target = DEC_2026 + 180.37;
    for (const s of SQUADRONS) expect(jumped.status(s, target)).toEqual(walked.status(s, target));
  });

  it('keeps a Mars picket at Ceres and the home fleets at home, every day for ten years', () => {
    for (let jd = CYCLE_ANCHOR_JD; jd < CYCLE_ANCHOR_JD + 3653; jd += 1) {
      const presence = schedule.presence(jd);
      expect(presence.get('occator')!.some((s) => s.id.startsWith('mn-picket')), `Ceres at ${jd}`).toBe(true);
      expect(presence.get('highport')).toContain(squadron('en-home'));
      expect(presence.get('phobos-yard')).toContain(squadron('mn-home'));
    }
  });

  it('lists what is due at a port, soonest first', () => {
    const due = schedule.due('highport', DEC_2026, 40);
    expect(due.length).toBeGreaterThan(0);
    const times = due.map((d) => d.at);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(due.some((d) => d.leg.squadron.id === 'en-inner' && d.kind === 'leaves')).toBe(true);
  });
});

describe('security follows the ships', () => {
  const map = new SecurityMap();
  const relations = initialRelations();
  const schedule = map.schedule;
  const inner = squadron('en-inner');

  it('is high at Ishtar while the Inner Patrol calls, and medium again once it leaves', () => {
    const leg = schedule.run(inner, schedule.legAt(inner, DEC_2026)!.cycle + 1, 0);
    expect(leg.to).toBe('ishtar');
    const visiting = map.at(leg.arrive + 1, relations).find((s) => s.port === 'ishtar')!;
    expect(visiting).toMatchObject({ level: 'high', guards: 3, responder: { squadron: inner.name, days: 0 } });
    expect(visiting.present).toContain(inner);
    const after = map.at(leg.depart + 60, relations).find((s) => s.port === 'ishtar')!;
    expect(after.level).toBe('medium');
    expect(after.responder!.days).toBeGreaterThan(1);
  });

  it('never counts raiders as guards or lists them as present', () => {
    for (let jd = DEC_2026; jd < DEC_2026 + 400; jd += 10)
      for (const s of map.at(jd, relations)) expect(s.present.some((p) => p.dark)).toBe(false);
    expect(map.at(DEC_2026, relations).find((s) => s.port === 'pallas-freehold')!.guards).toBe(0);
  });
});

describe('levels of detail', () => {
  const schedule = new ForceSchedule();
  const plotted = SQUADRONS.filter((s) => s.itinerary && !s.dark);

  // One solve per moving lawful squadron: the next leg each one starts after 18 December 2026.
  const legs: LegRun[] = plotted.map((s) => {
    const now = schedule.legAt(s, DEC_2026)!;
    return schedule.run(s, now.cycle, now.index + 1);
  });

  it(
    'flies each leg with the planner, within fuel, at the times the timetable gives',
    () => {
      for (const leg of legs) {
        expect(plottable(leg)).toBe(true);
        const course = planCourse(livingSol, legOrder(leg));
        const span = (leg.arrive - leg.depart) * DAY;
        expect(course.departure).toBe(0);
        // Station orbits move the endpoints a few thousand km on lanes of millions.
        expect(Math.abs(course.arrival - span) / span, leg.key).toBeLessThan(2e-3);
        expect(course.fuelUsed).toBeLessThan(course.startFuel);
        // The far level's straight line stays close to the planner's path.
        const trip = distance(leg.start, leg.end);
        let worst = 0;
        for (let k = 1; k < 20; k++) {
          const t = (span * k) / 20;
          const far = ForceSchedule.proxyKm(leg, leg.depart + t / DAY);
          worst = Math.max(worst, distance(far, sampleCourse(course, t).position) / trip);
        }
        // Measured 0.5–4.8% on these lanes (19 Dec 2026); the plan allows up to 12% to and from Mercury.
        expect(worst, leg.key).toBeLessThan(0.08);
      }
    },
    60_000,
  );

  it('flies a leg by the planner near a captain at the Moon, and the belt by the timetable', () => {
    const watch = new Watch(schedule);
    const inner = squadron('en-inner');
    const leg = schedule.run(inner, schedule.legAt(inner, DEC_2026)!.cycle + 1, 0);
    const moon = (jd: number) => watch.bodyKm('moon', jd);
    // Half a day before it leaves Earth, the Inner Patrol's leg is already near.
    expect(watch.nearLegs(leg.depart - 0.5, moon).map((l) => l.key)).toEqual([leg.key]);
    // Two days out it is past the Moon's bubble, and nothing else comes close.
    expect(watch.nearLegs(leg.depart + 3, moon)).toEqual([]);
  });
});

describe('transponders and dark ships', () => {
  const watch = new Watch();
  const corvids = squadron('raiders-corvids');

  it('shows every lawful squadron by transponder, and no raider to a captain at the Moon', () => {
    for (let jd = DEC_2026; jd < DEC_2026 + 300; jd += 7) {
      const tracks = watch.tracks(jd);
      const moon = { id: PLAYER_SIGNAL, position: watch.bodyKm('moon', jd), burn: 0, pulse: null };
      const seen = watch.sightings(tracks, [moon], jd);
      for (const s of SQUADRONS) expect(seen.get(s.id)).toBe(s.dark ? undefined : 'Transponder');
    }
  });

  it('hears a dark crew that coasts within its quiet range, or burns within its passive range', () => {
    const jd = DEC_2026;
    const tracks = watch.tracks(jd);
    const raider = tracks.find((t) => t.squadron === corvids)!;
    const near = (km: number) => ({ id: PLAYER_SIGNAL, position: [raider.position[0] + km, raider.position[1], raider.position[2]] as [number, number, number], burn: 0, pulse: null });
    const coasting = tracks.map((t) => (t === raider ? { ...t, burn: 0 } : t));
    expect(watch.sightings(coasting, [near(squadronQuiet(corvids) * 0.9)], jd).get(corvids.id)).toBe('Passive');
    expect(watch.sightings(coasting, [near(squadronQuiet(corvids) * 1.1)], jd).get(corvids.id)).toBeUndefined();
    const burning = tracks.map((t) => (t === raider ? { ...t, burn: 2 } : t));
    expect(watch.sightings(burning, [near(passiveRange(2) * 0.9)], jd).get(corvids.id)).toBe('Engine');
  });
});
