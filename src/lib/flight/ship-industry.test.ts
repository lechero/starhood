import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { AU_KM } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { flightSeconds } from '../world/forces';
import {
  battleKit,
  beltFields,
  bill,
  cancel,
  capacity,
  expend,
  fieldCount,
  fieldOf,
  fieldPosition,
  fieldStatus,
  haul,
  industrySchema,
  launch,
  launchIssue,
  left,
  lift,
  materialIds,
  nextTier,
  openIndustry,
  order,
  orderIssue,
  pace,
  prospectPicture,
  quoteRun,
  ready,
  recipes,
  room,
  runSeconds,
  setRepeat,
  settle,
  sortieFix,
  stock,
  stored,
  validIndustry,
  type Field,
  type Industry,
} from './ship-industry';

const epoch = 2461400.5;
const earth: Vec3 = [AU_KM, 0, 0];
const fields = beltFields(epoch);
const rich = (min = 1) => fields.find((f) => f.deposits.length >= min)!;
const barren = () => fields.find((f) => !f.deposits.length);
// Bunkers that can pay for anything. They are over their capacity, which
// only stops more ore coming in.
const flush = (s: Industry): Industry => ({
  ...s,
  stores: { ice: 5000, basalt: 5000, hydrate: 5000, metal: 5000, pgm: 5000 },
});
// Empty bunkers with room for a whole deposit.
const roomy = (s: Industry): Industry => ({
  ...s,
  stores: { ice: 0, basalt: 0, hydrate: 0, metal: 0, pgm: 0 },
  tiers: { ...s.tiers, bunkers: 3 },
});
// Fly a scout out and settle past its survey, so the field is known.
function surveyed(s: Industry, field: Field, at = 0) {
  const away = launch(s, { craft: 'scout', field: field.index }, epoch, at, earth);
  const run = away.sorties.at(-1)!;
  return settle(away, epoch, run.depart + 2 * run.leg + run.work, true);
}

describe('the belt', () => {
  it('charts the same fields for the same flight, and others for another', () => {
    expect(beltFields(epoch)).toBe(fields);
    expect(fields).toHaveLength(fieldCount);
    const other = beltFields(epoch + 400);
    expect(other.map((f) => f.kind + f.orbit.a.toFixed(4))).not.toEqual(
      fields.map((f) => f.kind + f.orbit.a.toFixed(4)),
    );
    // Charting another belt must not have disturbed this one.
    expect(beltFields(epoch).map((f) => f.orbit.a)).toEqual(fields.map((f) => f.orbit.a));
  });

  it('keeps every field inside the main belt', () => {
    for (const field of fields) {
      expect(field.orbit.a).toBeGreaterThanOrEqual(2.15);
      expect(field.orbit.a).toBeLessThanOrEqual(3.2);
      const [x, y, z] = fieldPosition(field, epoch, 86400 * 100);
      const au = Math.hypot(x, y, z) / AU_KM;
      expect(au).toBeGreaterThan(1.8);
      expect(au).toBeLessThan(3.7);
    }
  });

  it('holds some of every material and leaves some fields barren, whatever the flight', () => {
    for (const start of [epoch, epoch + 1, epoch + 37, epoch + 1234, 2462000.5, 2463111.25]) {
      const belt = beltFields(start);
      for (const material of materialIds)
        expect(belt.some((f) => f.deposits.some((d) => d.material === material))).toBe(true);
      expect(belt.every((f) => f.deposits.length <= 3)).toBe(true);
      for (const d of belt.flatMap((f) => f.deposits)) {
        expect(d.kg % 50).toBe(0);
        expect(d.kg).toBeGreaterThan(0);
        expect(d.grade).toBeGreaterThanOrEqual(0.4);
        expect(d.grade).toBeLessThanOrEqual(1);
      }
    }
    expect(barren()).toBeDefined();
  });

  it('flies its craft on the planner’s own timetable', () => {
    for (const km of [500, 40_000, 900_000, 1_000_000, 3e7, 4e8])
      for (const drive of [1, 2, 3, 5]) expect(runSeconds(km, drive)).toBe(flightSeconds(km, drive));
  });
});

describe('prospecting', () => {
  it('will not send a harvester before a scout has been', () => {
    const s = openIndustry();
    const field = rich();
    expect(launchIssue(s, field, 'harvester', 0)).toBe('Scout this field first');
    expect(launch(s, { craft: 'harvester', field: field.index, deposit: 0 }, epoch, 0, earth)).toBe(s);
    expect(launchIssue(s, field, 'scout')).toBeUndefined();
  });

  it('reports a field once the survey is done, before the scout is home', () => {
    const field = rich();
    const away = launch(openIndustry(), { craft: 'scout', field: field.index }, epoch, 0, earth);
    const run = away.sorties[0];
    expect(ready(away, 'scout')).toBe(0);
    expect(fieldStatus(away, field)).toBe('scouting');
    expect(launchIssue(away, fields[(field.index + 1) % fieldCount], 'scout')).toBe('Scout is away');

    const flying = settle(away, epoch, run.leg - 1);
    expect(fieldStatus(flying, field)).toBe('scouting');
    const done = settle(flying, epoch, run.leg + run.work + 1);
    expect(fieldStatus(done, field)).toBe('found');
    expect(ready(done, 'scout')).toBe(0);
    const home = settle(done, epoch, 2 * run.leg + run.work);
    expect(ready(home, 'scout')).toBe(1);
    expect(home.log[0].text).toContain('back aboard');
    expect(launchIssue(home, field, 'scout')).toBe('Already surveyed');
  });

  it('finds nothing in a barren field, and sends no harvester there', () => {
    const field = barren()!;
    const s = surveyed(openIndustry(), field);
    expect(fieldStatus(s, field)).toBe('barren');
    expect(launchIssue(s, field, 'harvester', 0)).toBe('Nothing found here');
    expect(s.log.some((row) => row.text.includes('nothing worth a run'))).toBe(true);
  });

  it('brings a lift of ore home, less the waste of a lean grade', () => {
    const field = rich();
    const known = surveyed(openIndustry(), field);
    const load = haul(known, field, 0);
    const { material, kg, grade } = field.deposits[0];
    expect(load).toBe(Math.min(kg, Math.round(lift(known) * grade)));
    const before = known.stores[material];
    const at = known.at;
    const away = launch(known, { craft: 'harvester', field: field.index, deposit: 0 }, epoch, at, earth);
    expect(left(away, field, 0)).toBe(kg - load);
    expect(room(away)).toBe(capacity(away) - stored(away) - load);
    expect(fieldStatus(away, field)).toBe('working');
    const run = away.sorties[0];
    const nearly = settle(away, epoch, at + 2 * run.leg + run.work - 1);
    expect(nearly.stores[material]).toBe(before);
    const home = settle(nearly, epoch, at + 2 * run.leg + run.work);
    expect(home.stores[material]).toBe(before + load);
    expect(home.sorties).toHaveLength(0);
    expect(ready(home, 'harvester')).toBe(1);
  });

  it('works a deposit out on a standing order, however far the clock jumps', () => {
    const field = rich();
    const known = roomy(surveyed(openIndustry(), field));
    const { material, kg } = field.deposits[0];
    const away = launch(
      known,
      { craft: 'harvester', field: field.index, deposit: 0, repeat: true },
      epoch,
      known.at,
      earth,
    );
    const run = away.sorties[0];
    // One jump of ten years, and the same time lived a day at a time.
    const far = known.at + 86400 * 3650;
    const jumped = settle(away, epoch, far);
    let stepped = away;
    for (let t = known.at; t < far; t += 86400 * 5) stepped = settle(stepped, epoch, Math.min(far, t + 86400 * 5));
    expect(jumped.stores[material]).toBe(kg);
    expect(stepped.stores[material]).toBe(kg);
    expect(left(jumped, field, 0)).toBe(0);
    expect(fieldStatus(jumped, field)).toBe(field.deposits.length > 1 ? 'found' : 'spent');
    expect(jumped.sorties).toHaveLength(0);
    expect(jumped.log[0].text).toContain('worked out');
    expect(run.repeat).toBe(true);
    expect(setRepeat(away, 0, false).sorties[0].repeat).toBeUndefined();
    // Without the standing order she makes the one run.
    const once = settle(setRepeat(away, 0, false), epoch, far);
    expect(once.stores[material]).toBe(haul(known, field, 0));
  });

  it('keeps room in the bunkers for ore on its way', () => {
    const field = rich();
    const known = surveyed(openIndustry(), field);
    const full = {
      ...known,
      stores: { ...known.stores, basalt: capacity(known) - stored(known) + known.stores.basalt },
    };
    expect(room(full)).toBe(0);
    expect(launchIssue(full, field, 'harvester', 0)).toBe('Bunkers full');
    expect(stock(full, 'ice', 50)).toBe(full);
    expect(stock(known, 'ice', 50).stores.ice).toBe(known.stores.ice + 50);
  });

  it('places a craft between Aurora and the field', () => {
    const field = rich();
    const away = launch(openIndustry(), { craft: 'scout', field: field.index }, epoch, 0, earth);
    const run = away.sorties[0];
    const quote = quoteRun(openIndustry(), field, 'scout', epoch, 0, earth);
    expect(run.leg).toBe(quote.leg);
    expect(quote.total).toBe(2 * quote.leg + quote.work);
    const meet = fieldPosition(field, epoch, run.leg);
    expect(sortieFix(run, field, epoch, 0, earth).position).toEqual(earth);
    const mid = sortieFix(run, field, epoch, run.leg / 2, earth);
    expect(mid.phase).toBe('outbound');
    expect(mid.position[0]).toBeCloseTo((earth[0] + meet[0]) / 2, 3);
    expect(sortieFix(run, field, epoch, run.leg + 1, earth).phase).toBe('working');
    // She comes home to wherever Aurora is by then.
    const mars: Vec3 = [0, 1.5 * AU_KM, 0];
    const back = sortieFix(run, field, epoch, 2 * run.leg + run.work, mars);
    expect(back.phase).toBe('inbound');
    expect(back.position).toEqual(mars);
    expect(back.home).toBe(0);

    const picture = prospectPicture(away, epoch, run.leg / 2, earth);
    expect(picture.fields).toHaveLength(fieldCount);
    expect(picture.fields[field.index]).toMatchObject({ id: 'field/' + field.index, status: 'scouting' });
    expect(picture.craft).toEqual([expect.objectContaining({ craft: 'scout', label: 'Scout · Outbound' })]);
    expect(fieldOf('field/' + field.index)).toBe(field.index);
    expect(fieldOf('field/99')).toBeUndefined();
    expect(fieldOf('fleet/3')).toBeUndefined();
  });

  it('shortens the run when Aurora lies in the belt', () => {
    const field = rich();
    const near = fieldPosition(field, epoch, 0).map((x) => x * 0.98) as Vec3;
    const s = openIndustry();
    expect(quoteRun(s, field, 'harvester', epoch, 0, near).leg).toBeLessThan(
      quoteRun(s, field, 'harvester', epoch, 0, earth).leg / 4,
    );
    const fast = { ...s, tiers: { ...s.tiers, drives: 2 } };
    expect(quoteRun(fast, field, 'harvester', epoch, 0, earth).leg).toBeLessThan(
      quoteRun(s, field, 'harvester', epoch, 0, earth).leg,
    );
  });
});

describe('fabrication', () => {
  it('pays for a job when it is ordered and gives it to a free bay', () => {
    const s = openIndustry();
    const next = order(s, 'missiles');
    expect(next.stores.metal).toBe(s.stores.metal - 40);
    expect(next.stores.basalt).toBe(s.stores.basalt - 10);
    expect(next.stores.hydrate).toBe(s.stores.hydrate - 20);
    expect(next.queue).toEqual([]);
    expect(next.bays[0]).toEqual({ recipe: 'missiles', left: 3 * 3600, total: 3 * 3600 });
    expect(next.bays[1]).toBeNull();
  });

  it('strikes the rounds below when the job is done', () => {
    const s = order(openIndustry(), 'missiles');
    const half = settle(s, epoch, 1.5 * 3600);
    expect(half.bays[0]!.left).toBeCloseTo(1.5 * 3600);
    expect(half.magazine.missiles).toBe(96);
    const done = settle(half, epoch, 3 * 3600);
    expect(done.magazine.missiles).toBe(108);
    expect(done.bays[0]).toBeNull();
    expect(done.log[0]).toEqual({ at: 3 * 3600, text: 'Missile reload struck below' });
  });

  it('stands idle while its circuit is dark', () => {
    const s = order(openIndustry(), 'missiles');
    const dark = settle(s, epoch, 10 * 3600, false);
    expect(dark.at).toBe(10 * 3600);
    expect(dark.bays[0]!.left).toBe(3 * 3600);
    const lit = settle(dark, epoch, 13 * 3600, true);
    expect(lit.magazine.missiles).toBe(108);
  });

  it('works the queue through every bay, a jump or a step at a time', () => {
    let s = flush(openIndustry());
    for (const id of ['missiles', 'torpedoes', 'scout', 'missiles', 'bunkers', 'tooling'] as const) s = order(s, id);
    expect(s.bays.map((b) => b?.recipe)).toEqual(['missiles', 'torpedoes']);
    expect(s.queue).toEqual(['scout', 'missiles', 'bunkers', 'tooling']);
    const jumped = settle(s, epoch, 86400 * 30);
    let stepped = s;
    for (let t = 600; t <= 86400 * 30; t += 600) stepped = settle(stepped, epoch, t);
    for (const done of [jumped, stepped]) {
      expect(done.queue).toEqual([]);
      expect(done.bays).toEqual([null, null]);
      expect(done.magazine).toEqual({ missiles: 120, torpedoes: 50 });
      expect(done.craft.scout).toBe(2);
      expect(done.tiers).toMatchObject({ bunkers: 1, tooling: 1 });
    }
    expect(stepped.log.map((row) => row.text)).toEqual(jumped.log.map((row) => row.text));
    jumped.log.forEach((row, i) => expect(stepped.log[i].at).toBeCloseTo(row.at, 3));
  });

  it('charges more for each tier of a refit, and refunds the dearest', () => {
    const s = flush(openIndustry());
    expect(bill(s, 'bunkers')).toEqual({ cost: { basalt: 140, metal: 80 }, seconds: 12 * 3600 });
    const one = order(s, 'bunkers');
    expect(nextTier(one, 'bunkers')).toBe(2);
    expect(bill(one, 'bunkers').cost).toEqual({ basalt: 280, metal: 160 });
    const three = order(order(order(one, 'frames'), 'bunkers'), 'bunkers');
    expect(three.stores.basalt).toBe(5000 - 140 - 60 - 280 - 420);
    expect(orderIssue(three, 'bunkers')).toBe('Fully fitted');
    expect(three.queue).toEqual(['bunkers', 'bunkers']);
    const back = cancel(three, 1);
    expect(back.queue).toEqual(['bunkers']);
    expect(back.stores.basalt).toBe(5000 - 140 - 60 - 280);
    // The second tier takes twice as long in the bay as the first.
    const built = settle(three, epoch, 86400 * 10);
    expect(built.tiers.bunkers).toBe(3);
    expect(capacity(built)).toBe(capacity(s) + 3000);
    expect(capacity(settle(order(openIndustry(), 'bunkers'), epoch, 86400))).toBe(3000);
    // Each tier takes as many times longer in the bay as it costs more.
    const second = order(settle(one, epoch, 12 * 3600), 'bunkers');
    expect(second.bays[0]).toMatchObject({ recipe: 'bunkers', total: 24 * 3600 });
  });

  it('works faster with better tooling', () => {
    const s = flush(openIndustry());
    const tooled = { ...s, tiers: { ...s.tiers, tooling: 2 } };
    expect(pace(tooled)).toBe(1.5);
    const done = settle(order(tooled, 'missiles'), epoch, 2 * 3600);
    expect(done.magazine.missiles).toBe(108);
  });

  it('builds craft and bays only up to their limits', () => {
    let s = flush(openIndustry());
    s = order(order(s, 'scout'), 'scout');
    expect(orderIssue(s, 'scout')).toBe('No berth for another');
    s = order(order(s, 'fabricator'), 'fabricator');
    expect(orderIssue(s, 'fabricator')).toBe('No room for another bay');
    const done = settle(s, epoch, 86400 * 30);
    expect(done.craft.scout).toBe(3);
    expect(done.bays).toHaveLength(4);
    expect(orderIssue(done, 'scout')).toBe('No berth for another');
  });

  it('refuses what the bunkers cannot pay for, and a full magazine', () => {
    const s = openIndustry();
    expect(orderIssue(s, 'torpedoes')).toBe('Short of platinum group');
    expect(order(s, 'torpedoes')).toBe(s);
    const full = { ...flush(s), magazine: { missiles: 120, torpedoes: 60 } };
    expect(orderIssue(full, 'missiles')).toBe('Magazines full');
    expect(orderIssue({ ...flush(s), magazine: { missiles: 109, torpedoes: 60 } }, 'missiles')).toBeUndefined();
    let queued = flush(s);
    for (let i = 0; i < 12; i++) queued = order(queued, i % 2 ? 'missiles' : 'torpedoes');
    expect(queued.queue.length + queued.bays.filter(Boolean).length).toBeLessThanOrEqual(10);
  });

  it('arms a battle from the magazines', () => {
    const s = openIndustry();
    expect(battleKit(s)).toEqual({ Missiles: 12, Torpedoes: 6, reach: 1 });
    const fitted = { ...s, tiers: { ...s.tiers, racks: 2, sensors: 1 } };
    expect(battleKit(fitted)).toEqual({ Missiles: 20, Torpedoes: 10, reach: 1.15 });
    const low = { ...s, magazine: { missiles: 5, torpedoes: 0 } };
    expect(battleKit(low)).toMatchObject({ Missiles: 5, Torpedoes: 0 });
    expect(expend(low, 'missiles').magazine.missiles).toBe(4);
    expect(expend(low, 'torpedoes')).toBe(low);
  });
});

describe('the save', () => {
  it('reads back what it wrote, mid-flight and mid-job', () => {
    const field = rich();
    let s = surveyed(order(openIndustry(), 'missiles'), field);
    s = launch(s, { craft: 'harvester', field: field.index, deposit: 0, repeat: true }, epoch, s.at, earth);
    const read = v.parse(industrySchema, JSON.parse(JSON.stringify(s)));
    expect(read).toEqual(s);
    expect(validIndustry(read, epoch)).toBe(true);
    for (const id of Object.keys(recipes)) expect(recipes[id as keyof typeof recipes].hours).toBeGreaterThan(0);
  });

  it('rejects craft it does not own and deposits that are not there', () => {
    const field = rich();
    const away = launch(openIndustry(), { craft: 'scout', field: field.index }, epoch, 0, earth);
    const twice = { ...away, sorties: [...away.sorties, ...away.sorties] };
    expect(v.safeParse(industrySchema, twice).success).toBe(false);
    expect(v.safeParse(industrySchema, { ...away, bays: [] }).success).toBe(false);
    const empty = barren()!;
    expect(validIndustry({ ...away, taken: { [empty.index + '/0']: 50 } }, epoch)).toBe(false);
    expect(validIndustry(away, epoch)).toBe(true);
  });
});
