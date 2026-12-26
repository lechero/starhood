import {
  canvasOn,
  dressOf,
  figureCanvas,
  figureOf,
  figureOn,
  fillerOf,
  frames,
  groundOf,
  openLots,
  palette,
  plateOn,
  postCanvas,
  postOf,
  solidOn,
  standing,
  type Framing,
  type KitFile,
} from './port-kit';
import { placeName, towns } from './towns';
import { townIds, type TownId } from './types';

// The drawings a painter lays over a picture of the port kit, and the sheet of
// its colours, as SVG text. Every line is worked out from `port-kit.ts`, so a
// number changed there changes the template too: `scripts/uncharted-kit.ts`
// writes them to `docs/uncharted-art`, and a test fails while the files there
// and these differ.

const round = (value: number) => +value.toFixed(1);
const font = 'font-family="Helvetica, Arial, sans-serif"';
/** Marks that read on any picture: a bright line with a dark edge. */
const marks =
  '<style>' +
  'text{fill:#fff;stroke:#050A14;stroke-width:4px;paint-order:stroke;font-weight:700}' +
  '.safe{fill:none;stroke:#00D5FF;stroke-width:3;stroke-dasharray:18 10}' +
  '.horizon{stroke:#FFB000;stroke-width:3}' +
  '.canvas{fill:none;stroke:#fff;stroke-opacity:.55;stroke-width:1.5;stroke-dasharray:6 6}' +
  '.solid{fill:#FF3EA5;fill-opacity:.14;stroke:#FF3EA5;stroke-width:3}' +
  '.door{fill:#FFB765;fill-opacity:.3;stroke:#FFB765;stroke-width:2}' +
  '.adult{fill:#fff;fill-opacity:.35;stroke:#fff;stroke-width:2}' +
  '.plate{fill:#050A14;fill-opacity:.45;stroke:#fff;stroke-width:1.5}' +
  '.foot{stroke:#fff;stroke-width:3}' +
  '.line{stroke:#fff;stroke-width:2}' +
  '</style>';

const svg = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" ${font}>${body}</svg>\n`;

/** An adult as a plain shape: a round head on a body, `high` tall, standing on `foot`. */
function adult(x: number, foot: number, high: number) {
  const head = high / figureCanvas.heads;
  const wide = high * 0.26;
  return (
    `<circle class="adult" cx="${round(x)}" cy="${round(foot - high + head / 2)}" r="${round(head / 2)}"/>` +
    `<rect class="adult" x="${round(x - wide / 2)}" y="${round(foot - high + head)}" width="${round(wide)}" height="${round(high - head)}" rx="${round(wide / 3)}"/>`
  );
}

/** The lots of a ground: its safe box, its horizon, and at every lot a post at its size with a door and an adult. */
function ground(framing: Framing) {
  const frame = frames[framing];
  const { width, height } = frame;
  const x = (percent: number) => (percent * width) / 100;
  const y = (percent: number) => (percent * height) / 100;
  const [left, top, right, bottom] = frame.safe;
  const type = Math.round(Math.max(width, height) / 64);
  const lots = frame.lots
    .map((lot) => {
      const side = x(frame.post * lot.size);
      const scale = side / postCanvas.side;
      const x0 = x(lot.x) - postCanvas.door * scale;
      const y0 = y(lot.y) - postCanvas.ground * scale;
      const [l, t, r, b] = postCanvas.solid;
      const door = postCanvas.doorWide * scale;
      const [pl, pt, pr, pb] = plateOn(frame, lot);
      return (
        `<g id="${lot.id}">` +
        `<rect class="canvas" x="${round(x0)}" y="${round(y0)}" width="${round(side)}" height="${round(side)}"/>` +
        `<rect class="solid" x="${round(x0 + l * scale)}" y="${round(y0 + t * scale)}" width="${round((r - l) * scale)}" height="${round((b - t) * scale)}"/>` +
        `<rect class="door" x="${round(x(lot.x) - door / 2)}" y="${round(y(lot.y) - postCanvas.doorHigh * scale)}" width="${round(door)}" height="${round(postCanvas.doorHigh * scale)}"/>` +
        adult(x(lot.x) + (postCanvas.keeper - postCanvas.door) * scale, y(lot.y), postCanvas.adult * scale) +
        `<rect class="plate" x="${round(x(pl))}" y="${round(y(pt))}" width="${round(x(pr - pl))}" height="${round(y(pb - pt))}" rx="6"/>` +
        `<path class="foot" d="M${round(x(lot.x) - 14)} ${round(y(lot.y))}h28M${round(x(lot.x))} ${round(y(lot.y) - 14)}v28"/>` +
        `<text x="${round(x0 + l * scale + 8)}" y="${round(y0 + t * scale + type + 4)}" font-size="${type}">${lot.id} · ${lot.x}, ${lot.y} · ×${lot.size}</text>` +
        '</g>'
      );
    })
    .join('');
  return svg(
    width,
    height,
    marks +
      `<rect class="safe" x="${round(x(left))}" y="${round(y(top))}" width="${round(x(right - left))}" height="${round(y(bottom - top))}"/>` +
      `<text x="${round(x(left) + 10)}" y="${round(y(bottom) - 12)}" font-size="${type}">safe box: ${right - left}% × ${bottom - top}%. Lots and landmarks stay inside.</text>` +
      `<path class="horizon" d="M0 ${round(y(frame.horizon))}H${width}"/>` +
      `<text x="${round(x(left) + 10)}" y="${round(y(frame.horizon) - 10)}" font-size="${type}">horizon ${frame.horizon}%</text>` +
      `<text x="${round(x(left) + 10)}" y="${round(y(top) + type + 8)}" font-size="${type}">${framing} ground · ${width} × ${height} · light from the upper left</text>` +
      `<path class="line" d="M${round(x(left) + 10)} ${round(y(top) + type * 2.2)}l${type * 3} ${type * 3}m0 0l-${round(type * 1.2)} -${round(type * 0.3)}m${round(type * 1.2)} ${round(type * 0.3)}l-${round(type * 0.3)} -${round(type * 1.2)}"/>` +
      lots,
  );
}

/** The canvas of a post: the box nothing solid may leave, the ground line, the door and an adult beside it. */
function post() {
  const { side, ground: line, door, solid, shadow, doorWide, doorHigh, adult: high, keeper } = postCanvas;
  const [l, t, r, b] = solid;
  return svg(
    side,
    side,
    marks +
      `<rect class="canvas" x="0.75" y="0.75" width="${side - 1.5}" height="${side - 1.5}"/>` +
      `<rect class="solid" x="${l}" y="${t}" width="${r - l}" height="${b - t}"/>` +
      `<rect class="plate" x="${l}" y="${line}" width="${r - l}" height="${shadow - line}"/>` +
      `<rect class="door" x="${door - doorWide / 2}" y="${line - doorHigh}" width="${doorWide}" height="${doorHigh}"/>` +
      adult(keeper, line, high) +
      `<path class="foot" d="M0 ${line}H${side}M${door} ${line - 20}v40"/>` +
      `<text x="${l + 10}" y="${t + 30}" font-size="22">post · ${side} × ${side} · nothing solid outside ${l}–${r} across, ${t}–${b} down</text>` +
      `<text x="${l + 10}" y="${t + 60}" font-size="22">straight on, no side wall · light from the upper left</text>` +
      `<text x="${l + 10}" y="${line - 12}" font-size="22">ground line ${line}</text>` +
      `<text x="${door - doorWide / 2}" y="${line - doorHigh - 12}" font-size="22">door ${doorWide} × ${doorHigh}, middle at ${door}</text>` +
      `<text x="${keeper + 44}" y="${line - high / 2}" font-size="22">adult ${high}, middle at ${keeper}</text>` +
      `<text x="${l + 10}" y="${shadow - 7}" font-size="18">soft shadow only, down to ${shadow}</text>`,
  );
}

/** The canvas of a standing figure: head heights, the middle line and where the boots stand. */
function figure() {
  const { height, wide, clear, heads } = figureCanvas;
  const foot = height - clear;
  const head = foot / heads;
  const ticks = Array.from({ length: Math.ceil(heads) }, (_, at) => `<path class="line" d="M0 ${round(at * head)}h26"/>`).join('');
  return svg(
    wide,
    height,
    marks +
      `<rect class="canvas" x="0.75" y="0.75" width="${wide - 1.5}" height="${height - 1.5}"/>` +
      adult(wide / 2, foot, foot) +
      ticks +
      `<path class="foot" d="M0 ${foot}H${wide}M${wide / 2} ${foot - 16}v${16 + clear}"/>` +
      `<text x="34" y="20" font-size="15">figure · ${height} high</text>` +
      `<text x="34" y="40" font-size="15">${heads} heads</text>` +
      `<text x="8" y="${foot - 8}" font-size="15">boots ${foot}</text>`,
  );
}

/** The colours with their values, the two weights of line, the steps of shade, the light, the scale and the ports' own colours. */
function sheet() {
  const swatches: [keyof typeof palette, string, string][] = [
    ['ink', 'Ink', 'every line; never black'],
    ['steel', 'Steel blue', 'structure'],
    ['ivory', 'Warm ivory', 'hulls and walls'],
    ['glass', 'Cyan', 'glass and instruments'],
    ['lamp', 'Amber', 'lived-in light'],
    ['hazard', 'Vermilion', 'hazards, one detail'],
  ];
  const label = `fill="${palette.ivory}"`;
  const tiles = swatches
    .map(([key, name, use], at) => {
      const x = 80 + at * 300;
      return (
        `<rect x="${x}" y="150" width="260" height="200" rx="10" fill="${palette[key]}" stroke="${palette.ivory}" stroke-opacity=".5" stroke-width="2"/>` +
        `<text ${label} x="${x}" y="392" font-size="30" font-weight="700">${name}</text>` +
        `<text ${label} x="${x}" y="428" font-size="26">${palette[key]}</text>` +
        `<text ${label} x="${x}" y="460" font-size="22" fill-opacity=".8">${use}</text>`
      );
    })
    .join('');
  const ports = townIds
    .map((id, at) => {
      const x = 110 + at * 200;
      return (
        `<circle cx="${x}" cy="965" r="34" fill="${towns[id].ink}" stroke="${palette.ink}" stroke-width="4"/>` +
        `<text ${label} x="${x}" y="1030" font-size="20" text-anchor="middle">${towns[id].name}</text>` +
        `<text ${label} x="${x}" y="1056" font-size="18" text-anchor="middle" fill-opacity=".8">${towns[id].ink}</text>`
      );
    })
    .join('');
  // A wall in three flat steps, to show how a form is shaded: light, the colour itself, and two of shadow.
  const steps = ['#3A5F82', palette.steel, '#1A2F45', '#122033']
    .map((fill, at) => `<rect x="${1060 + at * 110}" y="560" width="110" height="250" fill="${fill}" stroke="${palette.ink}" stroke-width="4"/>`)
    .join('');
  const { doorWide, doorHigh, adult: high } = postCanvas;
  return svg(
    1920,
    1080,
    `<rect width="1920" height="1080" fill="#16263A"/>` +
      `<text ${label} x="80" y="96" font-size="48" font-weight="700">The port kit · colours, line, light and scale</text>` +
      tiles +
      // The two weights of line, on ivory.
      `<rect x="80" y="520" width="420" height="330" rx="10" fill="${palette.ivory}"/>` +
      `<path d="M120 620H460" stroke="${palette.ink}" stroke-width="4"/>` +
      `<path d="M120 720H460" stroke="${palette.ink}" stroke-width="2"/>` +
      `<text fill="${palette.ink}" x="120" y="596" font-size="24">outer edge: 4 px at 1920 wide</text>` +
      `<text fill="${palette.ink}" x="120" y="696" font-size="24">inside a form: 2 px</text>` +
      `<text fill="${palette.ink}" x="120" y="800" font-size="24">far things: no line</text>` +
      // The light.
      `<rect x="560" y="520" width="420" height="330" rx="10" fill="${palette.steel}"/>` +
      `<path d="M610 570L800 760" stroke="${palette.glass}" stroke-width="10"/>` +
      `<path d="M800 760l-66 -18M800 760l-18 -66" stroke="${palette.glass}" stroke-width="10"/>` +
      `<circle cx="900" cy="600" r="38" fill="${palette.lamp}"/>` +
      `<text ${label} x="590" y="826" font-size="22">cool light from the upper left</text>` +
      `<text ${label} x="812" y="672" font-size="22">warm from doors</text>` +
      // The steps of shade.
      steps +
      `<text ${label} x="1060" y="846" font-size="22">flat steps of shade, never blended</text>` +
      // The scale.
      `<rect x="1560" y="520" width="280" height="330" rx="10" fill="${palette.ivory}"/>` +
      `<rect x="1600" y="${820 - doorHigh * 0.9}" width="${doorWide * 0.9}" height="${doorHigh * 0.9}" fill="${palette.lamp}" stroke="${palette.ink}" stroke-width="4"/>` +
      `<circle cx="1790" cy="${round(820 - high * 0.9 + (high * 0.9) / 15)}" r="${round((high * 0.9) / 15)}" fill="${palette.steel}" stroke="${palette.ink}" stroke-width="4"/>` +
      `<rect x="1762" y="${round(820 - high * 0.9 + (high * 0.9) / 7.5)}" width="56" height="${round(high * 0.9 - (high * 0.9) / 7.5)}" rx="18" fill="${palette.steel}" stroke="${palette.ink}" stroke-width="4"/>` +
      `<text ${label} x="1560" y="886" font-size="22">a door is 1.25 adults high</text>` +
      `<text ${label} x="80" y="910" font-size="26" font-weight="700">Each port keeps its own colour</text>` +
      ports,
  );
}

/** How a picture reaches a review sheet: what goes into `href` for a file of the kit, or nothing while it is not painted. */
export type Picture = (file: string) => string | undefined;

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * A port put together as the page will: its ground, each post on its lot with
 * its keeper at the door and its name under it, and the filler of its dress on
 * a lot with no post. What is not painted yet shows as the template's outline,
 * so a port can be looked at while it is being made.
 */
export function street(id: TownId, framing: Framing, picture: Picture): string {
  const frame = frames[framing];
  const { width, height } = frame;
  const x = (percent: number) => round((percent * width) / 100);
  const y = (percent: number) => round((percent * height) / 100);
  const town = towns[id];
  const type = Math.round(Math.max(width, height) / 80);
  const image = (href: string, left: number, top: number, wide: number, high: number, fit = 'none') =>
    `<image href="${href}" x="${x(left)}" y="${y(top)}" width="${x(wide)}" height="${y(high)}" preserveAspectRatio="${fit}"/>`;
  const outline = (lot: { x: number; y: number; size: number }) => {
    const [l, t, r, b] = solidOn(frame, lot);
    return `<rect class="canvas" x="${x(l)}" y="${y(t)}" width="${x(r - l)}" height="${y(b - t)}"/>`;
  };
  const ground = picture(groundOf(id, framing).file);
  // Back rows first, so a post in front covers what stands behind it.
  const posts = standing(id, framing)
    .map((post, at) => ({ post, at }))
    .sort((one, other) => one.post.y - other.post.y)
    .map(({ post, at }) => {
      const [left, top, wide, high] = canvasOn(frame, post);
      const front = picture(postOf(dressOf[id], post.place).file);
      const [middle, bottom, tall] = figureOn(frame, post);
      const across = (tall * figureCanvas.wide * height) / (figureCanvas.height * width);
      const keeper = post.keeper && picture(figureOf(post.keeper).file);
      const [pl, pt, pr, pb] = plateOn(frame, post);
      return (
        `<g id="${post.place}">` +
        (front ? image(front, left, top, wide, high) : outline(post)) +
        (keeper
          ? image(keeper, middle - across / 2, bottom - tall, across, tall, 'xMidYMax meet')
          : post.keeper
            ? adult((middle * width) / 100, (post.y * height) / 100, (postCanvas.adult * wide * width) / (100 * postCanvas.side))
            : '') +
        `<rect x="${x(pl)}" y="${y(pt + 0.4)}" width="${x(pr - pl)}" height="${y(pb - pt - 0.8)}" rx="8" fill="${palette.ink}" fill-opacity=".82" stroke="${town.ink}" stroke-width="2"/>` +
        `<text x="${x((pl + pr) / 2)}" y="${round(y((pt + pb) / 2) + type * 0.36)}" font-size="${type}" text-anchor="middle" style="fill:${town.ink};stroke:none">${at + 1} · ${escape(placeName(town, post.place))}</text>` +
        '</g>'
      );
    })
    .join('');
  const filler = picture(fillerOf(dressOf[id]).file);
  const open = openLots(id, framing)
    .map((lot) => {
      const [left, top, wide, high] = canvasOn(frame, lot);
      return `<g id="${lot.id}">` + (filler ? image(filler, left, top, wide, high) : outline(lot)) + '</g>';
    })
    .join('');
  return svg(
    width,
    height,
    marks +
      (ground ? image(ground, 0, 0, 100, 100) : `<rect width="${width}" height="${height}" fill="#16263A"/><text x="${x(4)}" y="${y(6)}" font-size="${type}">${escape(town.name)} · ${framing} · no ground yet</text>`) +
      open +
      posts,
  );
}

/**
 * Pictures of one kind side by side at one scale, to see whether they are by
 * one hand. A picture with clear parts is shown twice, on white and on navy,
 * so a pale or a dark rim shows. One that is not painted yet is an empty box.
 */
export function lineUp(files: KitFile[], picture: Picture): string {
  const high = 320;
  const gap = 24;
  const label = 34;
  const cells = files.map((file) => ({ file, wide: Math.round(((file.width ?? figureCanvas.wide) * high) / file.height) }));
  const widest = Math.max(...cells.map((cell) => cell.wide));
  const columns = Math.max(1, Math.min(cells.length, Math.floor(2400 / (widest + gap))));
  const twice = files.some((file) => file.clear);
  const row = (twice ? high * 2 : high) + label + gap;
  const width = columns * (widest + gap) + gap;
  const height = Math.ceil(cells.length / columns) * row + gap;
  const drawn = cells
    .map(({ file, wide }, at) => {
      const left = gap + (at % columns) * (widest + gap);
      const top = gap + Math.floor(at / columns) * row;
      const href = picture(file.file);
      const name = file.file.replace(/^.*\//, '').replace(/\.webp$/, '');
      const one = (down: number, fill: string) =>
        `<rect x="${left}" y="${top + down}" width="${widest}" height="${high}" fill="${fill}"/>` +
        (href
          ? `<image href="${href}" x="${left + (widest - wide) / 2}" y="${top + down}" width="${wide}" height="${high}" preserveAspectRatio="xMidYMax meet"/>`
          : `<rect class="canvas" x="${left + 4}" y="${top + down + 4}" width="${widest - 8}" height="${high - 8}"/>`);
      return (
        `<g id="${name}">` +
        (twice ? one(0, '#FFFFFF') + one(high, '#16263A') : one(0, '#16263A')) +
        `<text x="${left + widest / 2}" y="${top + (twice ? high * 2 : high) + 24}" font-size="20" text-anchor="middle">${name}${href ? '' : ' · not painted'}</text>` +
        '</g>'
      );
    })
    .join('');
  return svg(width, height, marks + `<rect width="${width}" height="${height}" fill="#3A4A5C"/>` + drawn);
}

/** Every drawing, by the name of its file in `docs/uncharted-art`. */
export const sheets: Record<string, () => string> = {
  'template-wide': () => ground('wide'),
  'template-tall': () => ground('tall'),
  'template-post': post,
  'template-figure': figure,
  sheet,
};
