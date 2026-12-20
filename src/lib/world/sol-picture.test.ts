import { describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { jdFromIso } from '../astro/time';
import { passiveRange, type Signal } from '../flight/sensors';
import { LENT_TANK_KG, berthAt, berthStates } from './bridge';
import { newCareer } from './career';
import { SQUADRONS, SQUADRON_BY_ID, squadronQuiet } from './forces';
import { PORTS } from './ports';
import { SolPicture } from './sol-picture';
import { LentPlace, lentCourse, lentKm, tripOf, lentOrder } from './lent-ship';
import { planCourse } from '../flight/navigation';
import { livingSol } from './system';
import { PLAYER_SIGNAL, Watch } from './watch';

const DEC_2026 = jdFromIso('2026-12-18T00:00:00Z');
const squadron = (id: string) => SQUADRON_BY_ID.get(id)!;
const lentAt = (position: Vec3): Signal => ({ id: PLAYER_SIGNAL, position, burn: 0, pulse: null });
const offset = (p: Vec3, km: number): Vec3 => [p[0] + km, p[1], p[2]];

/** The first date on or after `from`, in steps of `step` days, when the squadron is under way. */
function underWay(picture: SolPicture, id: string, from = DEC_2026, step = 0.25) {
  for (let jd = from; jd < from + 120; jd += step) {
    const t = picture.picture(jd).tracks.find((x) => x.squadron.id === id)!;
    if (t.status.kind === 'transit' && jd - t.status.leg.depart > 0.05 && t.status.leg.arrive - jd > 0.05) return { jd, t };
  }
  throw new Error(`${id} never sails`);
}

describe('contacts around the lent ship', () => {
  it('names a lawful squadron under way by transponder, with where it is bound and how fast it goes', () => {
    // Without a worker the planner flies nothing: every leg keeps its straight-line estimate.
    const picture = new SolPicture(() => []);
    const { jd, t } = underWay(picture, 'en-inner');
    const leg = t.status.kind === 'transit' ? t.status.leg : null!;
    const contacts = picture.contactsAround(jd, lentAt(offset(t.position, 100_000)));
    const inner = contacts.find((c) => c.id === 'en-inner')!;
    expect(inner).toMatchObject({
      name: squadron('en-inner').name,
      faction: 'earth-accord',
      seen: 'Transponder',
      docked: null,
      bound: { from: leg.from, to: leg.to, arrive: leg.arrive },
      duty: squadron('en-inner').duty,
    });
    expect(inner.hulls).toHaveLength(squadron('en-inner').ships.length);
    expect(inner.distanceKm).toBeCloseTo(100_000, 3);
    const span = (leg.arrive - leg.depart) * DAY;
    // Julian dates near 2.46 million keep about 40 µs: a minute-wide difference is good to 1e-4 km/s.
    for (let k = 0; k < 3; k++) expect(inner.velocity[k]).toBeCloseTo((leg.end[k] - leg.start[k]) / span, 4);
  });

  it('lists nearest first, and nothing past the range asked', () => {
    const picture = new SolPicture(() => []);
    const jd = DEC_2026;
    const earth = picture.watch.bodyKm('earth', jd);
    const contacts = picture.contactsAround(jd, lentAt(earth));
    expect(contacts.length).toBeGreaterThan(0);
    for (let i = 1; i < contacts.length; i++) expect(contacts[i].distanceKm).toBeGreaterThanOrEqual(contacts[i - 1].distanceKm);
    expect(contacts.every((c) => c.distanceKm <= 15_000_000)).toBe(true);
    const close = picture.contactsAround(jd, lentAt(earth), 1000);
    expect(close.every((c) => c.distanceKm <= 1000)).toBe(true);
  });

  it('hears a dark crew only inside its signature range, and then only as an unknown contact', () => {
    const picture = new SolPicture(() => []);
    const corvids = squadron('raiders-corvids');
    const jd = DEC_2026;
    const raider = picture.picture(jd).tracks.find((x) => x.squadron === corvids)!;
    const reach = raider.burn > 0 ? passiveRange(raider.burn) : squadronQuiet(corvids);
    const heard = picture.contactsAround(jd, lentAt(offset(raider.position, reach * 0.9))).find((c) => c.id === corvids.id)!;
    expect(heard).toMatchObject({
      name: 'Unknown contact',
      faction: null,
      hulls: [],
      docked: null,
      bound: null,
      duty: null,
    });
    expect(['Passive', 'Engine']).toContain(heard.seen);
    const quiet = picture.contactsAround(jd, lentAt(offset(raider.position, reach * 1.1)));
    expect(quiet.some((c) => c.id === corvids.id)).toBe(false);
  });

  it('matches the Living Sol map: whatever the lent ship lists, the map with the lent ship aboard shows', () => {
    for (let jd = DEC_2026; jd < DEC_2026 + 60; jd += 5) {
      const watch = new Watch();
      // Off each dark crew in turn, so some are heard and some are not.
      for (const dark of SQUADRONS.filter((s) => s.dark)) {
        const raider = watch.track(dark, jd);
        const here = offset(raider.position, 400_000);
        const map = new SolPicture(() => [here]);
        const seen = map.picture(jd).seen;
        for (const c of new SolPicture(() => []).contactsAround(jd, lentAt(here))) expect(seen.get(c.id), c.id).toBe(c.seen);
      }
    }
  });

  it('counts every one of the captain’s ships on the map: a crew heard by the lent ship shows though the ship in hand is far', () => {
    const corvids = squadron('raiders-corvids');
    const jd = DEC_2026;
    const raider = new Watch().track(corvids, jd);
    const far = offset(raider.position, 200_000_000);
    const near = offset(raider.position, 1000);
    expect(new SolPicture(() => [far]).picture(jd).seen.has(corvids.id)).toBe(false);
    const both = new SolPicture(() => [far, near]).picture(jd);
    expect(both.seen.has(corvids.id)).toBe(true);
    expect(both.observer).toEqual(far);
    expect(both.observers).toEqual([far, near]);
  });

  it('takes a career’s raids and war, and a second sync of the same career changes nothing', () => {
    const picture = new SolPicture(() => []);
    const career = newCareer(Date.UTC(2026, 11, 20, 12), 'sync');
    picture.syncCareer(career);
    expect(picture.syncCareer(career)).toBe(false);
  });
});

describe('ports and the lent ship, placed', () => {
  it('puts every port’s station beside its body, where the planner berths', () => {
    const jd = DEC_2026;
    const watch = new Watch();
    const states = berthStates(jd);
    expect(states.map((s) => s.port)).toEqual(Object.keys(PORTS));
    for (const s of states) {
      const body = watch.bodyKm(s.body, jd);
      const d = Math.hypot(s.position[0] - body[0], s.position[1] - body[1], s.position[2] - body[2]);
      expect(d, s.port).toBeGreaterThan(0);
      expect(d, s.port).toBeLessThan(200_000);
      expect(Math.hypot(...s.velocity), s.port).toBeGreaterThan(1);
    }
  });

  it('places the lent ship at her berth, then on her course, flying it once per trip', () => {
    const jd = DEC_2026;
    const watch = new Watch();
    const bodyKm = (id: string, at: number) => watch.bodyKm(id, at);
    const place = new LentPlace();
    const berthed = {
      navy: 'earth-accord' as const,
      since: jd,
      fuelKg: LENT_TANK_KG,
      dockedAt: 'highport' as const,
      trip: null,
      epoch: jd,
      arrivalFuelKg: null,
    };
    expect(place.course(berthed)).toBeNull();
    expect(place.km(berthed, jd, bodyKm)).toEqual(watch.bodyKm(berthAt('highport').body, jd));

    const course = planCourse(livingSol, lentOrder('highport', 'shackleton', jd, 0, 1, false, LENT_TANK_KG));
    const flying = { ...berthed, dockedAt: null, trip: tripOf(course, 'highport', 'shackleton'), arrivalFuelKg: 18_000 };
    const flown = place.course(flying)!;
    expect(place.course({ ...flying })).toBe(flown);
    const mid = jd + course.arrival / DAY / 2;
    expect(place.km(flying, mid, bodyKm)).toEqual(lentKm(flying, flown, mid));
    expect(flown.arrival).toBeCloseTo(lentCourse(flying)!.arrival, 6);
  });
});
