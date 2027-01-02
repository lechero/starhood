import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FlightSimulation } from '../lib/flight/simulation';
import { fieldKinds, type FieldStatus, type ProspectPicture } from '../lib/flight/ship-industry';
import { livingSol } from '../lib/world/system';
import { Navigation } from './guidance';
import { drawProspects, type ProspectLabel } from './prospect-chart';
import { mapHit } from './ship-rendezvous';
import { drawSolar, solarFrame } from './ship-solar';
import { JUPITER_FIT } from './ship-zoom';

// Records what a frame asks of the canvas. Rasterisation is the browser's.
function ink(clientWidth = 1200, clientHeight = 680) {
  const calls: Record<string, number> = {};
  const text: string[] = [];
  const dashes: number[][] = [];
  const fills: string[] = [];
  const strokes: string[] = [];
  const arcs: number[] = [];
  const count = (name: string) => () => {
    calls[name] = (calls[name] ?? 0) + 1;
  };
  const ctx = {
    canvas: { clientWidth, clientHeight },
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    save: count('save'),
    restore: count('restore'),
    translate: count('translate'),
    rotate: count('rotate'),
    beginPath: count('beginPath'),
    closePath: count('closePath'),
    arc: (_x: number, _y: number, r: number) => arcs.push(r),
    roundRect: count('roundRect'),
    moveTo: count('moveTo'),
    lineTo: count('lineTo'),
    fillRect: count('fillRect'),
    stroke() {
      strokes.push(String(this.strokeStyle));
    },
    fill() {
      fills.push(String(this.fillStyle));
    },
    fillText: (s: string) => text.push(s),
    setLineDash: (dash: number[]) => dashes.push(dash),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    measureText: (s: string) => ({ width: s.length * 6 }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, text, dashes, fills, strokes, arcs };
}

// A plan of the ecliptic at a pixel a thousand km, and a chart 400 px square.
const project = ([x, y]: Vec3) => ({ x: x / 1000, y: -y / 1000 });
const onChart = (p: { x: number; y: number }) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= 200;
const statuses: FieldStatus[] = ['unknown', 'scouting', 'barren', 'found', 'working', 'spent'];
const field = (n: number, status: FieldStatus, position: Vec3, kind: 'C' | 'S' | 'M' = 'M') => ({
  id: 'field/' + n,
  name: 'Field ' + n,
  kind,
  status,
  position,
});
const scout = (phase: 'outbound' | 'working' | 'inbound', position: Vec3, from = position, to = position) => ({
  craft: 'scout' as const,
  label: 'Scout · ' + phase,
  phase,
  position,
  from,
  to,
});
// Takes every name, as a chart with room to spare would.
function plates() {
  const taken: { name: string; detail: string; id: string; color: string }[] = [];
  const label: ProspectLabel = (_p, _gap, name, color, detail, id) => taken.push({ name, detail, id, color });
  return { taken, label };
}

it('gives every field on the chart one pick target on its mark, and none to a field off it', () => {
  const picture: ProspectPicture = {
    fields: [field(3, 'found', [120_000, -60_000, 9000]), field(4, 'found', [260_000, 0, 0])],
    craft: [],
  };
  const { hits } = drawProspects(ink().ctx, picture, project, onChart);
  expect(hits).toHaveLength(1);
  const [hit] = hits;
  expect(hit).toMatchObject({ id: 'field/3', x: 120, y: 60 });
  expect(hit.w).toBe(hit.h);
  expect(hit.w).toBeGreaterThanOrEqual(18);
  expect(hit.w).toBeLessThanOrEqual(44);
  expect(mapHit(hits, 126, 55)?.id).toBe('field/3');
  expect(mapHit(hits, 260, 0)).toBeUndefined();
});

it('draws a comet with both its tails away from the Sun, and its own game answers for a tap on it', () => {
  const page = ink(), lines: number[][] = [];
  Object.assign(page.ctx, { lineTo: (x: number, y: number) => lines.push([x, y]), quadraticCurveTo: () => {}, createLinearGradient: () => ({ addColorStop: () => {} }) });
  const comet = { id: 'comet-2', name: 'Comet Achterberg', color: '#9fe8ff', fresh: true, position: [150_000, 0, 0] as Vec3, going: [-500, 200, 0] as Vec3 };
  const { hits, names } = drawProspects(page.ctx, { fields: [], craft: [], comets: [comet, { ...comet, id: 'comet-3', position: [900_000, 0, 0] as Vec3 }] }, project, onChart);
  expect(hits).toEqual([expect.objectContaining({ id: 'mark/comet-2', x: 150, y: -0 })]);
  expect(lines).toHaveLength(2);
  for (const [x] of lines) expect(x).toBeGreaterThan(150);
  const { taken, label } = plates();
  names(label, []);
  expect(taken.map((t) => [t.name, t.id])).toEqual([['Comet Achterberg', 'mark/comet-2']]);
});

it('leaves the craft out of the pick targets, flying or on station', () => {
  const page = ink();
  const picture: ProspectPicture = {
    fields: [],
    craft: [
      scout('outbound', [40_000, 0, 0], [0, 0, 0], [150_000, 0, 0]),
      scout('working', [-90_000, 30_000, 0]),
      { ...scout('inbound', [0, 80_000, 0], [0, 160_000, 0], [0, 0, 0]), craft: 'harvester' },
    ],
  };
  expect(drawProspects(page.ctx, picture, project, onChart).hits).toEqual([]);
  // Three hulls all the same, each on its own dark edge.
  expect(page.fills.filter((color) => color === '#dcd9d1')).toHaveLength(3);
});

it('draws every status in its own ink without a throw', () => {
  const seen = new Set<string>();
  for (const status of statuses) {
    const page = ink();
    const picture = { fields: [field(1, status, [50_000, 50_000, 0], 'S')], craft: [] };
    expect(drawProspects(page.ctx, picture, project, onChart).hits).toHaveLength(1);
    expect(page.strokes.length).toBeGreaterThan(0);
    const filled = page.fills.includes(fieldKinds.S.color);
    expect(filled).toBe(status === 'found' || status === 'working');
    // Only a field a scout is bound for wears a dashed ring.
    expect(page.dashes.some((dash) => dash.length > 0)).toBe(status === 'scouting');
    expect(page.arcs).toHaveLength({ unknown: 0, scouting: 1, barren: 0, found: 1, working: 2, spent: 0 }[status]);
    // Barren and spent fields lose their class colour.
    expect(page.strokes.some((color) => color.startsWith(fieldKinds.S.color))).toBe(
      status !== 'barren' && status !== 'spent',
    );
    seen.add([page.fills, page.strokes, page.dashes, page.arcs].join('|'));
    expect(page.calls.save).toBe(page.calls.restore);
  }
  expect(seen.size).toBe(statuses.length);
});

it('draws the fields smaller for a chart wide enough to crowd them, on the same pick targets', () => {
  const picture: ProspectPicture = {
    fields: [field(1, 'working', [50_000, 0, 0]), field(2, 'scouting', [-50_000, 0, 0])],
    craft: [scout('working', [-50_000, 0, 0])],
  };
  const full = ink(),
    half = ink();
  const hits = drawProspects(full.ctx, picture, project, onChart).hits;
  expect(drawProspects(half.ctx, picture, project, onChart, 0.5).hits).toEqual(hits);
  // Two rings, a dashed ring, and the scout's pip, which stays large enough to see.
  expect(full.arcs).toEqual([8.5, 12, 8.5, 2.3]);
  expect(half.arcs).toEqual([4.25, 6, 4.25, 1.6]);
});

it('tracks a craft in flight along its leg, and not one on station or on a leg too short to see', () => {
  const dashed = (craft: ProspectPicture['craft']) => {
    const page = ink();
    drawProspects(page.ctx, { fields: [], craft }, project, onChart);
    return { runs: page.dashes.filter((dash) => dash.length > 0).length, strokes: page.strokes };
  };
  const flying = dashed([scout('outbound', [40_000, 0, 0], [0, 0, 0], [150_000, 0, 0])]);
  expect(flying.runs).toBe(1);
  // The run ahead, the leg flown, and the hull's edge.
  expect(flying.strokes).toEqual(['#dcd9d1b8', '#dcd9d15c', '#101216']);
  expect(dashed([scout('working', [40_000, 0, 0])]).runs).toBe(0);
  expect(dashed([scout('inbound', [10_000, 0, 0], [20_000, 0, 0], [0, 0, 0])]).runs).toBe(0);
  // Off the chart she still shows the way in, without a wake or a hull.
  const away = dashed([scout('inbound', [400_000, 0, 0], [500_000, 0, 0], [0, 0, 0])]);
  expect(away.strokes).toEqual(['#dcd9d1b8']);
});

it('heads a craft along its leg', () => {
  const turns: number[] = [];
  const page = ink();
  (page.ctx as unknown as { rotate: (a: number) => void }).rotate = (a) => turns.push(a);
  const craft = [scout('outbound', [0, 40_000, 0], [0, 0, 0], [0, 150_000, 0])];
  drawProspects(page.ctx, { fields: [], craft }, project, onChart);
  // North on this plan is up the screen.
  expect(turns).toEqual([-Math.PI / 2]);
});

it('names the fields in hand first, with what a craft on station is doing there', () => {
  const picture: ProspectPicture = {
    fields: [
      field(1, 'unknown', [-150_000, -150_000, 0]),
      field(2, 'found', [0, 100_000, 0]),
      field(3, 'working', [100_000, 0, 0]),
      field(4, 'scouting', [-100_000, 0, 0]),
      field(5, 'found', [900_000, 0, 0]),
    ],
    craft: [
      { ...scout('working', [100_000, 0, 0]), craft: 'harvester', label: 'Harvester · Loading' },
      scout('outbound', [-40_000, 0, 0], [0, 0, 0], [-100_000, 0, 0]),
    ],
  };
  const { taken, label } = plates();
  const blocked: { x: number; y: number; w: number; h: number }[] = [];
  drawProspects(ink().ctx, picture, project, onChart).names(label, blocked);
  expect(taken.map(({ name }) => name)).toEqual(['Field 3', 'Field 4', 'Field 2', 'Scout · outbound', 'Field 1']);
  expect(taken[0]).toMatchObject({ detail: 'Harvester · Loading', id: 'field/3', color: fieldKinds.M.color });
  // A craft's own plate is not a pick target, and an idle field's name is dim.
  expect(taken[3].id).toBe('');
  expect(taken[4]).toMatchObject({ id: 'field/1', color: '#a0a2a7' });
  // Every mark on the chart keeps its own room: four fields and the scout in flight.
  expect(blocked).toHaveLength(5);

  // A brief chart keeps the name and drops the second line.
  const brief = plates();
  drawProspects(ink().ctx, picture, project, onChart).names(brief.label, [], true);
  expect(brief.taken[0]).toMatchObject({ name: 'Field 3', detail: '' });
});

it('falls back to the bare name when the longer plate finds no room', () => {
  const picture: ProspectPicture = {
    fields: [field(3, 'working', [100_000, 0, 0])],
    craft: [{ ...scout('working', [100_000, 0, 0]), craft: 'harvester' }],
  };
  const asked: string[] = [];
  drawProspects(ink().ctx, picture, project, onChart).names((_p, _gap, name, _color, detail) => {
    asked.push(name + '|' + detail);
    return !detail;
  }, []);
  expect(asked).toEqual(['Field 3|Scout · working', 'Field 3|']);
});

it('names an idle field only where the belt is spread out enough to tell whose name it is', () => {
  const crowded: ProspectPicture = {
    fields: [
      field(1, 'unknown', [0, 0, 0]),
      field(2, 'barren', [12_000, 0, 0]),
      field(3, 'spent', [150_000, 0, 0]),
      field(4, 'found', [-150_000, 0, 0]),
      field(5, 'found', [-140_000, 0, 0]),
    ],
    craft: [],
  };
  const { taken, label } = plates();
  drawProspects(ink().ctx, crowded, project, onChart).names(label, []);
  expect(taken.map(({ id }) => id)).toEqual(['field/4', 'field/5', 'field/3']);
});

const snapshot = () =>
  new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, 'moon', true).snapshot();

it('puts the fields on the solar chart under its worlds and names them after its own', () => {
  const s = snapshot();
  const frame = solarFrame(s, 1200, 680, JUPITER_FIT, 0, false);
  const jupiter = s.bodies.find(({ body }) => body.id === 'jupiter')!;
  const picture: ProspectPicture = {
    fields: [
      field(0, 'found', [0, -2.6 * AU_KM, 0]),
      // Behind Jupiter's own mark, and far outside the chart.
      field(1, 'unknown', jupiter.position),
      field(2, 'found', [0, 90 * AU_KM, 0]),
    ],
    craft: [scout('outbound', [0, -1.8 * AU_KM, 0], s.state.position, [0, -2.6 * AU_KM, 0])],
  };
  const page = ink();
  const hits = drawSolar(page.ctx, frame, s, false, true, false, [], false, undefined, picture);
  const at = frame.project(picture.fields[0].position);
  const [mark, plate] = hits.filter((hit) => hit.id === 'field/0');
  expect(mark).toMatchObject(at);
  expect(mapHit(hits, at.x, at.y)?.id).toBe('field/0');
  // The name plate picks the field too, as a world's does.
  expect(mapHit(hits, plate.x, plate.y)?.id).toBe('field/0');
  expect(hits.some((hit) => hit.id === 'field/2')).toBe(false);
  expect(hits.filter((hit) => hit.id.startsWith('Scout'))).toEqual([]);
  // A world keeps the pick where a field lies under it.
  const world = frame.project(jupiter.position);
  expect(hits.some((hit) => hit.id === 'field/1')).toBe(true);
  expect(mapHit(hits, world.x, world.y)?.id).toBe('jupiter');
  expect(page.text.indexOf('Field 0')).toBeGreaterThan(page.text.indexOf('Jupiter'));
  expect(page.text).toContain('Scout · outbound');

  // Without the names the marks are still there to pick.
  const bare = drawSolar(ink().ctx, frame, s, false, false, false, [], false, undefined, picture);
  expect(bare.filter((hit) => hit.id.startsWith('field/')).map((hit) => hit.id)).toEqual(['field/0', 'field/1']);
  // And the chart draws as it did without the layer.
  expect(
    drawSolar(ink().ctx, frame, s, false, false, false, [], false).some((hit) => hit.id.startsWith('field/')),
  ).toBe(false);
});
