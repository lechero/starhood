// Run with node --import tsx scripts/uncharted-far-grounds.ts [--only=callisto,titan] [--out=public/uncharted/grounds]
//
// The streets of the five ports beyond the belt. Nobody painted these: each is a painted street of a port nearer the
// Sun, with its window cut out, another view drawn behind it, and other colours in the glass and the steel. The view
// is flat shapes with two steps of shadow, as `docs/UNCHARTED-ART.md` asks, and is drawn here, in SVG.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { hueIn, toLch, toRgb } from './uncharted-oklch';
import { views, type Frame } from './uncharted-far-views';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
const from = 'public/uncharted/grounds', to = flag('out') ?? from, only = flag('only')?.split(',');
type Point = readonly [number, number];
const INK = '#050a14';

/** A smooth line through points, as an SVG path. */
function smooth(points: readonly Point[]) {
  let d = `M${points[0]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c}`;
  }
  return d;
}
const sharpLine = (points: readonly Point[]) => points.map((p) => 'L' + p).join(' ');
/** A bar of the window: the ink round it, the steel, and the light along one side. */
const bar = (d: string, w = 9, steel = '#2c4a68', light = '#6fa6cc') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 5}"/><path d="${d}" fill="none" stroke="${steel}" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${light}" stroke-width="2" transform="translate(${-w / 3.2} ${-w / 5})"/>`;
/** A cable with bulbs on it. */
const garland = (points: readonly Point[], bulbs: readonly Point[] = []) =>
  `<path d="${smooth(points)}" fill="none" stroke="${INK}" stroke-width="7"/><path d="${smooth(points)}" fill="none" stroke="#6d4a35" stroke-width="3.4"/>` +
  bulbs.map(([x, y]) => `<circle cx="${x}" cy="${y + 15}" r="24" fill="#ffb765" opacity=".22"/><path d="M${x - 4},${y}h8v8h-8z" fill="#4b3a33" stroke="${INK}" stroke-width="2"/><circle cx="${x}" cy="${y + 16}" r="8.5" fill="#ffd48a" stroke="${INK}" stroke-width="2.4"/><circle cx="${x - 2.4}" cy="${y + 13}" r="2.8" fill="#fff6dd"/>`).join('');

/** One window. `edge` is its outline, `keep` what hangs in front of it, `bars` what stands in it, `hung` what is drawn over it. */
interface Window { edge: string; keep?: string[]; bars: string; hung?: string; rail?: [top: number, bottom: number]; floor: number }
/** Two bars, as most of the wide windows have. */
const pair = (floor: number, top: number) =>
  bar(`M806,${top} C842,${top + 100} 864,${floor - 110} 866,${floor}`, 11) + bar(`M1112,${top} C1078,${top + 100} 1052,${floor - 110} 1050,${floor}`, 11);
/** The bars of an upright window: arches one in another, and ribs that lean out to the top. */
function cage(cx: number, floor: number, arches: readonly (readonly [top: number, radius: number])[], rails: readonly number[], top: number) {
  const ribs = [-1, 1].flatMap((s) => [
    `M${cx + s * 52},${floor} C${cx + s * 52},${floor - 150} ${cx + s * 62},${floor - 260} ${cx + s * 74},${floor - 320} L${cx + s * 152},${top}`,
    `M${cx + s * 160},${floor} C${cx + s * 160},${floor - 110} ${cx + s * 182},${floor - 180} ${cx + s * 226},${floor - 252} L${cx + s * 396},${top + 110}`,
    `M${cx + s * 262},${floor} C${cx + s * 262},${floor - 60} ${cx + s * 276},${floor - 110} ${cx + s * 304},${floor - 160} L${cx + s * 470},${floor - 430}`,
  ]);
  return rails.map((y) => bar(`M0,${y}H1080`, 5)).join('') + ribs.map((d) => bar(d, 8)).join('') +
    arches.map(([y, r], i) => bar(`M${cx - r},${y + r} A${r},${r} 0 0 1 ${cx + r},${y + r}`, i ? 9 : 15)).join('');
}
const lampAt = (x: number, top: number, bottom: number, half = 29) => `M${x - half},0 L${x - half},${top} L${x - half + 8},${bottom - 12} L${x - 10},${bottom} L${x + 10},${bottom} L${x + half - 8},${bottom - 12} L${x + half},${top} L${x + half},0 Z`;
const plain: readonly Point[] = [[419, 376], [440, 288], [484, 212], [562, 138], [662, 80], [806, 42], [960, 28], [1112, 42], [1256, 80], [1358, 138], [1438, 212], [1482, 288], [1502, 376]];

const windows: Record<string, Record<'wide' | 'tall', Window>> = {
  highport: {
    wide: { edge: smooth(plain) + 'Z', keep: [lampAt(960, 18, 34)], bars: pair(376, 42), rail: [383, 404], floor: 376 },
    tall: {
      edge: smooth([[40, 243], [60, 213], [100, 175], [143, 148], [200, 112], [267, 72], [330, 48], [430, 27], [540, 20], [650, 27], [750, 48], [817, 71], [877, 108], [937, 151], [983, 188], [1030, 234], [1047, 260]]) +
        sharpLine([[1053, 313], [1017, 333], [1007, 360], [991, 371], [989, 273], [979, 273], [975, 347], [973, 383], [950, 393], [947, 467], [883, 503], [881, 445], [873, 445], [871, 493], [850, 510], [847, 533], [838, 553], [877, 567], [877, 637], [860, 640], [858, 673], [823, 680], [820, 693], [800, 693], [800, 703], [270, 703], [270, 693], [247, 693], [243, 673], [213, 660], [210, 633], [193, 630], [193, 600], [200, 560], [240, 550], [233, 547], [230, 497], [207, 490], [176, 467], [173, 417], [166, 417], [162, 467], [127, 433], [127, 327], [113, 327], [115, 260], [110, 176], [87, 189], [80, 253], [77, 320], [73, 287], [50, 283]]) + 'Z',
      bars: cage(538, 703, [[162, 478], [376, 352]], [655], 26), floor: 703,
    },
  },
  occator: {
    wide: {
      edge: smooth(plain) + 'Z', keep: [lampAt(964, 30, 54, 36)], bars: pair(376, 42),
      hung: garland([[548, 130], [642, 126], [740, 82], [806, 40], [862, 62], [930, 30]], [[642, 128], [742, 84], [866, 62]]) + garland([[998, 20], [1076, 62], [1160, 76], [1244, 66], [1296, 118], [1362, 134]], [[1150, 78], [1208, 76], [1290, 118]]), rail: [383, 404], floor: 376,
    },
    tall: {
      edge: smooth([[128, 158], [143, 138], [200, 92], [287, 50], [400, 24], [520, 16], [640, 20], [760, 62], [830, 100], [872, 142], [923, 207], [970, 247]]) +
        sharpLine([[970, 333], [960, 373], [940, 380], [939, 453], [921, 467], [920, 490], [933, 497], [933, 553], [903, 560], [891, 587], [890, 611], [186, 611], [183, 580], [160, 567], [160, 497], [177, 490], [177, 467], [172, 440], [172, 420], [130, 393], [130, 287]]) + 'Z',
      keep: ['M118,150 L200,166 L276,176 L250,207 L196,243 L128,277 Z', 'M170,272 L190,272 L200,308 L196,340 L164,340 L160,308 Z', 'M304,206 L327,206 L337,232 L332,277 L299,277 L294,232 Z', 'M451,98 L474,98 L486,128 L480,190 L446,190 L440,128 Z', 'M826,104 L850,104 L864,134 L856,184 L820,184 L812,134 Z', 'M940,262 L960,262 L968,290 L964,320 L936,320 L932,290 Z'],
      bars: cage(540, 611, [[100, 470], [298, 360]], [474, 560], 14),
      hung: garland([[130, 290], [180, 274], [252, 250], [318, 196], [400, 148], [463, 98], [512, 52], [536, 6]]) + garland([[700, 18], [765, 62], [838, 106], [884, 170], [950, 262], [984, 288]]), floor: 611,
    },
  },
  'psyche-deep': {
    wide: {
      edge: smooth([[354, 397], [364, 330], [392, 250], [432, 178], [484, 112], [544, 60], [604, 22], [650, 0]]) + 'L1290,0 ' + smooth([[1290, 0], [1372, 36], [1432, 82], [1494, 142], [1534, 204], [1562, 276], [1578, 340], [1582, 397]]).replace('M', 'L') + 'Z',
      keep: [lampAt(963, 38, 72)], bars: bar('M806,-20 C842,110 864,290 866,397', 11) + bar('M1112,-20 C1078,110 1052,290 1050,397', 11), rail: [406, 424], floor: 397,
    },
    tall: {
      edge: smooth([[33, 233], [67, 194], [120, 152], [167, 124], [220, 88], [267, 61], [330, 41], [430, 22], [540, 16], [650, 22], [750, 41], [803, 58], [870, 98], [923, 138], [970, 174], [1003, 208], [1034, 246]]) +
        sharpLine([[1017, 250], [982, 247], [960, 260], [960, 347], [950, 353], [950, 387], [945, 393], [945, 440], [933, 443], [933, 473], [921, 477], [920, 517], [897, 517], [895, 560], [869, 553], [869, 503], [857, 503], [857, 573], [847, 587], [845, 603], [877, 610], [877, 660], [872, 667], [874, 704], [190, 704], [190, 693], [208, 680], [207, 663], [185, 660], [183, 607], [193, 603], [193, 580], [180, 547], [177, 533], [143, 493], [143, 385], [128, 380], [125, 318], [108, 318], [108, 176], [87, 186], [87, 318], [50, 322], [40, 330]]) + 'Z',
      bars: cage(538, 704, [[192, 478], [470, 620]], [610], 24), floor: 704,
    },
  },
  rheasilvia: {
    wide: {
      edge: smooth([[373, 419], [394, 325], [424, 262], [482, 194], [562, 126], [666, 70], [802, 42], [960, 34], [1112, 42], [1246, 68], [1372, 124], [1452, 194], [1516, 290], [1552, 350], [1568, 419]]) + 'Z',
      keep: [lampAt(959, 42, 70)], bars: pair(419, 42), rail: [428, 447], floor: 419,
    },
    tall: {
      edge: smooth([[130, 400], [153, 322], [200, 268], [267, 225], [330, 196], [420, 166], [520, 141], [650, 116], [750, 96], [850, 84], [977, 78]]) +
        sharpLine([[1010, 84], [1017, 100], [1015, 211], [1008, 213], [985, 233], [985, 307], [975, 313], [973, 427], [950, 427], [950, 247], [923, 247], [923, 440], [915, 453], [913, 573], [890, 580], [888, 706], [131, 706], [131, 628], [143, 631], [220, 624], [220, 505], [147, 489], [130, 493]]) + 'Z',
      bars: cage(570, 706, [[252, 470], [366, 620]], [], 90),
      hung: [148, 161, 200].map((x) => `<path d="M${x},262V${x === 200 ? 500 : 492}" stroke="${INK}" stroke-width="5"/><path d="M${x},262V${x === 200 ? 500 : 492}" stroke="#8e9bab" stroke-width="2" stroke-dasharray="5 5"/>`).join(''), floor: 706,
    },
  },
  shackleton: {
    wide: { edge: smooth(plain) + 'Z', keep: [lampAt(960, 18, 34)], bars: pair(376, 42), rail: [383, 404], floor: 376 },
    tall: {
      edge: smooth([[56, 232], [62, 200], [100, 166], [140, 142], [200, 104], [267, 72], [330, 50], [430, 27], [540, 20], [650, 27], [750, 50], [817, 72], [877, 104], [937, 142], [983, 176], [1016, 204], [1024, 232]]) +
        sharpLine([[1024, 248], [1000, 258], [992, 276], [985, 284], [983, 312], [975, 318], [973, 366], [981, 372], [983, 380], [963, 392], [960, 432], [980, 446], [978, 480], [948, 496], [944, 510], [950, 606], [946, 660], [940, 668], [936, 703], [150, 703], [146, 668], [136, 660], [134, 604], [134, 500], [126, 470], [104, 460], [102, 372], [110, 366], [108, 316], [100, 310], [98, 272], [86, 254], [60, 246]]) + 'Z',
      bars: cage(540, 703, [[160, 500], [372, 420]], [648], 26), floor: 703,
    },
  },
};

/** What becomes of the glass and the steel: a hue range, and the hue and strength it goes to. */
interface Dye { hue: [number, number]; /** Only what is stronger than this. */ over?: number; to?: number; turn?: number; strong: number; light?: number }
const ports: Record<string, { base: string; flip?: boolean; dye: Dye[]; hung?: Partial<Record<'wide' | 'tall', string>> }> = {
  callisto: { base: 'highport', dye: [{ hue: [215, 285], turn: 8, strong: 0.86 }] },
  // The tanks of Ceres glow green. Everything at Titan is the colour of its air.
  titan: { base: 'occator', dye: [{ hue: [150, 262], over: 0.104, to: 66, strong: 0.84, light: 0.97 }, { hue: [150, 290], to: 290, strong: 0.5, light: 0.94 }] },
  titania: { base: 'psyche-deep', dye: [{ hue: [215, 285], turn: -42, strong: 0.72 }, { hue: [60, 100], turn: -6, strong: 0.9 }] },
  triton: { base: 'rheasilvia', flip: true, dye: [{ hue: [215, 290], turn: 22, strong: 0.82 }, { hue: [60, 100], turn: -32, strong: 0.86 }] },
  pluto: {
    base: 'shackleton', flip: true, dye: [{ hue: [205, 290], turn: 26, strong: 0.46, light: 0.95 }],
    hung: {
      wide: garland([[470, 232], [560, 196], [660, 86], [740, 110], [806, 44], [880, 84], [960, 34]], [[566, 194], [744, 110], [884, 84]]) + garland([[960, 34], [1040, 84], [1112, 44], [1190, 112], [1262, 86], [1350, 190], [1446, 236]], [[1036, 84], [1190, 112], [1346, 186]]),
      tall: garland([[92, 176], [190, 226], [300, 196], [392, 60], [470, 120], [540, 24]], [[196, 226], [300, 196], [474, 120]]) + garland([[540, 24], [612, 118], [690, 60], [780, 200], [890, 226], [986, 180]], [[608, 118], [784, 202], [890, 226]]),
    },
  },
};

await mkdir(to, { recursive: true });
for (const [port, { base, flip, dye, hung }] of Object.entries(ports)) {
  if (only && !only.includes(port)) continue;
  for (const framing of ['wide', 'tall'] as const) {
    const window = windows[base][framing], [W, H] = framing === 'wide' ? [1920, 1080] : [1080, 1920], deep = window.floor + 6;
    const svg = (body: string, high = H) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${high}" viewBox="0 0 ${W} ${high}">${body}</svg>`);
    // Turned round first, so that the view and what hangs in front of it are never the wrong way about.
    const turn = flip ? `transform="translate(${W} 0) scale(-1 1)"` : '';
    const { data } = await sharp(join(from, `${base}-${framing}.webp`)).flop(!!flip).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const hole = await sharp(svg(`<rect width="${W}" height="${H}" fill="#000"/><g ${turn}><path d="${window.edge}" fill="#fff"/>${(window.keep ?? []).map((d) => `<path d="${d}" fill="#000"/>`).join('')}</g>`)).greyscale().raw().toBuffer();
    const frame: Frame = { wide: framing === 'wide', w: W, floor: window.floor };
    const view = await views[port](frame);
    const shore = [1, 3, 5].map((i) => parseInt(view.shore.slice(i, i + 2), 16));
    for (let i = 0; i < W * H; i++) {
      const y = Math.floor(i / W), [L, C, h] = toLch(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      // Under the handrail one looks out as well.
      if (window.rail && y >= window.rail[0] && y <= window.rail[1] && !(C > 0.045 && h > 40 && h < 110) && L > 0.3) {
        for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(shore[c] * (0.72 + 0.3 * L));
      } else {
        for (const { hue, over = 0, to: fixed, turn: by = 0, strong, light = 1 } of dye) {
          const w = hueIn(h, hue, 14) * Math.min(1, C / 0.02) * (over ? Math.min(1, Math.max(0, (C - over) / 0.02 + 0.5)) : 1);
          if (w < 0.02) continue;
          const made = toRgb(L * light, C * strong, fixed ?? h + by);
          for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(data[i * 4 + c] * (1 - w) + made[c] * w);
          if (w > 0.5) break;
        }
      }
      data[i * 4 + 3] = 255 - hole[i];
    }
    const behind = svg(view.body + `<g ${turn}>${window.bars}</g><g ${turn}><path d="${window.edge}" fill="none" stroke="${INK}" stroke-width="7"/></g>`, deep);
    const over = svg(`<g ${turn}>${window.hung ?? ''}</g>${hung?.[framing] ?? ''}`);
    const flat = await sharp({ create: { width: W, height: H, channels: 3, background: INK } })
      .composite([{ input: behind, left: 0, top: 0 }, { input: await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer() }, { input: over }]).png().toBuffer();
    const write = async (small: boolean) => {
      const limit = small ? 150_000 : 400_000;
      for (let quality = 86; ; quality -= 4) {
        const made = await sharp(flat).resize(small ? W / 2 : W, small ? H / 2 : H, { kernel: 'lanczos3' }).webp({ quality, effort: 6 }).toBuffer();
        if (made.length > limit && quality > 40) continue;
        await writeFile(join(to, `${port}-${framing}${small ? '-small' : ''}.webp`), made);
        return Math.round(made.length / 1024);
      }
    };
    console.log(port, framing, await write(false), 'kB,', await write(true), 'kB');
  }
}
