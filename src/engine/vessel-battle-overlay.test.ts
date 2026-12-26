import { Group, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { allTracks, noTracks, type TrackLayers } from './battle-tracks';
import { mapHit } from './ship-rendezvous';
import { ShipSession } from './ship-session';
import { AdmiralOrbit } from './admiral-orbit';
import { J2000 } from '../lib/astro/constants';
import { arena } from './battle-trials';
import { VesselBattle, km, rangeTo } from './vessel-battle';
import { clearWindow, drawContacts, drawRanges, drawSpectator, sceneProjector, type PlotView } from './vessel-battle-overlay';

// Records what a frame asks of the canvas. Rasterisation is the browser's.
function ink() {
  const calls: Record<string, number> = {};
  const text: string[] = [];
  const dashes: number[][] = [];
  const blends: string[] = [];
  const count = (name: string) => () => {
    calls[name] = (calls[name] ?? 0) + 1;
  };
  const ctx = {
    globalAlpha: 1,
    save: count('save'),
    restore: count('restore'),
    translate: count('translate'),
    scale: count('scale'),
    rotate: count('rotate'),
    beginPath: count('beginPath'),
    closePath: count('closePath'),
    arc: count('arc'),
    rect: count('rect'),
    roundRect: count('roundRect'),
    clip: count('clip'),
    moveTo: count('moveTo'),
    lineTo: count('lineTo'),
    stroke: count('stroke'),
    fill: count('fill'),
    fillRect: count('fillRect'),
    fillText: (s: string) => text.push(s),
    setLineDash: (dash: number[]) => dashes.push(dash),
    createRadialGradient: () => {
      count('gradient')();
      return { addColorStop: () => {} };
    },
    measureText: (s: string) => ({ width: s.length * 6 }),
    set globalCompositeOperation(mode: string) {
      blends.push(mode);
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, text, dashes, blends };
}

// A plan view of the free-fall frame, centred on a point at a fixed scale.
function plan(pixelsPerMetre: number, tracks: TrackLayers, centre: Vec3 = [0, 0, 0], more: Partial<PlotView> = {}) {
  const w = 900,
    h = 640;
  return {
    left: 0,
    top: 0,
    w,
    h,
    tracks,
    overview: 1,
    project: (p: Vec3) => {
      const x = w / 2 + (p[0] - centre[0]) * pixelsPerMetre,
        y = h / 2 - (p[1] - centre[1]) * pixelsPerMetre;
      // Nothing is behind the eye of a plan view.
      return { x, y, visible: true };
    },
    size: (_: Vec3, length: number) => length * pixelsPerMetre,
    ...more,
  } satisfies PlotView;
}

it('rules round range rings for every scale from a formation to the theater', () => {
  for (const [kmAcross, rings] of [
    [4, ['1 km', '2 km', '3 km', '4 km']],
    [8, ['2 km', '4 km', '6 km', '8 km']],
    [64, ['10 km', '20 km', '30 km', '40 km']],
    [256, ['50 km', '100 km', '150 km', '200 km']],
    [1024, ['200 km', '400 km', '600 km', '800 km']],
  ] as const) {
    const page = ink();
    drawRanges(page.ctx, plan(640 / (kmAcross * 1000), noTracks), undefined, [0, 0, 0], 1);
    expect(page.text).toEqual(rings);
    expect(page.ctx.globalAlpha).toBe(1);
  }
  // An inset has no room for the legend and a view too wide has no rings.
  const inset = ink();
  drawRanges(inset.ctx, plan(0.02, noTracks, [0, 0, 0], { compact: true }), [0, 0, 0], [0, 0, 0], 1);
  expect(inset.text).toEqual([]);
  expect(inset.calls.stroke).toBeGreaterThan(0);
  const system = ink();
  drawRanges(system.ctx, plan(640 / 2e7, noTracks), [0, 0, 0], [0, 0, 0], 1);
  expect(system.text).toEqual([]);
});

it('leaves the magnified flagship visible and pickable without drawing a second symbol over it', () => {
  const game = arena();
  const battle = { game, focus: game.flag };
  const page = ink();
  const view = plan(0.001, noTracks, game.flag.position);
  drawContacts(page.ctx, battle, view);
  const magnified = ink();
  const hits = drawContacts(magnified.ctx, battle, { ...view, flagshipPixels: 60 });
  expect(magnified.calls.rotate ?? 0).toBe(page.calls.rotate - 1);
  const flag = hits.find((hit) => hit.id === 'battle/' + game.flag.id && hit.h === 60)!;
  expect(flag.w).toBe(60);
  const labels = hits.filter((hit) => hit.h === 20);
  expect(labels.some((hit) => hit.id === flag.id)).toBe(true);
  for (const label of labels) {
    const dx = Math.abs(label.x - flag.x) - label.w / 2;
    const dy = Math.abs(label.y - flag.y) - label.h / 2;
    expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(30);
  }
});

it('keeps every contact pickable at its plotted position whichever track layers are drawn', () => {
  const game = arena();
  game.order('Missiles');
  game.order('Wing');
  game.advance(9);
  const battle = { game, focus: game.flag };
  for (const tracks of [noTracks, allTracks, { ...noTracks, heat: true }, { ...noTracks, possible: true }]) {
    const view = plan(0.03, tracks, game.flag.position);
    const hits = drawContacts(ink().ctx, battle, view);
    for (const unit of game.units) {
      const p = view.project(game.tracks.estimate(unit).position);
      if (p.x < 6 || p.x > view.w - 6 || p.y < 0 || p.y > view.h) continue;
      expect(mapHit(hits, p.x, p.y)?.id, unit.name).toBeDefined();
    }
    expect(hits.length).toBeGreaterThanOrEqual(4);
  }
});

it('draws each track layer only when it is switched on', () => {
  const game = arena();
  game.order('Missiles');
  game.advance(8);
  const battle = { game, focus: game.flag };
  const draw = (tracks: TrackLayers) => {
    const page = ink();
    drawContacts(page.ctx, battle, plan(0.03, tracks, game.flag.position));
    return page;
  };
  const bare = draw(noTracks);
  const history = draw({ ...noTracks, history: true });
  const forecast = draw({ ...noTracks, forecast: true });
  const possible = draw({ ...noTracks, possible: true });
  const heat = draw({ ...noTracks, heat: true });
  const all = draw(allTracks);

  // Wakes are polylines. Nothing else adds this many segments.
  expect(history.calls.lineTo).toBeGreaterThan(bare.calls.lineTo + 20);
  // A coast is dotted at round times and labelled for the selected ship.
  expect(forecast.dashes).toContainEqual([2, 5]);
  expect(bare.dashes).not.toContainEqual([2, 5]);
  expect(forecast.text.some((label) => /^\+\d+(s|m|\.\dm)$/.test(label))).toBe(true);
  expect(bare.text.some((label) => label.startsWith('+'))).toBe(false);
  // Reach is one filled union of spheres and an outline of the last.
  expect(possible.calls.arc).toBeGreaterThan(bare.calls.arc + 40);
  expect(possible.text.some((label) => label.startsWith('+'))).toBe(true);
  // Plumes are added to the picture, not painted over it.
  expect(heat.blends).toEqual(['lighter', 'source-over']);
  expect(bare.blends).toEqual([]);
  expect(heat.calls.gradient).toBeGreaterThan(bare.calls.gradient ?? 0);
  // With the envelope drawn its isochrones carry the times instead.
  expect(all.text.filter((label) => label.startsWith('+')).length).toBeLessThanOrEqual(3);
  expect(all.calls.lineTo).toBeGreaterThan(history.calls.lineTo);
});

it('plots a contact the sensors have lost where it should be and says so', () => {
  const game = arena();
  const [lost, raider] = game.targets;
  game.advance(4);
  // Stand in for a hull gone cold behind a world: freeze its fix.
  const track = game.tracks.of(lost)!;
  track.source = 'Lost';
  track.fix = { ...track.fix, position: [...lost.position], velocity: [...lost.velocity], time: game.time - 12 };
  const estimate = game.tracks.estimate(lost);
  expect(estimate.lost).toBe(true);
  expect(estimate.age).toBeCloseTo(12);
  expect(estimate.spread).toBeGreaterThan(0);

  const view = plan(0.02, allTracks, game.flag.position);
  const page = ink();
  // Selected, so its name is placed before the others crowd it out.
  const hits = drawContacts(page.ctx, { game, focus: lost }, view);
  const p = view.project(estimate.position);
  expect(mapHit(hits, p.x, p.y)?.id).toBe('battle/' + lost.id);
  expect(page.text).toContain('EST');
  expect(page.text).toContain(raider.name);
  // The uncertainty ring and the dead-reckoned leg are both broken lines.
  expect(page.dashes).toContainEqual([3, 4]);
  expect(page.dashes).toContainEqual([1, 4]);
});

it('points from the edge of the clear window to capitals beyond it', () => {
  const game = arena();
  game.advance(2);
  const capitals = game.units.filter((unit) => unit.kind === 'Ship' && unit !== game.flag);
  // Close on the flagship: the escort and both raiders are kilometres outside.
  const view = plan(0.9, noTracks, game.flag.position, {
    overview: 0,
    safe: { left: 100, top: 90, right: 800, bottom: 560 },
  });
  const page = ink();
  drawContacts(page.ctx, { game, focus: game.flag }, view);
  for (const ship of capitals) expect(page.text.some((label) => label.startsWith(ship.name + ' '))).toBe(true);
  expect(page.text.filter((label) => label.endsWith(' km')).length).toBe(capitals.length);
  // On the grid the ranges are the flagship's, whoever is being followed.
  const [rook] = game.hostiles;
  const range = rook.name + ' ' + km(rangeTo(game.flag, rook));
  const grid = ink();
  drawContacts(grid.ctx, { game, focus: rook }, { ...view, fleet: true });
  expect(grid.text).toContain(range);
  expect(page.text).toContain(range);
  // The inset on a chart is too small to point anywhere.
  const inset = ink();
  drawContacts(inset.ctx, { game, focus: game.flag }, { ...view, compact: true });
  expect(inset.text.some((label) => label.endsWith(' km'))).toBe(false);
});

it('points the same way to a raider at any distance, before the eye or behind it', () => {
  const box = { left: 0, top: 0, width: 1000, height: 600 };
  const canvas = { getBoundingClientRect: () => box, clientWidth: 1000, clientHeight: 600 } as unknown as HTMLCanvasElement;
  // Close on the hull, with the far limit of the meshes just past it.
  const camera = new PerspectiveCamera(40, 1000 / 600, 0.02, 100);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  const { project } = sceneProjector(camera, canvas, canvas, new Group());
  // Up and to the right, ahead of the eye: 50 m off and 50,000 km off.
  for (const far of [1, 1e6]) {
    const p = project([30 * far, 20 * far, -40 * far]);
    expect(p).toMatchObject({ visible: true, behind: false });
    expect(p.x).toBeGreaterThan(500);
    expect(p.y).toBeLessThan(300);
  }
  // Behind the eye she is still up and to the right.
  for (const far of [1, 1e6]) {
    const p = project([30 * far, 20 * far, 40 * far]);
    expect(p).toMatchObject({ visible: false, behind: true });
    expect(p.x).toBeGreaterThan(500);
    expect(p.y).toBeLessThan(300);
  }
});

it('offers only ships and fighters to the spectator and keeps impacts visible without labels', () => {
  const game = arena();
  const view = plan(0.04, noTracks);
  const page = ink();
  const hits = drawSpectator(page.ctx, game, game.flag, view, true);
  const contacts = game.units.filter((u) => u !== game.flag && (u.kind === 'Ship' || u.kind === 'Fighter'));
  expect(hits.map((hit) => Number(hit.id))).toEqual(contacts.map((u) => u.id));
  for (const hit of hits) expect(mapHit(hits, hit.x, hit.y)?.id).toBe(hit.id);
  const clean = ink();
  game.effects.push({ from: game.flag.position, position: game.units[2].position, size: 15, time: 0, friendly: true });
  expect(drawSpectator(clean.ctx, game, game.flag, view, false)).toEqual([]);
  expect(clean.text).toEqual([]);
  expect(clean.calls.gradient).toBe(1);
  expect(clean.calls.lineTo).toBe(1);
});

it('switches the sensor and weapon layer independently of the tactical grid', () => {
  const session = new ShipSession(() => {}, J2000);
  const game = new VesselBattle('eagle', new AdmiralOrbit(session.snapshot(), session.ship), true);
  game.engage();
  const plot = (zoom: number, ranges: boolean) => {
    const frame = ink();
    drawContacts(frame.ctx, { game, focus: game.flag }, plan(zoom, { ...noTracks, ranges }, game.flag.position));
    return frame.text;
  };
  const named = (text: string[], name: string) => text.some((label) => label.startsWith(name + ' '));
  // Each ring where it fits the picture, from the railgun's down to the guns'.
  expect(named(plot(3e-5, true), 'RAILGUNS')).toBe(true);
  expect(named(plot(8e-5, true), 'PD')).toBe(true);
  expect(named(plot(5e-4, true), 'PD GUNS')).toBe(true);
  expect(named(plot(8e-5, false), 'PD')).toBe(false);
});

it.each([true, false])('keeps a battle contact on its free side as the camera zooms (compact=%s)', (compact) => {
  const { ctx } = ink();
  const game = arena();
  const focus = game.units.find((unit) => unit.kind === 'Fighter')!;
  const id = 'battle/' + focus.id;
  const draw = (x: number, pixels: number) => {
    const hits = drawContacts(ctx, { game, focus }, {
      left: 0,
      top: 0,
      w: 360,
      h: 180,
      tracks: noTracks,
      overview: 0,
      compact,
      project: (p) => ({ x, y: 90, visible: p === focus.position }),
      size: () => pixels,
    });
    const label = hits.find((hit) => hit.id === id && hit.h === 20)!;
    expect(mapHit(hits, label.x, label.y)?.id).toBe(id);
    return label.x + label.w / 2 - x;
  };
  const nearEdge = draw(330, 12);
  expect(nearEdge).toBeLessThan(0);
  expect(draw(180, 12)).toBe(nearEdge);
  expect(draw(180, 60)).toBeLessThan(nearEdge);
  expect(draw(22, 12)).toBeGreaterThan(0);
});

it('finds the part of the scene that no panel covers', () => {
  // The orders down the left, the bar along the top and the desk at the foot,
  // each measured from the middle of a 1440 by 900 window.
  const panels = [
    { x: -585, y: 30, w: 230, h: 820 },
    { x: 0, y: -355, w: 920, h: 44 },
    { x: 0, y: 340, w: 920, h: 60 },
    { x: 610, y: -300, w: 180, h: 145 },
  ];
  expect(clearWindow(panels, 1440, 900)).toEqual({ left: 250, top: 117, right: 1440, bottom: 760 });
  expect(clearWindow([], 390, 844)).toEqual({ left: 0, top: 0, right: 390, bottom: 844 });
});
