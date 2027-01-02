import { stations } from './aurora/profile';
import { canonFleet } from './canon-fleet';
import { outline as simurghOutline } from './carrier/ship';
import { ofCraft } from './craft/plans';
import { isJungShip, jungFleet } from './jung-fleet';
import type { BattleKind, BattleModel } from './vessel-battle';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../lib/flight/ranges';

// A plan view, bow to the right, in hundredths of the hull length. These
// are recognition marks. Neither the physics nor the ship meshes change size.
type Paint = 'hull' | 'shade' | 'deck' | 'stripe' | 'glass' | 'light';
type Plate = { paint: Paint; points: number[] };
type Drawing = Plate[];
export type Mark = BattleModel | 'unknown';
const marks = new Map<Mark, Drawing>();
/** A craft that is broader than she is long is drawn smaller, so that her wings stay on the plate. */
const fitted = (half: readonly number[]) => {
  const size = Math.min(1, 48 / Math.max(...half.filter((_, i) => i % 2)));
  return size < 1 ? half.map((n) => n * size) : half;
};
const wings = {
  ...ofCraft((plan) => fitted(plan.outline)),
  jung: [50, 0, 36, 5, 23, 5, 10, 20, 8, 8, -7, 12, -30, 42, -37, 42, -27, 17, -49, 14, -43, 0],
  'jung-bomber': [50, 0, 29, 13, -27, 43, -43, 36, -34, 20, -48, 17, -38, 0],
  'jung-drone': [50, 0, 0, 12, -8, 42, -24, 36, -22, 9, -46, 8, -47, 0],
  petrel: [50, 0, 42, 14, 20, 19, 3, 37, -29, 37, -31, 18, -45, 15, -45, 0],
  seiiki: [46, 0, 41, 14, 4, 24, 9, 36, -34, 36, -34, 24, -45, 12, -45, 0],
};
const rounds = {
  Missiles: [50, 0, 22, 10, -16, 10, -46, 25, -39, 0],
  Torpedoes: [50, 0, 34, 18, -35, 18, -45, 11, -45, 0],
  Slugs: [50, 0, 15, 9, -50, 5, -50, 0],
  Drones: [49, 0, 1, 14, -2, 36, -35, 29, -19, 10, -43, 0],
};

function listed<T extends object>(table: T, model: Mark): model is Mark & keyof T {
  return Object.hasOwn(table, model);
}

function makeDrawing(model: Mark): Drawing {
  const parts: Drawing = [];
  const add = (paint: Paint, ...points: number[]) => parts.push({ paint, points });
  const panel = (paint: Paint, x: number, y: number, w: number, h: number) =>
    add(paint, x, y, x + w, y, x + w, y + h, x, y + h);
  const mirror = (points: readonly number[]) => points.map((n, i) => (i % 2 ? -n : n));
  const body = (half: readonly number[]) => {
    const other = mirror(half);
    const all = [...half];
    for (let i = other.length - 2; i >= 0; i -= 2) all.push(other[i], other[i + 1]);
    add('hull', ...all);
    add('shade', ...half, half.at(-2)!, 0, half[0], 0);
  };
  if (model === 'unknown') {
    add('hull', -46, 0, 0, -40, 46, 0, 0, 40);
    add('glass', -26, 0, 0, -22, 26, 0, 0, 22);
  } else if (listed(rounds, model)) {
    body(rounds[model]);
    panel('glass', -23, -5, 39, 10);
    panel('light', -43, -6, 9, 12);
  } else if (listed(wings, model)) {
    body(wings[model]);
    if (model === 'corinari') {
      // A broad shell between two engines that stand on the wings.
      for (const s of [-1, 1]) {
        add('stripe', -12, s * 39, -25, s * 42, -25, s * 46, -15, s * 43);
        add('deck', -2, s * 16, -23, s * 17, -23, s * 27, -4, s * 27);
        add('glass', 0, s * 16, -4, s * 16, -7, s * 27, -3, s * 27);
        panel('light', -27, s * 21 - 4, 4, 8);
      }
      add('deck', 6, -9, 6, 9, -25, 13, -25, -13);
      add('glass', 21, 0, 15, -3, 9, 0, 15, 3);
      return parts;
    }
    for (const s of [-1, 1]) {
      add('deck', 10, s * 7, -30, s * 33, -16, s * 12, -32, s * 8);
      add('stripe', 6, s * 10, -30, s * 34, -23, s * 30);
      if (model === 'falcon') {
        panel('glass', -33, s * 20 - 3, 64, 6);
        panel('light', -29, s * 20 - 2, 42, 2);
      }
      panel('glass', -42, s * 7 - 4, 22, 8);
      panel('light', -46, s * 7 - 3, 6, 6);
    }
    add('deck', 42, 0, 5, -7, -33, 0, 5, 7);
    add('glass', 29, 0, 9, -5, -6, 0, 9, 5);
    add('light', 22, -1, 10, -3, 6, -1);
  } else if (model === 'ton-emora') {
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4;
      const arm = (r: number, d: number) => [r * Math.cos(a) - d * Math.sin(a), r * Math.sin(a) + d * Math.cos(a)];
      add('hull', 0, 0, ...arm(46, -9), ...arm(50, 0), ...arm(46, 9));
      add('glass', ...arm(17, -3), ...arm(44, -2), ...arm(44, 2), ...arm(17, 3));
    }
    add('light', -14, 0, 0, -14, 14, 0, 0, 14);
  } else if (model === 'karuzara') {
    add('hull', -48, -12, -31, -32, 4, -41, 39, -25, 48, 3, 28, 33, -9, 41, -37, 23);
    add('shade', -48, -12, -6, -7, 39, -25, 48, 3, 28, 33, -9, 41, -37, 23);
    add('glass', -37, 1, 25, -13, 37, 8, -23, 24);
    for (const x of [-23, -10, 3, 16]) panel('light', x, -x * 0.22, 6, 11);
  } else {
    // Reuse the stations measured for the 3D hulls. Widen very narrow
    // beams for legibility and give the protruding fittings their own plates.
    if (model === 'aurora') {
      body(stations.map(([x, y]) => [x * 0.42, y * 0.51]).reverse().flat());
    } else if (model === 'wayfarer' || model === 'vigil') {
      body([50, 0, 42, 8, -17, 8, -25, 15, -47, 15, -41, 0]);
    } else if (model === 'simurgh') {
      body(simurghOutline);
    } else {
      const sections = isJungShip(model) ? jungFleet[model].outline : canonFleet[model].stations;
      const factor = Math.min(0.28, Math.max(0.115, 18 / Math.max(...sections.map(([y]) => y))));
      body(sections.flatMap(([y], i) => [50 - (i * 100) / (sections.length - 1), y * factor]));
    }
    if (model === 'vigil' || model === 'jung-picket') {
      panel('hull', -9, -30, 9, 60);
      panel('stripe', -6, -30, 3, 60);
    }
    for (const s of [-1, 1]) {
      const rail = (x: number, y: number, w: number, h: number) => {
        panel('hull', x, s * y - h / 2, w, h);
        panel('glass', x + 3, s * y - 2, w - 6, 4);
      };
      switch (model) {
        case 'jung-carrier': rail(-35, 14, 76, 11); break;
        case 'jung-battleship': rail(-39, 18, 54, 12); break;
        case 'jung-frigate': rail(5, 11, 45, 8); break;
        case 'jung-gunboat': rail(-12, 19, 62, 9); break;
        case 'jung-station': rail(-47, 23, 94, 20); break;
        case 'jung-tug': panel('stripe', 32, s * 17 - 16, 10, 32); break;
        case 'jung-corvette': rail(-48, 17, 38, 12); break;
        case 'jung-engineer': rail(-28, 16, 74, 10); break;
        case 'jung-miner': rail(18, 16, 28, 14); break;
        case 'jung-striker': rail(-39, 15, 34, 9); break;
        case 'jung-cruiser': rail(-19, 18, 31, 10); break;
        case 'jung-destroyer': rail(-36, 14, 51, 8); break;
        case 'jung-launcher': case 'jung-tanker': case 'wayfarer':
          for (const x of [-26, -5, 16]) rail(x, 14, 16, model === 'jung-tanker' ? 16 : 10);
          break;
        case 'jung-troopship': rail(-26, 15, 53, 12); break;
        case 'battleship': rail(-42, 22, 24, 8); rail(20, 20, 22, 8); break;
        case 'intrepid': case 'defender': rail(-41, 15, model === 'intrepid' ? 48 : 31, 11); break;
        case 'cruiser': case 'avendahl': panel('stripe', 25, s * 11 - 8, 8, 16); break;
      }
      if (model !== 'jung-station') panel('light', -47, s * 7 - 4, 6, 8);
    }
    panel('glass', -35, -5, 65, 10);
    panel('deck', -23, -3, 34, 6);
    if (model === 'jung-engineer') panel('glass', -14, -10, 64, 20);
    if (model === 'jung-launcher' || model === 'scout' || model === 'jung-miner') {
      for (const x of [-26, -12, 2, 16]) panel('light', x, -4, 6, 8);
    } else {
      panel('stripe', -7, -9, 7, 18);
      panel('light', 13, -2, 11, 4);
    }
  }
  return parts;
}

export function drawing(model: Mark) {
  let parts = marks.get(model);
  if (!parts) marks.set(model, (parts = makeDrawing(model)));
  return parts;
}

// A readable minimum at each zoom, including small craft a long way
// from the camera. Full-size meshes take over separately on the 3D chart.
export function markSize(kind: BattleKind, radiusKm: number, selected = false, inset = false) {
  const level = inset ? 0 : radiusKm <= 8 ? 4 : radiusKm <= 64 ? 3 :
    radiusKm <= 2 * FIGHTER_RANGE ? 2 : radiusKm <= 2 * SORTIE_RANGE ? 1 : 0;
  const ship = kind === 'Ship';
  const craft = kind === 'Fighter' || kind === 'Shuttle' || kind === 'Scout' || kind === 'Sensor';
  const base = ship ? [14, 19, 26, 36, 48] : craft ? [10, 13, 17, 22, 30] : [7, 9, 11, 14, 17];
  return base[level] + (selected && !inset ? 5 : 0);
}

export function plateColor(paint: Paint, color: string) {
  switch (paint) {
    case 'hull': return color;
    case 'shade': return '#000a1c66';
    case 'deck': return '#effaff';
    case 'stripe': return '#fff1b0';
    case 'glass': return '#102239';
    case 'light': return '#d9ffff';
  }
}

export function paintMark(ctx: CanvasRenderingContext2D, model: Mark, color: string, pixels: number) {
  ctx.save();
  ctx.scale(pixels / 100, pixels / 100);
  ctx.lineJoin = 'round';
  ctx.shadowBlur = 0;
  for (const { paint, points } of drawing(model)) {
    if (pixels < 15 && paint !== 'hull') continue;
    if (pixels < 25 && (paint === 'deck' || paint === 'stripe')) continue;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    if (paint === 'hull') {
      ctx.lineWidth = 250 / pixels;
      ctx.strokeStyle = '#010919e0';
      ctx.stroke();
    }
    ctx.fillStyle = plateColor(paint, color);
    ctx.fill();
  }
  ctx.restore();
}
