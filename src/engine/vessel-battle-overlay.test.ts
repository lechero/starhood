import { expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { allTracks, noTracks, type TrackLayers } from './battle-tracks';
import { mapHit } from './ship-rendezvous';
import { ShipSession } from './ship-session';
import { AdmiralOrbit } from './admiral-orbit';
import { J2000 } from '../lib/astro/constants';
import { VesselBattle } from './vessel-battle';
import { drawContacts, drawRanges, drawSpectator, type PlotView } from './vessel-battle-overlay';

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
  const game = new VesselBattle();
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
  const game = new VesselBattle();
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
  const game = new VesselBattle();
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
  const game = new VesselBattle();
  const raider = game.units.find((unit) => unit.kind === 'Ship' && !unit.friendly)!;
  const lost = game.order('Wing')!;
  game.advance(4);
  // Stand in for a cold round far outside every sensor: freeze its fix.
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
  const game = new VesselBattle();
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
  // The inset on a chart is too small to point anywhere.
  const inset = ink();
  drawContacts(inset.ctx, { game, focus: game.flag }, { ...view, compact: true });
  expect(inset.text.some((label) => label.endsWith(' km'))).toBe(false);
});

it('offers only ships and fighters to the spectator and keeps impacts visible without labels', () => {
  const game = new VesselBattle();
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
  expect(plot(0.003, true)).toContain('RADAR 90 km');
  expect(plot(0.015, true)).toEqual(expect.arrayContaining(['MSL 16 km', 'TORP 12 km']));
  expect(plot(0.08, true)).toContain('PD 1.35 km');
  expect(plot(0.015, false)).not.toContain('MSL 16 km');
});
