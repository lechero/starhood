import { pick, roll } from '~/lib/uncharted/types';
import { flagOf, type Mood, type Visitor } from '~/lib/uncharted/visitors';

// The captains of the Lounge, drawn from their id: ink lines, flat colour, one
// shadow and one rim of light, to sit beside the painted keepers. The same
// captain has the same face on every visit. A flag decides the coat: a uniform
// for a government, a company jacket, and whatever they like for a free ship.

const ink = '#0d1626';
const skins = [
  ['#f8d3b8', '#d99b84'], ['#f0bd97', '#c9836a'], ['#dba078', '#ad6b52'], ['#bd7f57', '#8c5340'], ['#935c3f', '#673b30'], ['#6e4334', '#4a2b2a'],
] as const;
const hairs = [
  ['#1b1f33', '#4a5a8a'], ['#32211f', '#7a4d3c'], ['#5c3320', '#a8663a'], ['#a34f27', '#e08a4c'], ['#c99a4e', '#f3d489'],
  ['#8d96a8', '#dbe4f0'], ['#e6e4e6', '#ffffff'], ['#27555f', '#5fb0b4'], ['#6a2f52', '#b65f8b'],
] as const;
const eyes = ['#4c7fb8', '#3f8a72', '#7a5230', '#4b3a2e', '#8a7440', '#6d63ad'];
/** Names whose bearers are drawn with a beard now and then. Nobody else is. */
const bearded = new Set(['Alasdair', 'Anders', 'Ansel', 'Basil', 'Bjarne', 'Calum', 'Chidi', 'Conrad', 'Desmond', 'Eitan', 'Emil', 'Femi', 'Gideon', 'Hector',
  'Henrik', 'Isak', 'Jonas', 'Kenji', 'Kofi', 'Lars', 'Lorcan', 'Magnus', 'Mateo', 'Milos', 'Nils', 'Osman', 'Quentin', 'Renzo', 'Rurik', 'Samir', 'Soren',
  'Tariq', 'Teodor', 'Viktor', 'Yusuf']);
const soft = ['bob', 'long', 'bun', 'tail', 'curls', 'wave'] as const, brisk = ['crop', 'swept', 'curls', 'shaved', 'tied', 'wave'] as const;
type Style = (typeof soft)[number] | (typeof brisk)[number];

const p = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, width = 3, color = ink) => p(d, 'none', `stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`);
const body = (d: string, fill: string, width = 4) => p(d, fill, `stroke="${ink}" stroke-width="${width}" stroke-linejoin="round"`);

/** Hair behind the head, and hair over the brow. */
function hairOf(style: Style, [dark, light]: readonly [string, string]) {
  const gloss = (d: string) => p(d, light, 'opacity=".75"');
  switch (style) {
    case 'crop': return ['', body('M92 122C84 74 112 46 152 46c44 0 66 30 57 78l-9-4c1-16-5-28-16-35-22 9-46 7-66-2-10 8-15 20-15 35Z', dark) + gloss('M112 74c12-14 32-19 52-15-16 2-31 7-41 17Z')];
    case 'swept': return ['', body('M91 126C78 70 108 38 156 40c46 2 66 38 54 84l-10-5c2-14-3-26-12-34-26 6-52-2-66-18 2 18-9 30-20 34Z', dark) + gloss('M126 58c18-11 42-9 58 5-19-5-37-4-50 4Z')];
    case 'shaved': return ['', body('M96 114c-6-44 18-66 54-66s60 22 54 66c-6-20-16-30-24-34-18-7-42-7-60 0-10 5-20 16-24 34Z', dark, 3) + gloss('M124 62c14-8 34-9 48-2-14-1-30 1-42 6Z')];
    case 'tied': return [body('M186 52c22-20 44-4 36 18-6 14-24 14-34 4Z', dark), body('M92 124C82 72 112 44 152 45c42 0 64 32 57 78l-10-3c-2-24-10-42-30-50-26 0-56 10-66 52Z', dark) + gloss('M108 88c8-20 26-32 48-33-16 8-30 18-38 34Z')];
    case 'bun': return [body('M122 40c-4-26 58-28 56 0 2 20-54 22-56 0Z', dark) + gloss('M136 30c8-6 20-7 28-2-10 0-18 2-24 6Z'), body('M91 128C80 76 108 46 150 46s70 30 59 82l-10-2c0-26-14-46-49-54-34 8-48 28-49 54Z', dark) + gloss('M104 96c6-20 20-32 40-37-12 10-22 22-26 36Z')];
    case 'tail': return [body('M194 70c44-2 54 44 40 96-4 18-20 30-30 26 8-30 8-62-12-84Z', dark) + gloss('M210 88c18 14 20 46 12 74-1-28-4-50-16-66Z'), body('M90 128C78 72 110 42 154 43c44 2 66 36 55 83l-10-4c0-14-4-24-10-31-30 2-56-6-70-22-2 24-12 44-20 60Z', dark) + gloss('M124 60c18-10 42-8 56 6-18-4-34-4-46 2Z')];
    case 'bob': return [body('M80 180C70 96 84 46 150 44c68 0 82 54 72 136-8 10-28 10-36 2V96h-70v86c-8 8-28 8-36-2Z', dark), body('M90 132C80 76 108 45 150 45s72 30 60 88c-8-10-13-24-15-40-26 2-58-2-78-14-6 22-14 40-27 53Z', dark) + gloss('M106 78c12-14 30-21 50-19-18 4-34 10-44 22Z')];
    case 'long': return [body('M76 252C62 150 70 46 150 44c80 0 90 104 74 208-18 8-36 4-44-6V100h-60v146c-8 10-28 14-44 6Z', dark) + gloss('M84 200c-4-44 0-84 14-112-4 40-6 76-4 114Zm124-4c2-44-2-76-12-104 16 26 20 60 16 104Z'), body('M90 136C78 76 106 44 152 44c44 0 70 32 58 92-10-10-16-26-20-44-18-6-32-14-42-26-8 28-32 54-58 70Z', dark) + gloss('M118 66c14-10 32-12 46-6-16 0-28 4-38 12Z')];
    case 'curls': return [body('M80 142c-20-10-18-36-4-44-8-24 12-42 30-38 8-22 36-28 50-14 20-12 46 2 46 22 22 0 32 26 18 42 12 14 4 34-12 34Z', dark), body('M94 124c-12-8-10-26 2-30-2-18 16-28 30-20 10-14 34-14 42 0 16-8 32 4 30 20 14 4 14 24 4 30-4-14-10-24-20-28-10 8-24 6-32-2-10 10-26 10-36 2-10 6-16 16-20 28Z', dark) + gloss('M106 74c8-10 22-14 32-10-12 2-20 6-26 14Zm60-14c12-2 24 6 28 16-8-8-16-12-26-12Z')];
    case 'wave': return ['', body('M90 130C74 78 98 40 140 42c10-12 74-4 72 52 0 14-2 24-5 34l-9-6c2-20-6-34-22-42-10 12-34 18-58 12-10 8-16 20-18 36Z', dark) + gloss('M116 66c14-14 36-18 54-10-18 2-34 8-46 20Z')];
  }
}

/** Lids, brows and mouth: how they look at you. */
const looks: Record<Mood, { lid: number; low: number; brow: [out: number, inn: number]; mouth: string }> = {
  dry: { lid: 5, low: 7, brow: [2, 3], mouth: line('M136 182h26', 3.4) + line('M160 182l6-2', 3) },
  warm: { lid: 9, low: 7, brow: [0, -3], mouth: line('M132 179q18 13 36 0', 3.4) + line('M143 192q7 3 14 0', 2, '#0d162680') },
  proud: { lid: 6, low: 7, brow: [-4, 2], mouth: line('M134 183q18 5 34-6', 3.4) + line('M168 176l3-3', 3) },
  wary: { lid: 5, low: 4, brow: [-2, 6], mouth: line('M136 185q14-5 28 0', 3.4) },
  cheerful: { lid: 10, low: 5, brow: [-5, -5], mouth: p('M130 176q20 5 40 0-3 20-20 20t-20-20Z', '#7a2733', `stroke="${ink}" stroke-width="3" stroke-linejoin="round"`) + p('M134 178q16 4 32 0l-2 6q-14 3-28 0Z', '#fff') },
  formal: { lid: 8, low: 7, brow: [0, 1], mouth: line('M135 181q15 4 30 0', 3.4) },
};

function eye(x: number, side: 1 | -1, iris: string, { lid, low }: { lid: number; low: number }) {
  const a = x - 14, b = x + 14, y = 141;
  const shape = `M${a} ${y}Q${x} ${y - lid * 1.9} ${b} ${y}Q${x} ${y + low * 1.5} ${a} ${y}Z`;
  const id = 'e' + x;
  return `<clipPath id="${id}"><path d="${shape}"/></clipPath>` + p(shape, '#fbfdff') +
    `<g clip-path="url(#${id})"><circle cx="${x}" cy="${y - 1}" r="8.6" fill="${iris}"/><circle cx="${x}" cy="${y - 1}" r="4" fill="${ink}"/>` +
    p(`M${a} ${y - 14}h28v${12 - lid * .35}q-14-5-28 0Z`, '#1a2338', 'opacity=".28"') + `<circle cx="${x - 3}" cy="${y - 4}" r="2.6" fill="#fff"/></g>` +
    line(`M${a} ${y}Q${x} ${y - lid * 1.9} ${b} ${y}`, 4.6) + line(side < 0 ? `M${a} ${y}l-5-3` : `M${b} ${y}l5-3`, 3.6) + line(`M${a + 6} ${y + low * .72}Q${x} ${y + low * .95} ${b - 6} ${y + low * .72}`, 1.8, '#0d1626a0');
}

function coat(v: Visitor, trim: string) {
  const { side } = flagOf(v.flag);
  const n = (part: string) => roll(v.id, part);
  const shoulders = 'M8 346c2-62 26-86 74-100l38-14h60l38 14c48 14 72 38 74 100Z';
  const shade = p('M200 238l18 8c48 14 72 38 74 100h-78c2-40-2-78-14-108Z', '#050b1a', 'opacity=".3"');
  if (side === 'government') {
    const cloth = pick(['#24385f', '#5a2f32', '#2f4a4a', '#39406a'], v.flag, 'cloth');
    return body(shoulders, cloth) + shade + body('M112 226l-12 26 50 40 50-40-12-26-38 22Z', '#e8edf4', 3) + body('M100 250l50 42 50-42 12 18-62 58-62-58Z', cloth, 3.4) +
      line('M150 326v20', 3) + p('M36 268l44-18 10 14-46 22Zm228 0-44-18-10 14 46 22Z', trim, `stroke="${ink}" stroke-width="3"`) +
      [0, 1, 2].slice(0, 1 + Math.floor(n('rank') * 3)).map((i) => `<circle cx="${62 + i * 11}" cy="${270 - i * 4.4}" r="3" fill="#fff"/>`).join('') +
      p('M210 300h34v8h-34zm0 11h24v6h-24z', trim) + `<circle cx="112" cy="272" r="4.4" fill="${trim}"/><circle cx="188" cy="272" r="4.4" fill="${trim}"/>`;
  }
  if (side === 'corporation') {
    const cloth = pick(['#e7e2da', '#3a4152', '#56616e', '#2a5057'], v.flag, 'jacket');
    return body(shoulders, cloth) + shade + body('M116 228l-20 118h108l-20-118-34 16Z', '#1f2b40', 3) + body('M118 226c4 16 60 16 64 0l4 22c-16 14-56 14-72 0Z', '#2d3d59', 3) +
      line('M98 244 78 346M202 244l20 102', 3) + p('M10 318c4-18 10-30 18-40l22 12c-8 12-12 26-14 44l-28 6Zm280 0c-4-18-10-30-18-40l-22 12c8 12 12 26 14 44l28 6Z', trim, `stroke="${ink}" stroke-width="3" stroke-linejoin="round"`) +
      p('M222 288l10-6 10 6v12l-10 6-10-6Z', trim, `stroke="${ink}" stroke-width="2.4"`) + line('M150 250v96', 2.6);
  }
  const leather = pick(['#6b3f2a', '#3a3a44', '#4f5a37', '#7a5a34', '#334a5e'], v.id, 'leather');
  const fleece = n('fleece') < .45, scarf = n('scarf') < .5 && !fleece;
  return body(shoulders, leather) + shade + body('M116 228l-16 118h100l-16-118-34 14Z', pick(['#d9cfbd', '#2b3345', '#8c3b36', '#39566a'], v.id, 'shirt'), 3) +
    (fleece
      ? body('M114 224c-20 2-38 20-36 42 10 8 14 4 18 10 6 16 14 34 22 50 8-10 4-24 8-34-8-22-12-46-12-68Zm72 0c20 2 38 20 36 42-10 8-14 4-18 10-6 16-14 34-22 50-8-10-4-24-8-34 8-22 12-46 12-68Z', '#efe2c6', 3.4)
      : body('M112 226 84 246l18 32-8 8 34 60h8l-12-118Zm76 0 28 20-18 32 8 8-34 60h-8l12-118Z', leather, 3.4)) +
    (scarf ? body('M108 222c10 20 74 20 84 0l8 20c-14 24-86 24-100 0Z', trim, 3.4) + body('M126 250l-8 58 26-4 4-46Z', trim, 3.4) : '') +
    (n('patch') < .6 ? p('M226 292l12-7 12 7v14l-12 7-12-7Z', trim, `stroke="${ink}" stroke-width="2.6"`) : '') + line('M54 300c4-16 10-26 18-34', 2.4, '#ffffff50');
}

function made(v: Visitor) {
  const n = (part: string) => roll(v.id, 'face', part);
  const flag = flagOf(v.flag);
  const trim = v.paint, first = v.name.split(' ')[0];
  const mayBeard = bearded.has(first);
  const tone = Math.floor(n('skin') * skins.length);
  const [skin, shadow] = skins[tone];
  const old = v.years > 14;
  const shade = old && n('grey') < .7 ? pick([hairs[5], hairs[6]], v.id, 'silver') : pick(n('dye') < .12 ? hairs.slice(7) : hairs.slice(0, tone > 3 ? 2 : tone > 1 ? 3 : 5), v.id, 'hair');
  const style: Style = pick(mayBeard ? brisk : soft, v.id, 'style');
  const [back, front] = hairOf(style, shade);
  const look = looks[v.mood];
  const jaw = mayBeard ? 'M98 112C96 74 204 74 202 112l-2 38c-2 22-12 38-26 50-14 10-34 10-48 0-14-12-24-28-26-50Z' : 'M99 112C98 74 202 74 201 112l-2 34c-3 24-20 46-49 60-29-14-46-36-49-60Z';
  const beard = mayBeard && n('beard') < .55, full = n('full') < .5;
  const extra = n('extra');
  const cap = flag.side === 'government' && n('cap') < .5;
  const goggles = flag.side === 'independent' && n('goggles') < .35, glasses = !goggles && extra < .16;
  const headset = !cap && extra > .74;
  const [out, inn] = look.brow;
  const brow = (s: 1 | -1) => line(`M${150 + s * 40} ${124 + out}Q${150 + s * 26} ${117 + (out + inn) / 2} ${150 + s * 13} ${123 + inn}`, mayBeard ? 6 : 4.6, shade[0]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 336" width="300" height="336">` +
    back +
    body('M124 186h52v48q-26 26-52 0Z', skin) + p('M124 198q26 22 52-4v24q-24 14-52 0Z', shadow) +
    '<g transform="translate(0 -8)">' + coat(v, trim) + '<path d="M8 344h284v14H8Z" fill="#0d1626"/></g>' +
    body('M100 130c-14-6-18 26-2 30Zm100 0c14-6 18 26 2 30Z', skin, 3.4) +
    `<clipPath id="f"><path d="${jaw}"/></clipPath>` + body(jaw, skin) +
    `<g clip-path="url(#f)">` + p('M206 80v140h-50c22-18 34-44 34-72 0-24-6-44-18-60Z', shadow, 'opacity=".62"') +
    p('M92 84h116v24c-30-10-76-10-116 4Z', shadow, 'opacity=".7"') +
    (beard ? p(full ? 'M96 148c6 14 12 18 22 20 10-6 54-6 64 0 10-2 16-6 22-20v70H96Z' : 'M126 178c6-10 42-10 48 0l4 38h-56Z', shade[0]) + p('M134 178q16-6 32 0-2 12-16 12t-16-12Z', skin) : '') +
    (mayBeard && !beard && n('stubble') < .5 ? p('M98 158c12 14 24 12 34 10h36c10 2 22 4 34-10v60H98Z', '#2a3350', 'opacity=".16"') : '') +
    p('M108 160q12 8 24 2M168 162q12 6 24-2', 'none', `stroke="#e2574c" stroke-opacity="${(v.mood === 'cheerful' || v.mood === 'warm' ? .42 : .18) * (tone > 3 ? .5 : 1)}" stroke-width="7" stroke-linecap="round"`) + '</g>' +
    eye(126, -1, pick(eyes, v.id, 'eyes'), look) + eye(174, 1, pick(eyes, v.id, 'eyes'), look) + brow(-1) + brow(1) +
    p('M151 146l7 18q-3 5-11 3Z', shadow) + line('M146 166q5 3 11-1', 2.6) +
    look.mouth +
    (old ? line('M114 156l8 3M186 156l-8 3M130 170q-3 5-2 9M170 170q3 5 2 9', 1.8, '#0d162670') : '') +
    (n('freckles') < .2 ? [[116, 158], [123, 162], [130, 157], [171, 158], [178, 162], [185, 157]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${shadow}"/>`).join('') : '') +
    (extra > .6 && extra < .74 ? line('M181 118l8 34', 3.2, '#f4c9b8') + line('M183 122l8 30', 1.4, '#a8584a') : '') +
    (glasses ? `<g fill="#bfeaff" fill-opacity=".22" stroke="${ink}" stroke-width="3.4"><rect x="106" y="126" width="38" height="28" rx="10"/><rect x="156" y="126" width="38" height="28" rx="10"/>` + '</g>' + line('M144 138h12M106 136l-8-3M194 136l8-3', 3) : '') +
    front +
    (cap ? body('M84 98C82 48 112 30 150 30s68 18 66 68c-40-14-92-14-132 0Z', '#1f2f50') + body('M84 98c40-16 92-16 132 0l4 12c-42-14-98-14-140 0Z', trim, 3.4) + body('M92 108c36-14 80-14 116 0-22 12-94 12-116 0Z', '#0f1930', 3.4) + p('M150 48l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z', trim, `stroke="${ink}" stroke-width="2.4"`) : '') +
    (goggles ? line('M88 98c36-18 88-18 124 0', 9, '#2c2230') + `<g stroke="${ink}" stroke-width="4"><rect x="106" y="72" width="40" height="27" rx="12" fill="${trim}"/><rect x="154" y="72" width="40" height="27" rx="12" fill="${trim}"/></g>` + p('M114 80l14-3-8 14ZM162 80l14-3-8 14Z', '#fff', 'opacity=".55"') : '') +
    (headset ? body('M90 128h15v34H90z', '#2b3a55', 3) + line('M96 160q6 28 34 26', 3.4) + `<circle cx="131" cy="186" r="4.4" fill="${trim}" stroke="${ink}" stroke-width="2"/>` : '') +
    (extra > .3 && extra < .42 ? `<circle cx="${n('ear') < .5 ? 95 : 205}" cy="163" r="3.6" fill="#ffd27a" stroke="${ink}" stroke-width="1.8"/>` : '') +
    // The lamp of the room, down one side.
    p('M8 346c2-62 26-86 74-100l6-2c-44 18-64 44-68 102Z', trim, 'opacity=".55"') +
    '</svg>';
}

const drawn = new Map<string, string>();
/** A bust on nothing, 300 × 336, as the address of a picture. */
export function captainPicture(v: Visitor) {
  let src = drawn.get(v.id);
  if (!src) drawn.set(v.id, (src = 'data:image/svg+xml,' + encodeURIComponent(made(v))));
  return src;
}
