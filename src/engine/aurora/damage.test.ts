import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import {
  distribute,
  gridSchema,
  initialGrid,
  integrity,
  maxCasualties,
  maxScars,
  teamNames,
  teamPost,
  type Casualty,
  type Grid,
} from '../../lib/flight/aurora/grid';
import { systems } from '../../lib/flight/aurora/manifest';
import {
  advanceShip,
  assign,
  casualtyName,
  drill,
  fireReach,
  hullContact,
  nearestTeam,
  orderRepair,
  platingOver,
  sectionReport,
  sections,
  shieldCost,
  sites,
  strike,
  teamOn,
  teamReport,
  triage,
  whereabouts,
  type Hit,
} from './damage';
import { plating } from './frames';
import { section } from './profile';
import { approaches } from './shield-run';

const tick = (g: Grid, seconds: number, step = 0.25) => {
  for (let t = 0; t < seconds - 1e-9; t += step) g = advanceShip(g, distribute(g), step);
  return g;
};
const bare = (): Grid => ({ ...initialGrid(), off: [...initialGrid().off, 'shield'], shield: 0 });
const manual = (g: Grid): Grid => ({ ...g, auto: false });
const casualty = (kind: Casualty['kind'], x: number, level: number, id = 1): Casualty => ({
  id,
  kind,
  x,
  y: 0,
  z: plating(x, 0),
  level,
});
const missile = (from: Vec3, roll = 0.5): Hit => ({ weapon: 'Missile', damage: 18, from, roll });

describe('Where a hit lands', () => {
  it('houses every circuit inside the hull and names every frame of it', () => {
    for (const id of systems) {
      const [x, y, z] = sites[id];
      const f = section(x);
      expect(Math.abs(y), id).toBeLessThanOrEqual(f.w);
      expect(z, id).toBeLessThanOrEqual(f.top + 0.01);
      expect(z, id).toBeGreaterThanOrEqual(f.bottom - 0.01);
    }
    expect(sections[0].from).toBe(-118);
    expect(sections.at(-1)!.to).toBe(118);
    for (let i = 1; i < sections.length; i++) expect(sections[i].from).toBe(sections[i - 1].to);
    expect(whereabouts(-100, 0)).toBe('Drive bank');
    expect(whereabouts(-60, 20)).toBe('Reactor hall, port');
    expect(whereabouts(118, -9)).toBe('Bow, starboard');
  });

  it('puts the contact on the plating, on the side the fire came from', () => {
    const bearings: Vec3[] = [
      [400, 60, 40],
      [400, -30, 10],
      [0, 300, 20],
      [0, -300, -60],
      [-300, 10, 80],
      [100, 0, -300],
      [0, 0, 0],
    ];
    for (const from of bearings)
      for (const roll of [0, 0.1, 0.5, 0.9, 0.999]) {
        const { point, normal } = hullContact(from, roll);
        const [x, y, z] = point;
        const f = section(x);
        expect(Math.abs(x)).toBeLessThan(118);
        expect(Math.abs(y)).toBeLessThanOrEqual(f.w + 0.5);
        // Within one step of the upper or the lower skin, or on the chine.
        const skin = Math.min(Math.abs(z - plating(x, y)), Math.abs(z - plating(x, y, true)));
        expect(Math.min(skin, Math.abs(Math.abs(y) - f.w)), String([from, roll])).toBeLessThan(2.5);
        expect(Math.hypot(...normal)).toBeCloseTo(1);
        const outward = from.some(Boolean)
          ? normal[0] * from[0] + normal[1] * from[1] + normal[2] * from[2]
          : normal[2];
        expect(outward).toBeGreaterThan(0);
      }
    // A broadside from port strikes the port side, from below the keel.
    expect(hullContact([0, 300, 0]).point[1]).toBeGreaterThan(15);
    expect(hullContact([0, -300, 0]).point[1]).toBeLessThan(-15);
    expect(hullContact([0, 0, -300]).point[2]).toBeLessThan(-10);
    // The roll moves the aim along the keel.
    expect(hullContact([0, 300, 40], 0.1).point[0]).toBeLessThan(hullContact([0, 300, 40], 0.9).point[0] - 80);
  });
});

describe('A hit on the flagship', () => {
  it('spends the field first and lets less of a torpedo be stopped', () => {
    const g = initialGrid();
    const d = distribute(g);
    const { grid, report } = strike(g, d, missile([0, 300, 40]));
    expect(report.absorbed).toBeCloseTo(18 * 0.56);
    expect(report.through).toBeCloseTo(18 * 0.44);
    expect(grid.shield).toBeCloseTo(100 - report.absorbed * shieldCost);
    expect(report.hull).toBeCloseTo(100 - report.through * 0.75);
    expect(grid.health.armor).toBe(report.hull);
    const torpedo = strike(g, d, { weapon: 'Torpedo', damage: 32, from: [0, 300, 40], roll: 0.5 }).report;
    expect(torpedo.absorbed / 32).toBeLessThan(report.absorbed / 18);
    // A field nearly spent stops only what its charge allows.
    const weak = strike({ ...g, shield: 5 }, distribute({ ...g, shield: 5 }), missile([0, 300, 40]));
    expect(weak.report.absorbed).toBeCloseTo(2);
    expect(weak.grid.shield).toBe(0);
    // An isolated generator stops nothing, and keeps no charge to lose.
    const through = strike(bare(), distribute(bare()), missile([0, 300, 40]));
    expect(through.report.absorbed).toBe(0);
    expect(through.report.hull).toBeCloseTo(100 - 18 * 0.75);
    expect(through.grid.log[0]).toContain('Missile hit • Gun deck, port');
  });

  it('hurts the circuits behind the plating, most where it struck', () => {
    const g = bare();
    // Low on the port quarter, beside the reactor hall.
    const { grid, report } = strike(g, distribute(g), missile([-60, 300, -40], 0.15));
    expect(report.place).toBe('Reactor hall, port');
    const hit = report.systems.map((s) => s.id);
    expect(hit).toContain('feed');
    expect(hit).toContain('air');
    expect(hit).not.toContain('sensors');
    expect(hit).not.toContain('armor');
    for (const { id, loss } of report.systems) expect(grid.health[id]).toBeCloseTo(100 - loss);
    const gaps = report.systems.map((s) =>
      Math.hypot(...sites[s.id].map((n, i) => (n - report.point[i]) * (i === 2 ? 0.5 : 1))),
    );
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1]);
    for (let i = 1; i < gaps.length; i++)
      expect(report.systems[i].loss).toBeLessThanOrEqual(report.systems[i - 1].loss);
    // Untouched circuits keep no entry, so an undamaged save stays small.
    expect(Object.keys(grid.health).length).toBe(report.systems.length + 1);
  });

  it('starts fires and opens the hull by the roll, and keeps both lists bounded', () => {
    let g = bare();
    let fires = 0,
      breaches = 0;
    for (let i = 0; i < 60; i++) {
      const roll = (0.137 + i * 0.618034) % 1;
      const { grid, report } = strike({ ...g, health: {} }, distribute({ ...g, health: {} }), {
        weapon: i % 3 ? 'Missile' : 'Torpedo',
        damage: i % 3 ? 18 : 32,
        from: [300 * Math.cos(i), 300 * Math.sin(i), 60 * Math.sin(i * 1.7)],
        roll,
      });
      fires += +report.fire;
      breaches += +report.breach;
      g = grid;
      expect(g.casualties.length).toBeLessThanOrEqual(maxCasualties);
      expect(g.scars.length).toBeLessThanOrEqual(maxScars);
      expect(new Set(g.casualties.map((c) => c.id)).size).toBe(g.casualties.length);
    }
    expect(fires).toBeGreaterThan(15);
    expect(fires).toBeLessThan(55);
    expect(breaches).toBeGreaterThan(8);
    expect(g.scars.length).toBe(maxScars);
    expect(g.scars.at(-1)!.id).toBe(g.serial);
    expect(v.parse(gridSchema, JSON.parse(JSON.stringify(g)))).toEqual(g);
    // Cannon fire through a charged field leaves the list of scars alone.
    const guns = strike(initialGrid(), distribute(initialGrid()), {
      weapon: 'Guns',
      damage: 2,
      from: [300, 0, 0],
      roll: 0.2,
    });
    expect(guns.report.through).toBeCloseTo(0.44);
    expect(guns.grid.scars).toEqual([]);
    expect(guns.grid.log).toEqual([]);
    expect(guns.grid.health.armor).toBeCloseTo(100 - 0.33);
  });
});

describe('Fires and open hull', () => {
  it('lets a fire grow on the ship’s air, burn the circuits about it and take the next frames', () => {
    const start = manual({ ...initialGrid(), casualties: [casualty('fire', -60, 40)] });
    const later = tick(start, 20);
    expect(later.casualties[0].level).toBeCloseTo(40 + 20 * 1.4);
    expect(integrity(later, 'armor')).toBeLessThan(100);
    const reach = fireReach(68);
    const burned = systems.filter((id) => integrity(later, id) < 100 && id !== 'armor');
    expect(burned.length).toBeGreaterThan(0);
    for (const id of burned) expect(Math.abs(sites[id][0] + 60)).toBeLessThan(reach);
    const spread = tick(later, 20);
    expect(spread.casualties.length).toBe(2);
    expect(spread.casualties[1]).toMatchObject({ kind: 'fire', x: -42 });
    expect(spread.casualties[1].z).toBeCloseTo(plating(-42, 0));
    expect(spread.log.some((entry) => entry.startsWith('Fire spreading • Reactor hall'))).toBe(true);
    // It does not take the same frames twice.
    expect(tick(spread, 6).casualties.length).toBe(2);
  });

  it('starves a fire with the air off or the hull open beside it', () => {
    const fire = casualty('fire', 20, 30);
    const airless = manual({ ...initialGrid(), off: ['air', 'oxygen'], oxygen: 0, casualties: [fire] });
    expect(distribute(airless).air).toBe(false);
    const out = tick(airless, 13);
    expect(out.casualties).toEqual([]);
    expect(out.log[0]).toBe('Fire burned out • Gun deck.');
    const vented = manual({ ...initialGrid(), casualties: [fire, casualty('breach', 24, 60, 2)] });
    expect(tick(vented, 10).casualties[0].level).toBeLessThan(30);
  });

  it('bleeds air and plating through an open hull until a party seals it', () => {
    const open = manual({
      ...initialGrid(),
      off: [...initialGrid().off, 'garden'],
      casualties: [casualty('breach', 60, 100)],
    });
    const later = tick(open, 20);
    expect(later.casualties[0].level).toBe(100);
    // The loop makes two points a second and the open hull loses 2.2. A full
    // reserve has no room for the first step's share.
    expect(later.oxygen).toBeCloseTo(100 - 2.2 * 0.25 - 79 * 0.05);
    expect(integrity(later, 'armor')).toBeCloseTo(100 - 20 * 0.08);
    expect(integrity(later, 'petrels')).toBeLessThan(100);
    const sealing = assign(later, 0, { casualty: 1 });
    expect(sealing.log[0]).toBe('Alpha sent to hull breach · flight deck.');
    const report = teamReport(sealing, distribute(sealing), 0);
    expect(report).toMatchObject({ name: 'Alpha', state: 'Moving', target: 'Hull breach · Flight deck' });
    // The walk from the post, then the whole breach at the full rate.
    expect(report.eta).toBeCloseTo((60 - teamPost) / 11 + 100 / (0.22 * 8));
    const done = tick(sealing, report.eta! + 1);
    expect(done.casualties).toEqual([]);
    expect(done.teams[0]).toEqual({ job: null, x: 60 });
    expect(done.log[0]).toBe('Alpha has sealed the hull • Flight deck.');
  });
});

describe('Damage control parties', () => {
  it('leaves an undamaged grid untouched and musters three parties at the post', () => {
    const g = initialGrid();
    expect(advanceShip(g, distribute(g), 5)).toBe(g);
    expect(g.teams).toEqual(teamNames.map(() => ({ job: null, x: teamPost })));
    expect(sites.repair[0]).toBe(teamPost);
    expect(triage(g, distribute(g))).toEqual([]);
    const idle = manual({ ...g, health: { d4: 30 } });
    expect(advanceShip(idle, distribute(idle), 5)).toBe(idle);
  });

  it('sends the idle parties to fire, then open hull, then the tripped circuit', () => {
    const g: Grid = {
      ...initialGrid(),
      health: { d4: 10, lab: 60, sensors: 20 },
      casualties: [casualty('breach', 80, 90, 1), casualty('fire', -20, 30, 2)],
    };
    const order = triage(g, distribute(g)).map((w) => w.job);
    expect(order).toEqual([
      { casualty: 2 },
      { casualty: 1 },
      { system: 'd4' },
      { system: 'sensors' },
      { system: 'lab' },
    ]);
    const sent = advanceShip(g, distribute(g), 0.25);
    expect(sent.teams.map((t) => t.job)).toEqual(order.slice(0, 3));
    // Two go forward and one aft, to the drive bank.
    expect(sent.teams.map((t) => Math.sign(t.x - teamPost))).toEqual([1, 1, -1]);
    // Nobody is pulled off a job, and a manual order stands.
    const ordered = assign(sent, 2, { system: 'lab' });
    expect(advanceShip(ordered, distribute(ordered), 0.25).teams[2].job).toEqual({ system: 'lab' });
    const end = tick(g, 400);
    expect(end.casualties).toEqual([]);
    expect(end.health).toMatchObject({ d4: 100, lab: 100, sensors: 100 });
    expect(integrity(end, 'armor')).toBe(100);
    expect(end.teams.every((t) => !t.job)).toBe(true);
    // With nothing left to do the grid settles and stops changing.
    expect(advanceShip(end, distribute(end), 1)).toBe(end);
  });

  it('puts a second party on a serious fire when nothing else is waiting', () => {
    const g: Grid = { ...initialGrid(), casualties: [casualty('fire', 0, 80)] };
    const sent = advanceShip(g, distribute(g), 0.25);
    expect(sent.teams.filter((t) => t.job).length).toBe(2);
    const small: Grid = { ...initialGrid(), casualties: [casualty('fire', 0, 30)] };
    expect(advanceShip(small, distribute(small), 0.25).teams.filter((t) => t.job).length).toBe(1);
  });

  it('works slowly inside a fire, and more slowly still without its support circuits', () => {
    const hurt = manual({ ...initialGrid(), health: { tracking: 50 } });
    const clear = orderRepair(hurt, 'tracking');
    const burning = { ...clear, casualties: [casualty('fire', sites.tracking[0], 60)] };
    const rate = (g: Grid) => {
      const here = { ...g, teams: g.teams.map((t) => (t.job ? { ...t, x: sites.tracking[0] } : t)) };
      return integrity(advanceShip(here, distribute(here), 1), 'tracking') - integrity(here, 'tracking');
    };
    expect(rate(clear)).toBeCloseTo(3);
    expect(rate(burning)).toBeLessThan(1);
    const dark = { ...clear, off: [...clear.off, 'repair', 'fab', 'gravity', 'medical', 'habitat'] } satisfies Grid;
    expect(rate(dark)).toBeCloseTo(0.6);
    // Plating is the slowest work there is.
    const holed = orderRepair(manual({ ...initialGrid(), health: { armor: 50 } }), 'armor');
    const at = { ...holed, teams: holed.teams.map((t) => (t.job ? { ...t, x: sites.armor[0] } : t)) };
    expect(integrity(advanceShip(at, distribute(at), 10), 'armor')).toBeCloseTo(54);
  });

  it('gives each job one party and picks the nearest free one for a repair', () => {
    let g = manual({ ...initialGrid(), health: { nav: 40, d1: 40 }, casualties: [casualty('fire', 90, 50)] });
    g = {
      ...g,
      teams: [
        { job: null, x: 100 },
        { job: null, x: -90 },
        { job: { casualty: 1 }, x: 90 },
      ],
    };
    expect(nearestTeam(g, sites.nav[0])).toBe(0);
    expect(nearestTeam(g, sites.d1[0])).toBe(1);
    g = orderRepair(g, 'nav');
    expect(teamOn(g, { system: 'nav' })).toBe(0);
    expect(orderRepair(g, 'nav')).toBe(g);
    g = assign(g, 1, { system: 'nav' });
    expect(g.teams.map((t) => t.job)).toEqual([null, { system: 'nav' }, { casualty: 1 }]);
    expect(g.log[0]).toBe('Bravo sent to Astrogation.');
    // With every party busy a repair order takes one off a repair, not off the fire.
    g = orderRepair(assign(g, 0, { system: 'd1' }), 'sensors');
    expect(g.teams[2].job).toEqual({ casualty: 1 });
    expect(teamOn(g, { system: 'sensors' })).toBeGreaterThanOrEqual(0);
    expect(assign(g, 0, null).log[0]).toBe('Alpha standing by.');
    expect(assign(g, 0, { casualty: 99 })).toBe(g);
    expect(casualtyName(g.casualties[0])).toBe('Fire · Bow');
  });

  it('keeps a scar until the plating over it has been made good', () => {
    let g: Grid = {
      ...initialGrid(),
      health: { armor: 80 },
      scars: [{ id: 1, x: 40, y: 10, z: 8, size: 9 }],
      serial: 1,
    };
    g = tick(g, 15);
    expect(teamOn(g, { system: 'armor' })).toBeGreaterThanOrEqual(0);
    expect(g.scars).toHaveLength(1);
    g = tick(g, 240);
    expect(integrity(g, 'armor')).toBe(100);
    expect(g.scars).toEqual([]);
    expect(g.log).toContain('Hull integrity restored.');
  });

  it('leaves a drill strike’s scar and fire on the plating over the circuit it broke', () => {
    const g = drill(initialGrid(), 'Missile salvo');
    expect(integrity(g, 'd4')).toBeLessThan(100);
    expect(g.scars).toHaveLength(1);
    const [scar] = g.scars;
    // On the starboard quarter, where the replay shows the salvo land.
    expect(approaches['Missile salvo'].map((a) => a.x)).toContain(scar.x);
    expect(scar.y).toBeLessThan(0);
    expect(scar.z).toBeCloseTo(plating(scar.x, scar.y), 0);
    expect(g.casualties.map((c) => c.kind)).toContain('fire');
    expect(g.casualties.every((c) => c.x === scar.x && c.y === scar.y)).toBe(true);
    // The parties turn to at once, and a fault or a leak starts no fire.
    expect(tick(g, 2).teams.some((t) => t.job && 'casualty' in t.job)).toBe(true);
    expect(drill(initialGrid(), 'System fault', 'nav').casualties).toEqual([]);
    expect(drill(initialGrid(), 'Coolant leak').scars).toEqual([]);
    expect(platingOver([0, 0, section(0).belt])[2]).toBeCloseTo(plating(0, 0), 0);
  });

  it('reports each section for the plot', () => {
    const g: Grid = {
      ...initialGrid(),
      health: { d4: 10, nav: 55 },
      casualties: [casualty('fire', -100, 30, 1), casualty('fire', -95, 70, 2), casualty('breach', 100, 45, 3)],
    };
    const report = sectionReport(g);
    expect(report.map((s) => s.name)).toEqual(sections.map((s) => s.name));
    expect(report[0]).toMatchObject({ fire: 70, breach: 0, weakest: 10 });
    expect(report[5]).toMatchObject({ fire: 0, breach: 45, weakest: 55 });
    expect(report[2]).toMatchObject({ fire: 0, breach: 0, weakest: 100 });
    expect(report.flatMap((s) => s.systems).length).toBe(systems.length - 1);
  });

  it('opens a save from before the parties with its repair order on Alpha', () => {
    const { casualties: _c, teams: _t, scars: _s, auto: _a, serial: _n, ...old } = initialGrid();
    const restored = v.parse(gridSchema, { ...old, health: { r1: 20 }, repair: 'r1' });
    expect(restored.teams.map((t) => t.job)).toEqual([{ system: 'r1' }, null, null]);
    expect(restored).not.toHaveProperty('repair');
    expect(restored).toMatchObject({ casualties: [], scars: [], auto: true, serial: 0 });
    expect(v.parse(gridSchema, { ...old, repair: null }).teams).toEqual(initialGrid().teams);
    expect(v.safeParse(gridSchema, { ...initialGrid(), teams: [] }).success).toBe(false);
  });
});
