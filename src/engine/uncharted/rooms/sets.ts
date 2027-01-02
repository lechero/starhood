import { goodsNames, prices } from '../../../lib/uncharted/goods';
import { towns, type Town } from '../../../lib/uncharted/towns';
import type { GoodsId, PlaceId } from '../../../lib/uncharted/types';
import { DEPTH, HEIGHT, css, dice, painted, shade, type Opening, type Stage } from './kit';
import type { Look } from './looks';
import { ownThing } from './own';

// The six rooms. Each is the same shell with other things in it: the wall,
// a window on the world, the counter on the left where the keeper stands,
// and to the right the three to five things that say what the place is.
//
// The camera sees the wall from X = -7 to 7, and less of the room the nearer
// a thing stands: at Y it sees 0.7 × (Y + 4) to either side.

export interface Dressed {
  town: Town;
  look: Look;
  place: PlaceId;
  /** What the place is called at this port. */
  title: string;
  /** The owner's colour, as a number. */
  ink: number;
}
/** What a set leaves for the stage to finish: its window, what stands outside it, and room for the port's own thing. */
export interface Built {
  window: Opening;
  /** A ship at the pier, a hull on the slip, or only the world. */
  outside: 'world' | 'pier' | 'slip';
  /** A free piece of wall: its middle, and how wide and high a notice there may be. */
  wall: [x: number, z: number, wide: number, high: number];
  /** A free piece of floor. */
  floor: [x: number, y: number];
}

const paper = 0xe9e2cf,
  brass = 0xc9a24a,
  steel = 0x8d97a5,
  dark = 0x141a22,
  wood = 0x6b4a30;
const mono = (px: number, weight = 600) => `${weight} ${px}px ui-monospace, Menlo, monospace`;
const sans = (px: number, weight = 600) => `${weight} ${px}px system-ui, Helvetica, sans-serif`;
/** Under the name of the place, over the keeper's head. */
const underName: Built['wall'] = [-3.55, 3.05, 2.3, 0.52];

/** The wall with its window, the floor, the ceiling and its lamps. */
function shell(s: Stage, d: Dressed, win: Opening, ribs = true) {
  const { p } = s,
    L = d.look;
  p.box(0, 1, -0.1, 22, 12, 0.2, L.floor);
  for (let x = -9; x <= 9; x += 1.5) p.box(x, 1, 0.004, 0.03, 12, 0.008, shade(L.floor, 0.72));
  for (let y = -3; y <= 5; y += 1.5) p.box(0, y, 0.004, 22, 0.03, 0.008, shade(L.floor, 0.72));
  p.box(0, 1, HEIGHT + 0.1, 22, 12, 0.2, L.ceiling);
  for (const x of [-4.4, 0, 4.4]) {
    p.box(x, 4.5, HEIGHT - 0.05, 2.6, 0.6, 0.1, shade(L.ceiling, 1.5));
    p.box(x, 4.5, HEIGHT - 0.11, 2.3, 0.36, 0.03, L.key, 0, true);
  }
  // A duct along the ceiling, where the wall meets it.
  p.box(0, DEPTH - 0.3, HEIGHT - 0.17, 22, 0.5, 0.3, shade(L.ceiling, 1.35));
  // The wall in four pieces round the window, with a darker foot and a rail in the owner's colour.
  const left = win.x - win.wide / 2,
    right = win.x + win.wide / 2,
    low = win.z - win.high / 2,
    top = win.z + win.high / 2,
    y = DEPTH + 0.2;
  p.box((left - 11) / 2, y, HEIGHT / 2, left + 11, 0.4, HEIGHT, L.wall);
  p.box((right + 11) / 2, y, HEIGHT / 2, 11 - right, 0.4, HEIGHT, L.wall);
  p.box(win.x, y, low / 2, win.wide, 0.4, low, L.wall);
  p.box(win.x, y, (top + HEIGHT) / 2, win.wide, 0.4, HEIGHT - top, L.wall);
  const foot = Math.min(1, low - 0.14);
  p.box(0, DEPTH - 0.02, foot / 2, 22, 0.05, foot, L.dado);
  p.box(0, DEPTH - 0.05, foot + 0.03, 22, 0.06, 0.06, shade(d.ink, 0.8));
  p.box(0, DEPTH - 0.05, 0.05, 22, 0.05, 0.03, d.ink, 0, true);
  // The frame of the window, and bars across the glass.
  const frame = shade(L.wall, 0.42);
  for (const side of [-1, 1]) {
    p.box(win.x + (side * (win.wide + 0.14)) / 2, DEPTH - 0.03, win.z, 0.16, 0.14, win.high + 0.3, frame);
    p.box(win.x, DEPTH - 0.03, win.z + (side * (win.high + 0.14)) / 2, win.wide + 0.3, 0.14, 0.16, frame);
  }
  const panes = Math.max(2, Math.round(win.wide / 1.5));
  for (let i = 1; i < panes; i++) p.box(left + (i * win.wide) / panes, DEPTH + 0.05, win.z, 0.06, 0.07, win.high, frame);
  p.box(win.x, DEPTH - 0.14, low - 0.1, win.wide + 0.36, 0.3, 0.07, shade(L.wall, 0.6));
  // A rib in the wall beside the window, and one at the far end. The keeper's end is left plain.
  if (ribs) for (const x of [right + 0.45, 6.85]) p.box(x, DEPTH - 0.06, HEIGHT / 2, 0.2, 0.12, HEIGHT, shade(L.wall, 0.8));
  s.glaze(win, L.fill);
}

/** The name of the place, lettered over the counter. */
function nameBoard(s: Stage, d: Dressed, x = -3.55, z = 3.68) {
  const ink = css(d.ink);
  s.hang(
    painted(2.5, 0.5, (pen, w, h) => {
      pen.fillStyle = '#0b131d';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = ink;
      pen.fillRect(0, 0, w, h * 0.09);
      pen.fillRect(0, h * 0.91, w, h * 0.09);
      pen.fillStyle = '#eef6ff';
      pen.font = sans(h * 0.5, 700);
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(d.title.toUpperCase(), w / 2, h * 0.53, w * 0.9);
    }),
    x,
    z,
    2.5,
    0.5,
    true,
    0.06,
  );
  s.p.box(x, DEPTH - 0.03, z, 2.62, 0.05, 0.62, dark);
}

/** The counter along the left, with a lit lip in the owner's colour. Its front is at Y = 1. */
function counter(s: Stage, d: Dressed, to = 0.2, top = shade(d.look.counter, 1.9)) {
  const { p } = s,
    from = -9.5,
    wide = to - from,
    x = (from + to) / 2;
  p.box(x, 1.42, 0.5, wide, 0.84, 1, d.look.counter);
  p.box(x, 1.4, 1.035, wide + 0.12, 0.98, 0.07, top);
  p.box(x, 0.975, 0.93, wide, 0.03, 0.035, d.ink, 0, true);
  p.box(x, 0.985, 0.07, wide, 0.03, 0.14, shade(d.look.counter, 0.5));
  for (let seam = to - 0.9; seam > from; seam -= 1.1) p.box(seam, 0.99, 0.5, 0.025, 0.02, 0.7, shade(d.look.counter, 0.68));
  for (let panel = to - 0.45; panel > from; panel -= 1.1) p.box(panel, 0.992, 0.5, 0.86, 0.012, 0.56, shade(d.look.counter, 1.16));
  return 1.07;
}

/** A screen of rows in the owner's colour: a title, and under it lines of words set in columns. */
function rowsBoard(wide: number, high: number, title: string, ink: string, heads: string[], rows: { words: string[]; tone?: string }[], at: number[]) {
  return painted(wide, high, (pen, w, h) => {
    pen.fillStyle = '#050b12';
    pen.fillRect(0, 0, w, h);
    const line = h / (rows.length + 2.9);
    pen.fillStyle = ink;
    pen.fillRect(0, 0, w, line * 1.25);
    pen.fillStyle = '#04101c';
    pen.font = sans(line * 0.74, 800);
    pen.textBaseline = 'middle';
    pen.fillText(title, w * 0.03, line * 0.66, w * 0.94);
    pen.font = mono(line * 0.44);
    pen.fillStyle = ink;
    heads.forEach((head, i) => pen.fillText(head, w * at[i], line * 1.78));
    rows.forEach((row, r) => {
      const y = line * (2.75 + r);
      if (r % 2 === 0) {
        pen.fillStyle = '#0c1826';
        pen.fillRect(w * 0.015, y - line * 0.45, w * 0.97, line * 0.9);
      }
      pen.font = mono(line * 0.6, 700);
      row.words.forEach((word, i) => {
        pen.fillStyle = i === row.words.length - 1 ? (row.tone ?? '#ffd98a') : '#eaf3ff';
        pen.fillText(word, w * at[i], y, w * ((at[i + 1] ?? 0.99) - at[i]) - 6);
      });
    });
  });
}

/** A cargo pod with its lugs and a band in the colour of what it holds. */
function pod(s: Stage, x: number, y: number, z: number, band: number, size = 1) {
  const { p } = s;
  p.box(x, y, z + size / 2, size * 1.25, size, size, 0x77808c);
  p.box(x, y, z + size * 0.62, size * 1.27, size * 1.02, size * 0.2, band);
  for (const side of [-1, 1]) {
    p.box(x + side * size * 0.5, y, z + size / 2, size * 0.07, size * 1.04, size * 1.02, 0x4b535e);
    p.box(x + side * size * 0.3, y, z + size + 0.03, size * 0.16, size * 0.3, 0.07, 0x2b3038);
  }
}
export const cargo: Record<GoodsId, number> = {
  machinery: 0xf5a524,
  food: 0x7bd88f,
  propellant: 0x8be4ff,
  ice: 0xdff6ff,
  metals: 0xb9c2cf,
  hydrate: 0x8f7bd8,
  'iron-nickel': 0xc77b4a,
  basalt: 0x5a5f6a,
  pgm: 0xf2e9c4,
  optics: 0x629fff,
  electronics: 0x3fc98a,
  ceramics: 0xffddaa,
  filters: 0x6bb993,
  cells: 0xe6b535,
  ammonia: 0xe4ebaa,
  tar: 0x4a4352,
  cobalt: 0x4f78e6,
  pallasite: 0xb2d66a,
  deuterium: 0xa893ff,
  glass: 0x9fe6dc,
  plastics: 0xf07aa5,
  alloy: 0x8478ad,
  sheet: 0x3550a8,
  bits: 0xffd535,
  medicine: 0xf04e4e,
  sections: 0xff8540,
  drones: 0xbbe83c,
  helium3: 0xff9ad5,
  nitrogen: 0xc9dcff,
  tholin: 0xa5442c,
  'comet-ice': 0x9ff5ff,
  ilmenite: 0x5c5868,
  sulfur: 0xf6de4a,
  methane: 0xf0a04e,
  oxygen: 0x86c6ff,
  'reactor-fuel': 0xff7350,
  titanium: 0xa8c0e6,
  silicon: 0x5a70a6,
};

/** Harbour office: a departure board with real destinations, a rack of ship papers, a window on the piers. */
function harbour(s: Stage, d: Dressed): Built {
  const { p } = s,
    win = { x: 0.2, z: 2.25, wide: 4, high: 2 };
  shell(s, d, win);
  const top = counter(s, d);
  // Where she can go from here, with the berth and the hour.
  const calls = [...d.town.lanes, ...(d.town.far ?? [])].slice(0, 6),
    roll = dice(d.town.name.length * 77 + 5),
    states = ['BOARDING', 'ON TIME', 'FUELLING', 'ON TIME', 'CUSTOMS', 'DELAYED'];
  s.hang(
    rowsBoard(
      3.6,
      2,
      'DEPARTURES',
      css(d.ink),
      ['TO', 'BERTH', 'TIME', ''],
      calls.map((id, i) => ({
        words: [
          towns[id].name.toUpperCase(),
          String.fromCharCode(65 + Math.floor(roll() * 6)) + (1 + Math.floor(roll() * 8)),
          String(5 + i * 3).padStart(2, '0') + ':' + String(Math.floor(roll() * 6) * 10).padStart(2, '0'),
          states[i],
        ],
        tone: states[i] === 'DELAYED' ? '#ff8f7a' : states[i] === 'BOARDING' ? '#7be0a4' : '#ffd98a',
      })),
      [0.03, 0.5, 0.64, 0.79],
    ),
    4.5,
    2.95,
    3.6,
    2,
    true,
    0.09,
  );
  p.box(4.5, DEPTH - 0.04, 2.95, 3.76, 0.08, 2.16, dark);
  // The rack of ship papers: pigeonholes, each with rolls or folders.
  const tones = [paper, 0xd9c9a0, d.ink, 0xc96a4a, 0x9fb8d8, paper];
  p.box(4.5, DEPTH - 0.24, 0.9, 3.5, 0.46, 1.5, wood);
  for (let col = 0; col < 8; col++)
    for (let row = 0; row < 4; row++) {
      const x = 4.5 - 1.53 + col * 0.437,
        z = 0.34 + row * 0.37;
      p.box(x, DEPTH - 0.46, z, 0.38, 0.06, 0.31, shade(wood, 0.35));
      if (roll() < 0.82) {
        const tone = tones[Math.floor(roll() * tones.length)];
        if (roll() < 0.5) for (let n = 0; n < 3; n++) p.box(x - 0.1 + n * 0.1, DEPTH - 0.5, z - 0.03, 0.06, 0.1, 0.22 + 0.05 * roll(), shade(tone, 0.8 + 0.3 * roll()));
        else p.beam([x, DEPTH - 0.62, z - 0.06], [x, DEPTH - 0.3, z - 0.06], 0.07, tone, false, true);
      }
    }
  // On the counter: the screen of the berth book, a bell and a ledger.
  p.box(-1.1, 1.55, top + 0.2, 0.62, 0.05, 0.4, dark, -0.12);
  p.box(-1.1, 1.52, top + 0.2, 0.56, 0.02, 0.34, d.ink, -0.12, true);
  p.sphere(-0.5, 1.25, top + 0.07, 0.09, 0.09, 0.08, brass);
  p.disc(-0.5, 1.25, top + 0.16, 0.02, 0.05, brass);
  p.box(-0.15, 1.4, top + 0.03, 0.5, 0.36, 0.05, 0x2c3a54, 0.2);
  p.box(-0.15, 1.4, top + 0.06, 0.44, 0.3, 0.02, paper, 0.2);
  // A clock over the window: the harbour runs by the minute.
  s.hang(
    painted(0.6, 0.6, (pen, w) => {
      pen.fillStyle = '#0b131d';
      pen.fillRect(0, 0, w, w);
      pen.fillStyle = '#eef3f8';
      pen.beginPath();
      pen.arc(w / 2, w / 2, w * 0.45, 0, 7);
      pen.fill();
      pen.strokeStyle = '#0b131d';
      pen.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        pen.lineWidth = w * 0.02;
        pen.beginPath();
        pen.moveTo(w / 2 + Math.sin(a) * w * 0.36, w / 2 - Math.cos(a) * w * 0.36);
        pen.lineTo(w / 2 + Math.sin(a) * w * 0.42, w / 2 - Math.cos(a) * w * 0.42);
        pen.stroke();
      }
      for (const [a, long, thick] of [
        [1.05, 0.24, 0.045],
        [4.4, 0.36, 0.03],
      ]) {
        pen.lineWidth = w * thick;
        pen.beginPath();
        pen.moveTo(w / 2, w / 2);
        pen.lineTo(w / 2 + Math.sin(a) * w * long, w / 2 - Math.cos(a) * w * long);
        pen.stroke();
      }
    }),
    0.2,
    3.74,
    0.54,
    0.54,
    false,
    0.05,
  );
  return { window: win, outside: 'pier', wall: underName, floor: [2.5, 2.3] };
}

/** Exchange: a price board, stacked pods with their marks, a weighing frame. */
function exchange(s: Stage, d: Dressed): Built {
  const { p } = s,
    win = { x: -0.5, z: 2.35, wide: 3, high: 1.9 };
  shell(s, d, win);
  const top = counter(s, d);
  const lots = Object.entries(prices[d.town.id]) as [GoodsId, [number, string]][],
    roll = dice(d.town.name.length * 31 + 3);
  s.hang(
    rowsBoard(
      3.7,
      1.9,
      d.town.name.toUpperCase() + ' · CR A POD',
      css(d.ink),
      ['GOODS', 'PRICE', ''],
      lots.slice(0, 7).map(([goods, [price]]) => {
        const up = roll() < 0.5;
        return { words: [goodsNames[goods].toUpperCase(), String(price), (up ? '▲ ' : '▼ ') + (1 + Math.floor(roll() * 9))], tone: up ? '#7be0a4' : '#ff8f7a' };
      }),
      [0.03, 0.6, 0.8],
    ),
    4.55,
    3,
    3.7,
    1.9,
    true,
    0.09,
  );
  p.box(4.55, DEPTH - 0.04, 3, 3.86, 0.08, 2.06, dark);
  // Pods stacked against the wall, three and two, each with the band of what it holds.
  const held = [...d.town.sells, ...d.town.wants];
  let n = 0;
  for (const [row, count] of [3, 2].entries())
    for (let i = 0; i < count; i++) pod(s, 2.95 + row * 0.6 + i * 1.2, 5.2, row * 0.99, cargo[held[n++ % held.length]], 0.92);
  // The weighing frame: two posts, a beam, a pod on the pan and a dial that says what it weighs.
  const fx = 0.85,
    fy = 3.2;
  for (const side of [-1, 1]) {
    p.box(fx + side * 0.85, fy, 1.2, 0.13, 0.13, 2.4, 0xf5a524);
    p.box(fx + side * 0.85, fy, 0.05, 0.46, 0.66, 0.1, 0x3a4250);
  }
  p.box(fx, fy, 2.44, 1.96, 0.18, 0.17, 0xf5a524);
  for (const [dx, dy] of [
    [-0.5, -0.4],
    [0.5, -0.4],
    [-0.5, 0.4],
    [0.5, 0.4],
  ])
    p.beam([fx + dx, fy + dy, 0.6], [fx, fy, 2.05], 0.013, steel);
  p.beam([fx, fy, 2.05], [fx, fy, 2.38], 0.03, steel);
  p.box(fx, fy, 0.57, 1.2, 1, 0.07, 0x3a4250);
  pod(s, fx, fy, 0.61, cargo[held[0]], 0.8);
  p.disc(fx + 0.85, fy - 0.08, 1.95, 0.27, 0.02, 0x3a4250);
  const dial = s.hang(
    painted(0.5, 0.5, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      pen.fillStyle = '#f2ecd8';
      pen.beginPath();
      pen.arc(w / 2, w / 2, w * 0.48, 0, 7);
      pen.fill();
      pen.strokeStyle = '#1a2230';
      pen.lineWidth = w * 0.04;
      pen.stroke();
      for (let i = 0; i <= 10; i++) {
        const a = -2.2 + i * 0.44;
        pen.lineWidth = w * 0.02;
        pen.beginPath();
        pen.moveTo(w / 2 + Math.sin(a) * w * 0.34, w / 2 - Math.cos(a) * w * 0.34);
        pen.lineTo(w / 2 + Math.sin(a) * w * 0.42, w / 2 - Math.cos(a) * w * 0.42);
        pen.stroke();
      }
      pen.strokeStyle = '#c8372a';
      pen.lineWidth = w * 0.035;
      pen.beginPath();
      pen.moveTo(w / 2, w / 2);
      pen.lineTo(w / 2 + Math.sin(0.7) * w * 0.36, w / 2 - Math.cos(0.7) * w * 0.36);
      pen.stroke();
    }),
    fx + 0.85,
    1.95,
    0.5,
    0.5,
    false,
    0,
    fy - 0.1,
  );
  dial.material.transparent = true;
  // On the counter: a tally screen and sample jars of what is traded here.
  p.box(-1.05, 1.55, top + 0.18, 0.7, 0.05, 0.36, dark, -0.12);
  p.box(-1.05, 1.52, top + 0.18, 0.64, 0.02, 0.3, 0x7be0a4, -0.12, true);
  held.slice(0, 4).forEach((goods, i) => {
    p.disc(-0.5 + i * 0.2, 1.3, top + 0.09, 0.065, 0.18, cargo[goods]);
    p.disc(-0.5 + i * 0.2, 1.3, top + 0.19, 0.07, 0.03, 0x2b3038);
  });
  return { window: win, outside: 'world', wall: underName, floor: [3.3, 2.5] };
}

/** Shipyard: a gallery window on a slip with a hull in it, a parts cage, a crane hook. */
function yard(s: Stage, d: Dressed): Built {
  const { p } = s,
    win = { x: 2.45, z: 2.4, wide: 7.5, high: 2.2 };
  shell(s, d, win, false);
  const top = counter(s, d, -2);
  // Hazard paint along the foot of the gallery.
  for (let i = 0; i < 19; i++) p.box(-1.2 + i * 0.4, DEPTH - 0.5, 0.006, 0.2, 0.5, 0.012, i % 2 ? 0x1a1a1a : 0xf5c518, 0.5);
  // The crane: a rail along the ceiling, a trolley, a chain, the block and its hook.
  const hx = 0.5,
    hy = 3.3;
  p.box(1.5, hy, HEIGHT - 0.3, 13, 0.26, 0.34, 0x4a5360);
  p.box(1.5, hy - 0.14, HEIGHT - 0.4, 13, 0.02, 0.08, 0xb8860b);
  p.box(hx, hy, HEIGHT - 0.6, 0.7, 0.46, 0.3, 0x3a4250);
  for (const side of [-1, 1]) p.beam([hx + side * 0.06, hy, HEIGHT - 0.7], [hx + side * 0.06, hy, 2.5], 0.02, 0x2b3038);
  p.box(hx, hy, 2.32, 0.4, 0.26, 0.4, 0xf5c518);
  p.box(hx, hy - 0.14, 2.32, 0.4, 0.02, 0.1, 0x1a1a1a);
  p.beam([hx, hy, 2.12], [hx, hy, 1.86], 0.035, steel);
  // The hook: an open ring, drawn as an arc of short beams.
  for (let i = 0; i < 7; i++) {
    const a = -0.4 + i * 0.62,
      b = a + 0.62;
    p.beam([hx + 0.17 * Math.sin(a), hy, 1.68 + 0.17 * Math.cos(a)], [hx + 0.17 * Math.sin(b), hy, 1.68 + 0.17 * Math.cos(b)], 0.04, steel, false, true);
  }
  // The parts cage: posts, wire, a padlocked door, and what a refit needs inside.
  const cx = 3.2,
    cy = 3.9,
    w = 2.4,
    dp = 1.6,
    h = 1.6;
  p.box(cx, cy, 0.04, w, dp, 0.08, 0x2b3038);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) p.box(cx + (sx * w) / 2, cy + (sy * dp) / 2, h / 2, 0.08, 0.08, h, 0xf5a524);
  for (const sy of [-1, 1]) {
    for (let i = 1; i < 12; i++) p.beam([cx - w / 2 + (i * w) / 12, cy + (sy * dp) / 2, 0.08], [cx - w / 2 + (i * w) / 12, cy + (sy * dp) / 2, h], 0.011, steel);
    for (let i = 1; i < 8; i++) p.beam([cx - w / 2, cy + (sy * dp) / 2, (i * h) / 8], [cx + w / 2, cy + (sy * dp) / 2, (i * h) / 8], 0.011, steel);
    p.box(cx, cy + (sy * dp) / 2, h, w + 0.08, 0.08, 0.08, 0xf5a524);
  }
  for (const sx of [-1, 1]) {
    for (let i = 1; i < 8; i++) p.beam([cx + (sx * w) / 2, cy - dp / 2 + (i * dp) / 8, 0.08], [cx + (sx * w) / 2, cy - dp / 2 + (i * dp) / 8, h], 0.011, steel);
    p.box(cx + (sx * w) / 2, cy, h, 0.08, dp, 0.08, 0xf5a524);
  }
  p.box(cx - 0.2, cy - dp / 2 - 0.03, 0.9, 0.14, 0.05, 0.18, brass);
  // Inside: a nozzle, a coil of line, a stack of plates, crates.
  p.disc(cx - 0.7, cy, 0.5, 0.34, 0.8, 0x59677a);
  p.disc(cx - 0.7, cy, 0.95, 0.22, 0.14, 0x2b3038);
  p.ring(cx + 0.15, cy + 0.2, 0.2, 0.3, 0.09, 0xc96a4a);
  p.ring(cx + 0.15, cy + 0.2, 0.36, 0.3, 0.09, 0xc96a4a);
  for (let i = 0; i < 5; i++) p.box(cx + 0.8, cy - 0.2, 0.12 + i * 0.09, 0.66, 0.86, 0.06, i % 2 ? steel : 0xb9c2cf, 0.08 * i);
  p.box(cx + 0.15, cy - 0.4, 0.85, 0.56, 0.46, 0.46, 0x6f7c8e);
  p.box(cx - 0.6, cy + 0.3, 1.2, 0.46, 0.38, 0.3, d.ink);
  // On the end of the counter: drawings and a hard hat.
  p.box(-2.95, 1.4, top + 0.012, 0.8, 0.56, 0.012, 0x2f5f9a, 0.12);
  p.box(-2.95, 1.4, top + 0.02, 0.62, 0.4, 0.006, 0xbfd6f2, 0.12);
  p.sphere(-2.32, 1.35, top + 0.03, 0.15, 0.17, 0.14, 0xf5c518);
  p.box(-2.32, 1.22, top + 0.03, 0.26, 0.1, 0.02, 0xf5c518);
  return { window: win, outside: 'slip', wall: underName, floor: [-0.5, 2.3] };
}

/** A booth: two high-backed benches with a table between, and a lamp over it. */
function booth(s: Stage, x: number, seat: number, shadeTone: number, tableTone: number) {
  const { p } = s,
    y = 4.9;
  for (const side of [-1, 1]) {
    p.box(x + side * 0.66, y, 0.24, 0.42, 1.6, 0.48, seat);
    p.box(x + side * 0.88, y, 0.72, 0.12, 1.6, 1.44, shade(seat, 0.75));
    p.box(x + side * 0.88, y, 1.46, 0.16, 1.64, 0.06, wood);
  }
  p.box(x, y, 0.74, 0.74, 1.3, 0.06, tableTone);
  p.box(x, y, 0.36, 0.1, 0.1, 0.72, steel);
  p.beam([x, y, HEIGHT - 0.3], [x, y, 1.86], 0.008, dark);
  p.sphere(x, y, 1.74, 0.2, 0.2, 0.15, 0xffc98a, true);
  p.disc(x, y, 1.83, 0.24, 0.05, shadeTone);
  p.disc(x - 0.15, y - 0.4, 0.83, 0.045, 0.12, 0xcfe6f2);
  p.disc(x + 0.18, y + 0.2, 0.83, 0.045, 0.12, 0xcfe6f2);
}

/** Bar: a counter with taps, two booths, a board with notes pinned to it, a window. Where a port eats here, the counter serves food. */
function bar(s: Stage, d: Dressed): Built {
  const { p } = s,
    serves = d.look.serves,
    soup = serves === 'soup',
    // The soup counter gives part of its wall to the lock and the rack beside it.
    win = soup ? { x: 2.75, z: 2.45, wide: 1.9, high: 1.8 } : { x: 3.9, z: 2.45, wide: 3.6, high: 1.8 };
  shell(s, d, win);
  const top = counter(s, d, 1, serves === 'drinks' ? 0x8a5a34 : 0xb9c2cf);
  const roll = dice(d.town.name.length * 19 + 11);
  // The back bar: shelves in front of a dark panel, lit from under each shelf.
  const bx = soup ? -0.2 : 0,
    bw = soup ? 3 : 3.5;
  p.box(bx, DEPTH - 0.08, 2.3, bw + 0.2, 0.12, 2.3, shade(wood, 0.55));
  p.box(bx, DEPTH - 0.15, 2.35, bw - 0.2, 0.02, 1.9, 0x23303f);
  const glassy = [0xffb86b, 0x7be0a4, 0x9fc6ff, 0xff8f8f, 0xe8d9a0, 0xc9a0ff],
    crockery = [0xe9e2cf, 0xd9d2c4, 0xcfd6de, d.ink, 0xb9c2cf];
  const shelves = serves === 'drinks' ? 3 : 2;
  for (let shelf = 0; shelf < shelves; shelf++) {
    const z = 1.45 + shelf * 0.62;
    p.box(bx, DEPTH - 0.3, z, bw, 0.34, 0.05, wood);
    p.box(bx, DEPTH - 0.44, z - 0.03, bw - 0.1, 0.02, 0.02, 0xffe2b8, 0, true);
    const count = Math.floor(bw / 0.2) - 1;
    for (let i = 0; i < count; i++) {
      const x = bx - bw / 2 + 0.2 + i * 0.2 + 0.03 * roll();
      if (serves === 'drinks') {
        const tall = 0.26 + 0.16 * roll(),
          tone = glassy[Math.floor(roll() * glassy.length)];
        p.disc(x, DEPTH - 0.32, z + 0.03 + tall / 2, 0.05, tall, tone, roll() < 0.45);
        p.disc(x, DEPTH - 0.32, z + 0.07 + tall, 0.018, 0.09, shade(tone, 0.6));
      } else if (i % 5 === 4) {
        // A stack of bowls or plates.
        for (let n = 0; n < 5; n++) p.disc(x, DEPTH - 0.32, z + 0.04 + n * 0.035, 0.085, 0.025, crockery[n % 2]);
      } else {
        const tone = crockery[Math.floor(roll() * crockery.length)];
        p.disc(x, DEPTH - 0.32, z + 0.085, 0.05, 0.12, tone);
        p.box(x + 0.06, DEPTH - 0.32, z + 0.085, 0.03, 0.02, 0.07, tone);
      }
    }
  }
  if (serves !== 'drinks') {
    // What is cooking, chalked up over the shelves.
    const bill: Record<typeof serves, [string, string[]]> = {
      breakfast: ['BREAKFAST · ALL DAY', ['EGGS ANY WAY', 'FRIED BREAD', 'PORRIDGE', 'COFFEE, REAL']],
      meals: ['THREE SHIFTS · ONE POT', ['STEW AND RICE', 'FLAT BREAD', 'GREENS', 'TEA']],
      soup: ['SOUP · ONE BOWL EACH', ['BARLEY', 'ONION', 'BLACK BEAN', 'BREAD IS EXTRA']],
    };
    const [head, dishes] = bill[serves];
    s.hang(
      painted(bw - 0.3, 0.86, (pen, w, h) => {
        pen.fillStyle = '#1d2a24';
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = '#f3ead2';
        pen.font = sans(h * 0.2, 800);
        pen.textBaseline = 'middle';
        pen.fillText(head, w * 0.04, h * 0.17, w * 0.92);
        pen.font = sans(h * 0.15, 600);
        dishes.forEach((dish, i) => {
          pen.fillStyle = '#f3ead2';
          pen.fillText(dish, w * (i % 2 ? 0.54 : 0.04), h * (0.5 + 0.27 * Math.floor(i / 2)), w * 0.36);
          pen.fillStyle = '#ffd98a';
          pen.fillText(String(2 + ((i * 3) % 5)), w * (i % 2 ? 0.93 : 0.43), h * (0.5 + 0.27 * Math.floor(i / 2)));
        });
      }),
      bx,
      3.05,
      bw - 0.3,
      0.86,
      false,
      0.18,
    );
  }
  if (serves === 'drinks') {
    // The taps on the counter, each with its handle, and glasses set out.
    p.box(-0.4, 1.5, top + 0.2, 1.1, 0.14, 0.34, brass);
    for (let i = 0; i < 4; i++) {
      const x = -0.82 + i * 0.28;
      p.beam([x, 1.5, top + 0.37], [x, 1.32, top + 0.33], 0.022, steel, false, true);
      p.beam([x, 1.32, top + 0.33], [x, 1.32, top + 0.2], 0.018, steel, false, true);
      p.box(x, 1.5, top + 0.5, 0.05, 0.05, 0.22, [0xc8372a, 0x2f7d4f, 0xf5c518, 0x2c4a73][i]);
    }
    p.box(-0.4, 1.3, top + 0.02, 1.2, 0.26, 0.03, dark);
    for (let i = 0; i < 6; i++) p.disc(0.42 + (i % 3) * 0.17, 1.25 + Math.floor(i / 3) * 0.18, top + 0.07, 0.06, 0.13, 0xcfe6f2);
  } else if (soup) {
    // Two pots that are never empty, a ladle in each, and bowls.
    for (const [i, x] of [-0.75, -0.05].entries()) {
      p.disc(x, 1.45, top + 0.03, 0.3, 0.06, dark);
      p.disc(x, 1.45, top + 0.03, 0.2, 0.065, 0xff7a2a, true);
      p.disc(x, 1.45, top + 0.26, 0.27, 0.4, 0x9aa4b1);
      p.disc(x, 1.45, top + 0.47, 0.25, 0.02, i ? 0x7a4a26 : 0xc9a24a);
      p.beam([x + 0.1, 1.4, top + 0.46], [x + 0.3, 1.2, top + 0.74], 0.014, steel, false, true);
      for (const side of [-1, 1]) p.box(x + side * 0.29, 1.45, top + 0.38, 0.06, 0.1, 0.03, dark);
    }
    for (let n = 0; n < 7; n++) p.disc(0.55, 1.3, top + 0.02 + n * 0.035, 0.1, 0.03, n % 2 ? 0xe9e2cf : 0xd9d2c4);
    for (let n = 0; n < 4; n++) p.disc(0.78, 1.42, top + 0.02 + n * 0.035, 0.1, 0.03, 0xe9e2cf);
  } else {
    // The serving line: a hot plate under lamps, an urn, plates and mugs.
    p.box(-0.55, 1.45, top + 0.06, 1.5, 0.6, 0.1, 0x59677a);
    const breakfast = serves === 'breakfast';
    for (let i = 0; i < 3; i++) {
      const x = -1.05 + i * 0.5;
      p.box(x, 1.45, top + 0.12, 0.44, 0.5, 0.03, 0x2b3038);
      if (breakfast && i < 2)
        for (let n = 0; n < 4; n++) {
          const ex = x - 0.1 + (n % 2) * 0.2,
            ey = 1.34 + Math.floor(n / 2) * 0.22;
          p.disc(ex, ey, top + 0.14, 0.075, 0.012, 0xfbf7ea);
          p.sphere(ex, ey, top + 0.15, 0.03, 0.03, 0.018, 0xf5b81f);
        }
      else p.box(x, 1.45, top + 0.145, 0.38, 0.44, 0.02, breakfast ? 0xc98a3c : [0x8a4a26, 0xe9e2cf, 0x4f8a3c][i]);
    }
    for (const side of [-1, 1]) p.beam([-0.55 + side * 0.72, 1.7, top + 0.1], [-0.55 + side * 0.72, 1.7, top + 0.62], 0.018, steel, false, true);
    p.box(-0.55, 1.62, top + 0.64, 1.56, 0.3, 0.05, steel);
    p.box(-0.55, 1.6, top + 0.605, 1.4, 0.16, 0.02, 0xffb060, 0, true);
    // The urn and its tap, with a light that says it is hot.
    p.disc(0.55, 1.5, top + 0.3, 0.17, 0.6, 0xb9c2cf);
    p.disc(0.55, 1.5, top + 0.62, 0.12, 0.05, dark);
    p.box(0.55, 1.31, top + 0.14, 0.04, 0.08, 0.04, dark);
    p.sphere(0.55, 1.33, top + 0.4, 0.02, 0.02, 0.02, 0xff5a3a, true);
    for (let n = 0; n < 6; n++) p.disc(0.2, 1.22, top + 0.02 + n * 0.03, 0.11, 0.025, n % 2 ? 0xe9e2cf : 0xd9d2c4);
    for (let n = 0; n < 4; n++) p.disc(0.84 - (n % 2) * 0.12, 1.2 + Math.floor(n / 2) * 0.13, top + 0.06, 0.045, 0.1, crockery[n]);
  }
  // Two stools at the end of the counter.
  for (const x of [-0.05, 0.85]) {
    p.disc(x, 0.62, 0.76, 0.2, 0.07, serves === 'drinks' ? 0x7a2f2a : shade(d.ink, 0.7));
    p.disc(x, 0.62, 0.37, 0.035, 0.74, steel);
    p.ring(x, 0.62, 0.3, 0.16, 0.014, steel);
  }
  // Booths under the window, and the lock with its rack where there is one.
  const seat = serves === 'drinks' ? 0x7a2f2a : shade(d.look.counter, 1.3),
    table = serves === 'drinks' ? 0x8a5a34 : 0xb9c2cf;
  if (soup) booth(s, 2.6, seat, 0x1d6f7a, table);
  else {
    booth(s, 2.5, seat, 0xc8372a, table);
    booth(s, 4.4, seat, 0x2f7d4f, table);
  }
  // The board where notes are pinned: who is hiring, who is selling, who is looking.
  const notes = [paper, 0xf5e08a, 0xbfe3c8, 0xf2b8a2, 0xbcd4f2, paper];
  s.hang(
    painted(1.9, 1.1, (pen, w, h) => {
      pen.fillStyle = '#8a6a44';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        pen.fillStyle = roll() < 0.5 ? '#7a5c3a' : '#9a7850';
        pen.fillRect(roll() * w, roll() * h, 3, 3);
      }
      for (let i = 0; i < 15; i++) {
        const nw = w * (0.13 + 0.07 * roll()),
          nh = h * (0.2 + 0.12 * roll()),
          x = w * (0.04 + 0.19 * (i % 5)) + roll() * 12,
          y = h * (0.05 + 0.31 * Math.floor(i / 5)) + roll() * 14;
        pen.save();
        pen.translate(x + nw / 2, y + nh / 2);
        pen.rotate((roll() - 0.5) * 0.24);
        pen.fillStyle = css(notes[Math.floor(roll() * notes.length)]);
        pen.fillRect(-nw / 2, -nh / 2, nw, nh);
        pen.fillStyle = '#3a342c';
        for (let line = 0; line < 4; line++) pen.fillRect(-nw * 0.38, -nh * 0.3 + line * nh * 0.17, nw * (0.4 + 0.36 * roll()), nh * 0.045);
        pen.fillStyle = ['#c8372a', '#2c4a73', '#f5c518'][i % 3];
        pen.beginPath();
        pen.arc(0, -nh * 0.42, w * 0.012, 0, 7);
        pen.fill();
        pen.restore();
      }
    }),
    -3.55,
    2.74,
    1.9,
    1.1,
    false,
    0.09,
  );
  p.box(-3.55, DEPTH - 0.04, 2.74, 2, 0.06, 1.2, wood);
  return { window: win, outside: 'world', wall: [soup ? 2.75 : 3.9, 3.77, soup ? 2.2 : 3, 0.4], floor: [2.3, 2.2] };
}

/** Job board: a hall with a wall of postings, a clerk's desk, benches for people waiting. */
function jobs(s: Stage, d: Dressed): Built {
  const { p } = s,
    win = { x: -0.75, z: 2.45, wide: 2.2, high: 1.8 };
  shell(s, d, win);
  const top = counter(s, d, -0.9);
  const roll = dice(d.town.name.length * 13 + 7);
  const calls = [...d.town.lanes, ...(d.town.far ?? [])];
  // The wall of postings: a sheet to each job, with where to, what it pays and a stamp.
  s.hang(
    painted(
      5.3,
      2.7,
      (pen, w, h) => {
        pen.fillStyle = '#16212d';
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = css(d.ink);
        pen.fillRect(0, 0, w, h * 0.105);
        pen.fillStyle = '#04101c';
        pen.font = sans(h * 0.07, 800);
        pen.textBaseline = 'middle';
        pen.fillText('JOBS · CARGO AND PASSENGERS', w * 0.02, h * 0.055);
        const across = 7,
          down = 3,
          cw = w / across,
          ch = (h * 0.87) / down;
        for (let i = 0; i < across * down; i++) {
          if (roll() < 0.1) continue;
          const x = (i % across) * cw + cw * 0.5,
            y = h * 0.125 + Math.floor(i / across) * ch + ch * 0.5;
          pen.save();
          pen.translate(x, y);
          pen.rotate((roll() - 0.5) * 0.09);
          const sw = cw * 0.84,
            sh = ch * 0.86;
          pen.fillStyle = roll() < 0.2 ? '#f3e7b0' : '#efe9d8';
          pen.fillRect(-sw / 2, -sh / 2, sw, sh);
          const passenger = roll() < 0.3;
          pen.fillStyle = passenger ? '#2c4a73' : '#a8472f';
          pen.fillRect(-sw / 2, -sh / 2, sw, sh * 0.16);
          pen.fillStyle = '#fff';
          pen.font = sans(sh * 0.1, 800);
          pen.fillText(passenger ? 'PASSENGERS' : 'CARGO', -sw * 0.44, -sh * 0.415);
          pen.fillStyle = '#1c232c';
          pen.font = sans(sh * 0.105, 700);
          pen.fillText('TO ' + towns[calls[Math.floor(roll() * calls.length)]].name.toUpperCase(), -sw * 0.44, -sh * 0.22, sw * 0.88);
          pen.fillStyle = '#5a6068';
          for (let line = 0; line < 3; line++) pen.fillRect(-sw * 0.44, -sh * 0.1 + line * sh * 0.1, sw * (0.5 + 0.36 * roll()), sh * 0.035);
          pen.fillStyle = '#1c232c';
          pen.font = mono(sh * 0.15, 800);
          pen.fillText((6 + Math.floor(roll() * 60)) * 100 + ' CR', -sw * 0.44, sh * 0.33);
          if (roll() < 0.25) {
            pen.strokeStyle = '#c8372a';
            pen.lineWidth = sh * 0.03;
            pen.rotate(-0.3);
            pen.strokeRect(-sw * 0.05, sh * 0.08, sw * 0.44, sh * 0.2);
            pen.fillStyle = '#c8372a';
            pen.font = sans(sh * 0.12, 800);
            pen.fillText('TAKEN', -sw * 0.01, sh * 0.185);
          }
          pen.restore();
          pen.fillStyle = '#c9a24a';
          pen.beginPath();
          pen.arc(x, y - ch * 0.4, w * 0.004, 0, 7);
          pen.fill();
        }
      },
      200,
    ),
    3.55,
    2.3,
    5.3,
    2.7,
    false,
    0.09,
  );
  p.box(3.55, DEPTH - 0.04, 2.3, 5.44, 0.06, 2.84, dark);
  for (const x of [1.55, 3.55, 5.55]) p.box(x, DEPTH - 0.3, 3.84, 0.5, 0.2, 0.07, d.look.key, 0, true);
  // The clerk's desk: the number being served, forms, a lamp and a spike of dockets.
  p.box(-1.9, 1.75, top + 0.42, 0.9, 0.08, 0.36, dark);
  s.hang(
    painted(0.84, 0.3, (pen, w, h) => {
      pen.fillStyle = '#050b12';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#ffb347';
      pen.font = mono(h * 0.62, 800);
      pen.textBaseline = 'middle';
      pen.fillText('NOW 41', w * 0.08, h * 0.54);
    }),
    -1.9,
    top + 0.42,
    0.84,
    0.3,
    true,
    0,
    1.7,
  );
  p.box(-1.9, 1.75, top + 0.12, 0.06, 0.06, 0.24, steel);
  for (let i = 0; i < 3; i++) p.box(-2.75 + i * 0.34, 1.45, top + 0.03 + 0.01 * i, 0.26, 0.36, 0.05 + 0.03 * i, [paper, 0xf3e7b0, 0xbcd4f2][i], 0.1 * i);
  p.disc(-1.3, 1.3, top + 0.02, 0.1, 0.03, 0x2f7d4f);
  p.beam([-1.3, 1.3, top + 0.03], [-1.3, 1.3, top + 0.34], 0.012, brass, false, true);
  p.sphere(-1.3, 1.3, top + 0.36, 0.14, 0.14, 0.07, 0x2f7d4f);
  p.disc(-1.3, 1.3, top + 0.31, 0.11, 0.02, 0xffe9b8, true);
  p.disc(-1.05, 1.6, top + 0.01, 0.08, 0.02, wood);
  p.beam([-1.05, 1.6, top + 0.02], [-1.05, 1.6, top + 0.3], 0.006, steel);
  for (let i = 0; i < 5; i++) p.box(-1.05, 1.6, top + 0.05 + i * 0.03, 0.13, 0.09, 0.006, paper, 0.5 * i);
  // Benches for those who wait, and the kit they have put down.
  for (const [x, y, wide] of [
    [2.7, 2.3, 3.2],
    [2.9, 3.7, 3.4],
  ]) {
    p.box(x, y, 0.42, wide, 0.46, 0.07, 0x8a5a34);
    for (const z of [0.58, 0.75, 0.92]) p.box(x, y - 0.24, z, wide, 0.05, 0.1, 0x8a5a34);
    for (const side of [-1, 0, 1]) {
      p.box(x + side * (wide / 2 - 0.12), y, 0.2, 0.07, 0.44, 0.4, steel);
      p.box(x + side * (wide / 2 - 0.12), y - 0.24, 0.48, 0.07, 0.06, 0.96, steel);
    }
  }
  // A duffel, a case and a helmet on the benches.
  p.disc(0.72, 2.25, 0.41, 0.2, 0.82, 0x3f6b4f);
  p.sphere(0.72, 2.25, 0.82, 0.2, 0.2, 0.1, 0x35593f);
  p.beam([0.6, 2.1, 0.5], [0.6, 2.1, 0.9], 0.012, dark);
  p.beam([1.7, 2.34, 0.62], [2.5, 2.34, 0.62], 0.17, 0x3f6b4f, false, true);
  p.box(3.7, 2.34, 0.63, 0.5, 0.2, 0.36, 0x5a3f2e);
  p.box(3.7, 2.34, 0.84, 0.16, 0.03, 0.05, dark);
  p.sphere(2.2, 3.74, 0.6, 0.16, 0.18, 0.15, d.ink);
  p.beam([3.6, 3.74, 0.61], [4.3, 3.74, 0.61], 0.15, 0x6a5a8a, false, true);
  return { window: win, outside: 'world', wall: underName, floor: [0.1, 1.9] };
}

/** Claims office: a table with the belt chart lit from below, a cabinet of deeds, assay samples in a tray. */
function claims(s: Stage, d: Dressed): Built {
  const { p } = s,
    win = { x: -0.5, z: 2.45, wide: 2.6, high: 1.8 };
  shell(s, d, win);
  const top = counter(s, d, -0.4, 0x3f5a3a);
  const roll = dice(d.town.name.length * 23 + 9);
  // The cabinet of deeds: small drawers, each with a brass pull and a card.
  const cx = 4.3,
    cols = 9,
    rows = 8,
    cw = 0.4,
    ch = 0.36;
  p.box(cx, DEPTH - 0.3, 1.55, cols * cw + 0.2, 0.6, rows * ch + 0.22, shade(wood, 0.6));
  p.box(cx, DEPTH - 0.3, rows * ch + 0.3, cols * cw + 0.34, 0.68, 0.08, wood);
  for (let col = 0; col < cols; col++)
    for (let row = 0; row < rows; row++) {
      const x = cx - ((cols - 1) * cw) / 2 + col * cw,
        z = 0.3 + row * ch,
        open = roll() < 0.05 ? 0.16 : 0;
      p.box(x, DEPTH - 0.61 - open / 2, z, cw - 0.04, 0.03 + open, ch - 0.04, shade(wood, 0.92 + 0.2 * roll()));
      p.box(x, DEPTH - 0.635 - open, z + 0.07, 0.2, 0.012, 0.09, paper);
      p.box(x, DEPTH - 0.64 - open, z - 0.07, 0.1, 0.03, 0.025, brass);
    }
  // The chart table: the belt drawn on glass and lit from below, tilted to be read standing.
  const tx = 1.6,
    ty = 3,
    tilt = 0.62,
    deep = 1.7,
    rise = (deep / 2) * Math.sin(tilt),
    run = (deep / 2) * Math.cos(tilt),
    mid = 1.56;
  const chart = s.lay(
    painted(
      2.8,
      deep,
      (pen, w, h) => {
        pen.fillStyle = '#06141c';
        pen.fillRect(0, 0, w, h);
        pen.strokeStyle = '#1f5a6a';
        pen.lineWidth = 2;
        for (let i = 1; i < 12; i++) {
          pen.beginPath();
          pen.moveTo((i * w) / 12, 0);
          pen.lineTo((i * w) / 12, h);
          pen.stroke();
        }
        for (let i = 1; i < 7; i++) {
          pen.beginPath();
          pen.moveTo(0, (i * h) / 7);
          pen.lineTo(w, (i * h) / 7);
          pen.stroke();
        }
        // Three rings of the belt as arcs about a sun below the table, and the rocks along them.
        for (const [ring, tone] of [
          [0.9, '#7be0d0'],
          [1.25, '#f5c518'],
          [1.6, '#ff8f7a'],
        ] as const) {
          pen.strokeStyle = tone;
          pen.lineWidth = h * 0.012;
          pen.beginPath();
          pen.arc(w / 2, h * 1.95, h * ring, 0, 7);
          pen.stroke();
          for (let i = 0; i < 46; i++) {
            const a = -Math.PI / 2 + (roll() - 0.5) * 1.5,
              r = h * (ring + (roll() - 0.5) * 0.22);
            pen.fillStyle = roll() < 0.18 ? '#ffffff' : tone;
            pen.globalAlpha = 0.5 + 0.5 * roll();
            pen.beginPath();
            pen.arc(w / 2 + Math.cos(a) * r, h * 1.95 + Math.sin(a) * r, h * (0.006 + 0.014 * roll()), 0, 7);
            pen.fill();
          }
          pen.globalAlpha = 1;
        }
        // Claims staked: a box and a number.
        pen.font = mono(h * 0.045, 700);
        for (let i = 0; i < 7; i++) {
          const x = w * (0.1 + 0.8 * roll()),
            y = h * (0.12 + 0.7 * roll());
          pen.strokeStyle = '#eaf3ff';
          pen.lineWidth = 3;
          pen.strokeRect(x - h * 0.04, y - h * 0.04, h * 0.08, h * 0.08);
          pen.fillStyle = '#eaf3ff';
          pen.fillText('C-' + (100 + Math.floor(roll() * 800)), x + h * 0.055, y + h * 0.015);
        }
      },
      200,
    ),
    tx,
    ty,
    mid,
    2.8,
    deep,
    true,
  );
  chart.rotation.x = tilt;
  p.box(tx, ty + 0.2, 0.5, 2.4, 1, 1, 0x26343a);
  p.box(tx, ty, 1.03, 2.96, 1.5, 0.08, 0x10181c);
  p.box(tx, ty + run - 0.05, (mid + rise + 1) / 2, 2.8, 0.08, mid + rise - 1.05, 0x1a262c);
  for (const side of [-1, 1]) p.beam([tx + side * 1.43, ty - run, mid - rise], [tx + side * 1.43, ty + run, mid + rise], 0.035, 0x3a4a52);
  p.box(tx, ty - run - 0.02, mid - rise, 2.96, 0.07, 0.08, 0x3a4a52);
  p.box(tx, ty + run + 0.02, mid + rise, 2.96, 0.07, 0.08, 0x3a4a52);
  // A hanging lamp with a green shade over the counter, and under it the assay tray.
  p.beam([-1.1, 1.4, HEIGHT - 0.3], [-1.1, 1.4, 2.5], 0.008, dark);
  p.sphere(-1.1, 1.4, 2.38, 0.3, 0.3, 0.14, 0x2f7d4f);
  p.disc(-1.1, 1.4, 2.3, 0.24, 0.03, 0xfff0c8, true);
  p.box(-1.15, 1.35, top + 0.025, 1.1, 0.5, 0.05, 0x2b3038);
  p.box(-1.15, 1.35, top + 0.05, 1.02, 0.42, 0.015, 0x51606c);
  const ores = [0xdff6ff, 0x8f7bd8, 0xc77b4a, 0x5a5f6a, 0xf2e9c4, 0xb9c2cf, 0x7a8894, 0xa2603c];
  for (let i = 0; i < 8; i++) {
    const x = -1.53 + (i % 4) * 0.25,
      y = 1.25 + Math.floor(i / 4) * 0.2;
    p.stone(x, y, top + 0.1, 0.06 + 0.02 * roll(), ores[i]);
    p.box(x, y - 0.1, top + 0.062, 0.1, 0.04, 0.004, paper);
  }
  // A balance, and the seal on its pad.
  p.disc(-2.1, 1.4, top + 0.02, 0.12, 0.03, brass);
  p.beam([-2.1, 1.4, top + 0.03], [-2.1, 1.4, top + 0.42], 0.012, brass, false, true);
  p.beam([-2.36, 1.4, top + 0.4], [-1.84, 1.4, top + 0.4], 0.008, brass, false, true);
  for (const side of [-1, 1]) {
    p.beam([-2.1 + side * 0.26, 1.4, top + 0.4], [-2.1 + side * 0.26, 1.4, top + 0.2], 0.004, brass);
    p.disc(-2.1 + side * 0.26, 1.4, top + 0.19, 0.09, 0.015, brass);
  }
  p.disc(-0.6, 1.55, top + 0.05, 0.05, 0.1, wood);
  p.disc(-0.6, 1.55, top + 0.01, 0.07, 0.02, 0xc8372a);
  return { window: win, outside: 'world', wall: underName, floor: [3.9, 3.2] };
}

const sets: Record<PlaceId, (s: Stage, d: Dressed) => Built> = { harbour, exchange, yard, bar, jobs, claims };

/** Build the room of a place, dressed for its port. */
export function buildSet(s: Stage, d: Dressed) {
  const built = sets[d.place](s, d);
  nameBoard(s, d);
  ownThing(s, d, built);
  return built;
}
