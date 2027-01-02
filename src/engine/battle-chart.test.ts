import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { ENGINES, tacticalReach } from '../lib/flight/ranges';
import { shadowed } from '../lib/flight/sight';
import { castOf, exerciseById } from './battle-scenarios';
import { noTracks } from './battle-tracks';
import { duel, gather, openSpace, park, patrol, patrolAt, practice, stationSpace } from './battle-trials';
import { outlookSpan } from './battle-outlook';
import type { Instruction } from './fleet-orders';
import { overviewReach, battleReach, battleRings, coneAt, contactBoxes, dodgeRange, drawBattleLayer, plateText, shadowOutline, tellsApart } from './battle-chart';
import { localFrame, orbitScale } from './ship-local';
import { chartZoom } from './ship-zoom';
import { rings } from './ship-tactical';
import { clock, km, ratedG, type VesselBattle } from './vessel-battle';

// Records what is written on the chart. Rasterisation is the browser's work.
function ink(width = 1200, height = 700) {
  const text: string[] = [];
  const state: Record<string, unknown> = {
    canvas: { clientWidth: width, clientHeight: height },
    globalAlpha: 1,
    fillText: (t: string) => text.push(t),
    measureText: (t: string) => ({ width: t.length * 6 }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  const ctx = new Proxy(state, { get: (o, key) => (key in o ? o[key as string] : () => {}) });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, text };
}
const all = { ...noTracks, history: true, forecast: true, ranges: true };
function chart(game: VesselBattle, status: Parameters<typeof localFrame>[0], width = 1200, height = 700) {
  const frame = localFrame(status, width, height, 1.35, 0, 'earth', 0, orbitScale(status, 'earth'), { admiral: true });
  const { ctx, text } = ink(width, height);
  const hits = drawBattleLayer(ctx, frame, { game, focus: game.flag }, all);
  return { hits, text, frame };
}

describe('the rings', () => {
  it('keeps the common sensor and PD circles and times the fitted weapons', () => {
    const { game } = duel(openSpace(), [4e7, 0, 0]);
    const set = battleRings(game);
    for (const ring of [rings[0], rings[2], rings[4]]) expect(set.find((r) => r.short === ring.short)).toMatchObject({ km: ring.km });
    const railgun = set.find((r) => r.short === 'Railguns')!;
    expect(railgun.km).toBe(tacticalReach.rail);
    expect(railgun.note).toBe(clock(7500 / ENGINES.rail.speed));
  });

  it('put the dodge line where a slug arrives just as she has moved half her own length', () => {
    const { game, rook } = duel(openSpace(), [4e7, 0, 0]);
    const line = battleRings(game).find((r) => r.short === 'No dodge')!;
    const g = ratedG(rook);
    expect(line.km).toBeCloseTo(dodgeRange(rook.length, g), 6);
    const seconds = line.km / ENGINES.rail.speed;
    expect((0.5 * g * 9.80665 * seconds ** 2) / (rook.length / 2)).toBeCloseTo(1, 1);
    // A hull that cannot burn cannot dodge at any distance.
    expect(dodgeRange(700, 0)).toBe(Infinity);
  });
});

describe('how much the chart takes in', () => {
  it('sizes the overview from held tracks around the flagship, including fighters and rounds', () => {
    const { game } = patrol();
    game.engage('Inbound', 2);
    const [rook] = game.hostiles;
    park(game, rook, [1e9, 0, 0]);
    expect(overviewReach(game)).toBeLessThan(1500);
    const pilot = game.create('Viper', 'takaran', 'Fighter', false, [0, 0, 0], [0, 0, 0], 24);
    park(game, pilot, [4e6, 0, 0]);
    game.tracks.acquire(pilot, ratedG);
    expect(overviewReach(game)).toBeGreaterThan(4000);
    const round = game.create('M1', 'Missiles', 'Missile', false, [0, 0, 0], [0, 0, 0], 1);
    park(game, round, [9e6, 0, 0]);
    game.tracks.acquire(round, ratedG);
    expect(overviewReach(game)).toBeGreaterThan(9000);
    expect(overviewReach(game)).toBeLessThan(15000);
  });

  it('watches the whole station ring while nothing is found, and then the contact', () => {
    const { game } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    expect(game.contacts.some((u) => !u.friendly)).toBe(false);
    expect(battleReach(game, 27_121)).toBe(27_121);
    const [rook] = game.hostiles;
    park(game, rook, [7e7, 0, 0]);
    game.tracks.acquire(rook, ratedG);
    const reach = battleReach(game, 27_121);
    expect(reach).toBeGreaterThan(77_000);
    expect(reach).toBeLessThan(130_000);
  });

  it('hands over to the flight scene inside 512 km, and does not flick along the limit', () => {
    const { game } = patrol();
    game.assemble();
    game.engage('Close pass', 2);
    gather(game);
    expect(battleReach(game, 27_121)).toBe(0);
    const [rook, talon] = game.hostiles;
    for (const u of [rook, talon]) {
      park(game, u, [470_000, 0, 0]);
      game.tracks.acquire(u, ratedG);
    }
    expect(battleReach(game, 27_121, false)).toBe(0);
    expect(battleReach(game, 27_121, true)).toBeGreaterThan(1000);
  });
});

describe('a fight at a small world', () => {
  // Ceres is a belt site and no planet, and its pull is weak. It still is
  // the world a story raid is fought about.
  const raid = () => {
    const { session, orbit, game } = patrolAt('ceres', 1010);
    game.engage('Inbound', 3);
    return { session, orbit, game };
  };

  it('is flown about that world, for her and for a raider still far out', () => {
    const { session, orbit, game } = raid();
    expect(session.ship.reference.id).toBe('ceres');
    expect(game.space.primaryFor(game.flag.position, game.origin)?.name).toBe('Ceres');
    const [raider] = game.hostiles;
    const { host, at } = orbit.about(raider.position, game.origin);
    expect(host).toBe('ceres');
    expect(Math.hypot(...at)).toBeGreaterThan(80_000);
    expect(orbit.track(game.flag, game.origin).speed).toBeCloseTo(Math.sqrt(62.63 / 1010), 2);
  });

  it('frames Ceres ahead of the ship and both plotted frigates astern', () => {
    const exercise = exerciseById('ceres-pursuit')!;
    const { game, session } = practice(exercise.location, exercise.carrier);
    game.scenario = castOf(exercise);
    game.engage(exercise.start, 4);
    const status = session.snapshot();
    const scale = orbitScale(status, 'ceres');
    const reach = battleReach(game, scale.stations);
    expect(reach).toBeGreaterThan(6000);
    expect(reach).toBeLessThan(9000);
    const frame = localFrame(status, 1200, 700, chartZoom(scale, reach), 0, 'ceres', 0, scale, { admiral: true });
    const { ctx, text } = ink();
    const hits = drawBattleLayer(ctx, frame, { game, focus: game.flag }, all);
    expect(text).toContain('Ceres');
    expect(text).toContain('6,000 km · inbound 1.40 km/s');
    for (const ship of game.hostiles) expect(hits.some((h) => h.id === 'battle/' + ship.id)).toBe(true);
  });

  it('takes in the station ring and then the raider, never the way to the Sun', () => {
    const { game } = raid();
    expect(battleReach(game, 1737)).toBe(1737);
    const [raider] = game.hostiles;
    game.tracks.acquire(raider, ratedG);
    expect(battleReach(game, 1737)).toBeGreaterThan(95_000);
    expect(battleReach(game, 1737)).toBeLessThan(170_000);
  });

  it('has the straight scale of every other chart, out past the raider', () => {
    const { session } = raid();
    const status = session.snapshot(true);
    const scale = orbitScale(status, 'ceres');
    const frame = localFrame(status, 1200, 700, chartZoom(scale, 110_000), 0, 'ceres', 0, scale, { admiral: true });
    const out = (at: number) => {
      const [a, b] = [frame.project([at, 0, 0]), frame.project([0, 0, 0])];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    expect(out(95_000) / out(1000)).toBeCloseTo(95, 6);
  });

  it('stays on the everyday chart for as long as the raider stands apart from her', () => {
    const { session, game } = raid();
    const status = session.snapshot(true);
    const scale = orbitScale(status, 'ceres');
    const at = (km: number) =>
      localFrame(status, 1200, 700, chartZoom(scale, km), 0, 'ceres', 0, scale, { admiral: true });
    const wide = at(180_000);
    expect(wide.resolved).toBe(false);
    // Nobody is found, so there is nothing to show.
    expect(tellsApart(wide, game)).toBe(false);
    game.tracks.acquire(game.hostiles[0], ratedG);
    expect(tellsApart(wide, game)).toBe(true);
    expect(tellsApart(at(3e6), game)).toBe(false);
  });

  it('has raiders that can start in orbit there, behind the world', () => {
    const { orbit, game } = patrolAt('ceres', 1010);
    game.engage('Far side', 3);
    const [raider] = game.hostiles;
    const { host, at } = orbit.about(raider.position, game.origin);
    expect(host).toBe('ceres');
    expect(Math.hypot(...at)).toBeLessThan(1500);
    expect(game.space.occluded(game.flag.position, raider.position, game.origin)).toBe(true);
  });

  it('is measured from the flagship’s world also when another one holds the raider', () => {
    const { orbit, game } = patrolAt('moon', 4000);
    game.engage('Inbound', 3);
    const [raider] = game.hostiles;
    park(game, raider, [1.5e8, 0, 0]);
    game.tracks.acquire(raider, ratedG);
    expect(orbit.about(game.flag.position, game.origin).host).toBe('moon');
    expect(orbit.about(raider.position, game.origin).host).toBe('earth');
    expect(battleReach(game, 6000)).toBeGreaterThan(150_000);
    expect(battleReach(game, 6000)).toBeLessThan(260_000);
  });
});

describe('what a world hides', () => {
  const flat = (p: Vec3) => ({ x: p[0], y: p[1] });
  const inside = (outline: { x: number; y: number }[], x: number, y: number) =>
    outline.every((a, i) => {
      const b = outline[(i + 1) % outline.length];
      return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= -1e-6;
    });

  it('is outlined just where the line of sight is cut', () => {
    const from: Vec3 = [13_698, 0, 0];
    const outline = shadowOutline(from, 6471, 80_000, flat);
    let checked = 0;
    for (let x = -60_000; x < -7000; x += 3700)
      for (let y = -60_000; y <= 60_000; y += 2900) {
        const hidden = shadowed(from, [x, y, 0], 6471);
        // Leave out what lies on the line itself.
        const edge = shadowed(from, [x, y + 400, 0], 6471) !== hidden || shadowed(from, [x, y - 400, 0], 6471) !== hidden;
        if (edge) continue;
        checked++;
        expect(inside(outline, x, y), x + ',' + y).toBe(hidden);
      }
    expect(checked).toBeGreaterThan(300);
  });

  it('is nothing at all for an eye inside the globe', () => {
    expect(shadowOutline([3000, 0, 0], 6471, 80_000, flat)).toEqual([]);
  });

  it('leaves a radar site its cone above ten degrees', () => {
    expect(coneAt(6371, 6371)).toBe(0);
    // From the station ring one site sees 29% of the way round.
    expect((2 * coneAt(6371, 13_698)) / (2 * Math.PI)).toBeCloseTo(0.29, 2);
  });
});

describe('what is drawn', () => {
  it('shows no raider that nobody has found, and the same one at her plotted place once held', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const status = session.snapshot(true);
    const [rook] = game.hostiles;
    const before = chart(game, status);
    expect(before.hits.some((h) => h.id === 'battle/' + rook.id)).toBe(false);
    expect(before.text.join(' ')).not.toMatch(/Rook|Talon/);
    park(game, rook, [9e6, 4e6, 0]);
    game.tracks.acquire(rook, ratedG);
    const after = chart(game, status);
    const hit = after.hits.find((h) => h.id === 'battle/' + rook.id)!;
    const { space, origin } = game;
    const { at } = space.about(game.tracks.estimate(rook).position, origin);
    const mark = after.frame.project(at);
    expect(Math.hypot(hit.x - mark.x, hit.y - mark.y)).toBeLessThan(1);
    expect(after.text).toContain('Rook');
    expect(after.text).toContain('FLAGSHIP SHADOW · EARTH');
  });

  it('keeps a raid in view beside the ordinary chart while the Battle screen is closed', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const status = session.snapshot(true);
    const [rook] = game.hostiles;
    const frame = localFrame(status, 1200, 700, 1.35, 0, 'earth', 0, orbitScale(status, 'earth'), { admiral: true });
    const plot = () => {
      const { ctx, text } = ink();
      const hits = drawBattleLayer(ctx, frame, { game, focus: game.flag, aside: true }, all);
      return { text, hits: hits.map((h) => h.id) };
    };
    // Still nothing of a raid that nobody has found.
    expect(plot()).toEqual({ text: [], hits: [] });
    park(game, rook, [2e7, 4e6, 0]);
    game.tracks.acquire(rook, ratedG);
    const { text, hits } = plot();
    // Who is coming, how far and how fast. Her own ships and what the world
    // hides stay with the Battle screen.
    for (const line of plateText(game, rook, undefined, false)) expect(text).toContain(line);
    expect(new Set(hits)).toEqual(new Set(['battle/' + rook.id]));
    expect(text.join(' ')).not.toMatch(/HIDDEN|Aurora|Vigil/);
  });

  it('points to a contact that lies behind the controls, with her range', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const status = session.snapshot(true);
    const [rook] = game.hostiles;
    park(game, rook, [7.5e7, 1.5e7, 0]);
    game.tracks.acquire(rook, ratedG);
    const frame = localFrame(status, 390, 700, 1.35, 0, 'earth', 0, orbitScale(status, 'earth'), { admiral: true });
    const plot = (controls: { x: number; y: number; w: number; h: number }[]) => {
      const { ctx, text } = ink(390, 700);
      const hits = drawBattleLayer(ctx, frame, { game, focus: game.flag, aside: true }, all, [], [], controls);
      const [hit, plate] = hits.filter((h) => h.id === 'battle/' + rook.id);
      return { text, hit, plate };
    };
    const open = plot([]);
    const ruler = { ...open.hit, w: 40, h: 50 };
    const hidden = plot([ruler]);
    // Both the arrow and its silhouette plate can select the ship.
    expect(hidden.plate.w).toBeGreaterThan(hidden.hit.w);
    // Her mark comes out from behind the ruler, on the way to where she is.
    expect(Math.abs(hidden.hit.x - ruler.x) >= 20 || Math.abs(hidden.hit.y - ruler.y) >= 25).toBe(true);
    const range = Math.hypot(...game.tracks.estimate(rook).position.map((x, i) => x - game.flag.position[i]));
    expect(hidden.text).toEqual(expect.arrayContaining(['Rook', km(range)]));
  });

  it('names a raider with her range where there is no room for more', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const status = session.snapshot(true);
    const [rook] = game.hostiles;
    park(game, rook, [3e7, 4e6, 0], [-9000, 0, 0]);
    game.tracks.acquire(rook, ratedG);
    const { frame, hits } = chart(game, status);
    const mark = hits.find((h) => h.id === 'battle/' + rook.id)!;
    const [name, more] = plateText(game, rook);
    const written = (blocked: { x: number; y: number; w: number; h: number }[]) => {
      const { ctx, text } = ink();
      drawBattleLayer(ctx, frame, { game, focus: game.flag }, all, blocked);
      return text;
    };
    expect(written([])).toEqual(expect.arrayContaining([name, more]));
    // Other labels leave a gap on both sides of her that is too narrow for the
    // speed as well.
    const crowd = [-1, 1].map((d) => ({ x: mark.x + d * 160, y: mark.y, w: 100, h: 600 }));
    const text = written(crowd);
    expect(text).not.toContain(more);
    expect(text).toEqual(expect.arrayContaining([name, more.split(' · ')[0]]));
  });

  it('tells the rings where the ships are marked, at the place the plot has them', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const [rook] = game.hostiles;
    park(game, rook, [3e7, 4e6, 0]);
    const { frame, hits } = chart(game, session.snapshot(true));
    // Nobody has found her yet, so nothing makes room for her.
    expect(contactBoxes(frame, game)).toHaveLength(1);
    game.tracks.acquire(rook, ratedG);
    const boxes = contactBoxes(frame, game);
    expect(boxes).toHaveLength(2);
    const hit = chart(game, session.snapshot(true)).hits.find((h) => h.id === 'battle/' + rook.id)!;
    expect(boxes.some((b) => Math.hypot(b.x - hit.x, b.y - hit.y) < 1)).toBe(true);
    expect(hits.some((h) => h.id === 'battle/' + rook.id)).toBe(false);
  });

  it('gives fighters and inbound missiles independent selectable tracks', () => {
    const { game, session } = patrol();
    game.engage('Inbound', 2);
    const pilot = game.create('Viper', 'takaran', 'Fighter', false, [0, 0, 0], [0, 0, 0], 24);
    park(game, pilot, [7e6, 3e6, 0]);
    const round = game.create('M1', 'Missiles', 'Missile', false, [0, 0, 0], [0, 0, 0], 1);
    round.target = game.flag.id;
    park(game, round, [-5e6, 0, 0]);
    for (const u of [pilot, round]) game.tracks.acquire(u, ratedG);
    const { text, hits } = chart(game, session.snapshot(true));
    expect(text).toContain('Viper');
    expect(text).toContain('→ ' + game.flag.name);
    for (const u of [pilot, round]) expect(hits.some(h => h.id === 'battle/' + u.id)).toBe(true);
  });

  it('points to the first arriving missile off screen and keeps unseen rounds out of the count', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const [later, first] = [3e9, 2e9, 1e9].map((distance, i) => {
      const shot = game.create('M' + i, 'Missiles', 'Missile', false, [0, 0, 0], [0, 0, 0], 1);
      shot.target = game.flag.id;
      park(game, shot, [distance, 0, 0], [-1000, 0, 0]);
      if (i !== 2) game.tracks.acquire(shot, ratedG);
      return shot;
    });
    const [flight] = game.outlook.salvos();
    expect(flight.rounds).toEqual([later, first]);
    expect(flight.lead).toBe(first);
    const { text, hits } = chart(game, session.snapshot(true));
    expect(text).toContain('2 missiles · ' + clock(flight.due - game.now));
    expect(text).toContain('→ ' + game.flag.name);
    const pointer = hits.find(h => h.id === 'battle/' + first.id && h.w === 30);
    expect(pointer?.x).toBeGreaterThan(0);
    expect(pointer?.x).toBeLessThan(1200);
    game.tracks.of(first)!.source = 'Lost';
    expect(game.outlook.salvos()[0].rounds).toEqual([later]);
    expect(game.contacts).toContain(first);
  });

  it('gives a salvo in flight one name and the time to arrival', () => {
    const { game, session } = patrol();
    game.assemble();
    game.engage('Inbound', 2);
    const [rook] = game.hostiles;
    rook.mind = undefined;
    park(game, rook, [1.4e7, 0, 0]);
    game.tracks.acquire(rook, ratedG);
    game.lock = rook.id;
    expect(game.order('Missiles', 4)).toBeTruthy();
    game.advance(60);
    const { text } = chart(game, session.snapshot(true));
    // The chart and the timeline read the same forecast.
    const flights = game.outlook.events.filter((e) => e.kind === 'impact');
    expect(flights.length).toBeGreaterThan(0);
    for (const { text: said, time } of flights)
      expect(text).toContain(said.split(' → ')[0] + ' · ' + clock(time - game.now));
  });
});

it('draws where a priced order leads before it is given, to the end of a long course', () => {
  const { game, session } = patrol();
  game.assemble();
  game.engage('Inbound', 2);
  const status = session.snapshot(true);
  const { commands: fleet, flag } = game;
  fleet.select([flag.id]);
  fleet.pace = 'Easy';
  const [x, y, z] = flag.position;
  const order: Instruction = { kind: 'Move', point: [x + 2.4e7, y + 1.6e7, z] };
  const { rows, blocked } = fleet.quote(order);
  expect(blocked).toBe('');
  const { course, seconds } = rows[0];
  // Longer than the chart looks ahead when there is no course.
  course!.arrive += Math.max(0, outlookSpan + 600 - seconds!);
  const frame = localFrame(status, 1200, 700, 1.35, 0, 'earth', 0, orbitScale(status, 'earth'), { admiral: true });
  const { ctx, text } = ink();
  const draft = [{ id: flag.id, course: course! }];
  const control = { select: () => {}, issue: () => {}, draft };
  drawBattleLayer(ctx, frame, { game, focus: flag, control }, all);
  expect(text).toContain('Aurora would arrive');
  expect(text).toContain(clock(course!.arrive - game.now));
  expect(flag.course).toBeUndefined();
  // Given, it is hers, and the same mark says so.
  fleet.issue(order);
  flag.course!.arrive = course!.arrive;
  text.length = 0;
  drawBattleLayer(ctx, frame, { game, focus: flag, control: { ...control, draft: [] } }, all);
  expect(text).toContain('Aurora arrives');
  expect(text).not.toContain('Aurora would arrive');
});

it('says of a bearing only what a bearing can tell', () => {
  const { game, rook } = duel(stationSpace(), [6e7, 0, 0], [-9000, 0, 0]);
  const track = game.tracks.of(rook)!;
  track.source = 'Heat';
  track.error = 2e7;
  const bearing = plateText(game, rook).join(' ');
  expect(bearing).toContain('Bearing');
  expect(bearing).not.toMatch(/closing|opening/);
  track.error = 1000;
  expect(plateText(game, rook).join(' ')).toMatch(/closing \d+\.\d km\/s.*Solution/);
});
