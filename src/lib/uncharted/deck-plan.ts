import { stockKg } from './bench';
import { mateAt } from './crew';
import { circle, ellipse, line, path, rect, shape, text, type Drawing, type Mark, type Part } from './drawing';
import { usedPods } from './goods';
import { usedCabins } from './jobs';
import { magpie } from './ship';
import { roll, stations, type Game, type LineId } from './types';
import { lines, sheet, tierOf } from './upgrades';

// Her deck plan: every room she has, the rooms a yard can add, and who stands
// where. `rooms` is the list a screen reader hears. `deckPlan` is the same
// list drawn: a side cutaway with the bow to the left and a small view from
// above, 1200 by 520. Both are plain data worked out from the game, so the
// plan changes the moment a tier is bought, a plate is holed or a hand signs on.

export type Deck = 'upper' | 'main' | 'lower';
/** Fitted, or a room a yard can add (drawn dashed), or fitted and hit (drawn amber). */
export type RoomState = 'fitted' | 'dashed' | 'amber';
export type Unit = 'desks' | 'bunks' | 'cabins' | 'pods' | 'cradles' | 't' | 'days' | 'lines' | 'kg' | 'hull points' | 'mounts' | '% power' | 'g';
export interface Room {
  id: string;
  name: string;
  /** The name as it is drawn, where the full one is too long for the room. */
  label: string;
  /** One line of text, for a screen reader and for a tap. */
  line: string;
  deck: Deck;
  state: RoomState;
  /** What the room holds, or adds to her sheet when it is fitted. A dashed room says what its first tier would add. */
  count?: number;
  unit?: Unit;
  /** How much of the count is in use: pods loaded, bunks taken, craft aboard. */
  used?: number;
  /** Who stands there. */
  who?: string;
}
/** The part of a game the plan is drawn from. */
export type PlanGame = Pick<Game, 'seed' | 'name' | 'upgrades' | 'hull' | 'crew' | 'hold' | 'cabins' | 'craft' | 'bench'>;
export const planKeys = ['seed', 'name', 'upgrades', 'hull', 'crew', 'hold', 'cabins', 'craft', 'bench'] as const satisfies readonly (keyof Game)[];

const deskNames = { helm: 'Helm', tactical: 'Tactical', operations: 'Operations', engineer: 'Engineering' } as const;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const many = (n: number, one: string, more = one + 's') => n + ' ' + (n === 1 ? one : more);

// Rooms that can be hit, besides the three a worn hull always shows: scorched
// plates under three quarters, a dead light on the mast under a half, a
// venting tank under a quarter.
const sure = ['frame', 'mast', 'tanks'];
const soft = ['captain', 'bunks', 'galley', 'cabins', 'airlock', 'fabricator', 'bunker', 'racks', 'cradles', 'reactor', 'drive', 'mounts'];
/** The rooms that show her damage: more of them the lower her hull, and the same ones for the same save. */
export function hitRooms(game: Pick<Game, 'seed' | 'hull' | 'upgrades'>): string[] {
  const share = game.hull / sheet(game).hullPoints;
  const looks = share < 0.25 ? 3 : share < 0.5 ? 2 : share < 0.75 ? 1 : 0;
  const drawn = [...soft].sort((a, b) => roll(game.seed, 'hit', a) - roll(game.seed, 'hit', b));
  return [...sure.slice(0, looks), ...drawn.slice(0, looks)];
}

/** Every room of the plan, deck by deck. */
export function rooms(game: PlanGame): Room[] {
  const s = sheet(game);
  const t = (id: LineId) => tierOf(game, id);
  const step = (id: LineId, tier: number) => lines[id].steps[clamp(tier, 0, 3)];
  const added = (id: LineId, from: number): RoomState => (t(id) >= from ? 'fitted' : 'dashed');
  const loaded = usedPods(game);
  const fares = usedCabins(game);
  const aboard = game.craft.filter((c) => !c.away);
  const pilot = mateAt(game, 'pilot');
  const steward = mateAt(game, 'steward');
  const gunner = mateAt(game, 'gunner');
  const outer = t('hold') >= 2 ? step('hold', 2) - step('hold', 0) : step('hold', 1) - step('hold', 0);
  const forward = step('cabins', Math.min(t('cabins'), 1));
  const ring = t('cabins') >= 3 ? step('cabins', 3) - step('cabins', 1) : step('cabins', 2) - step('cabins', 1);
  const modules = t('provisions') >= 2 ? step('provisions', 2) - step('provisions', 0) : step('provisions', 1) - step('provisions', 0);
  const saddle = step('tanks', Math.max(1, t('tanks'))) - step('tanks', 0);
  const ringNames = ['the deck ring', 'the chin mount', 'a third ring on the cabin', 'a medium ring on the keel', 'a second medium ring on the keel'];
  const craftWords = game.craft.length
    ? game.craft.map((c) => c.name + (c.away ? ' is away' : ' is aboard')).join(', ') + '.'
    : 'Both are empty.';

  const list: Room[] = [
    // Upper deck
    {
      id: 'bridge', deck: 'upper', state: 'fitted', name: 'Bridge', label: 'Bridge',
      line: 'Four desks under the window band: helm, tactical, operations and engineering.',
      count: stations.length, unit: 'desks', used: stations.filter((st) => mateAt(game, st)).length,
    },
    ...stations.map((station): Room => {
      const mate = mateAt(game, station);
      return {
        id: 'desk-' + station, deck: 'upper', state: 'fitted', name: deskNames[station] + ' desk', label: deskNames[station],
        line: mate ? mate.name + ' stands the watch, skill ' + mate.skill + '.' : 'Nobody stands this watch.',
        who: mate?.name,
      };
    }),
    { id: 'captain', deck: 'upper', state: 'fitted', name: 'Captain’s cabin', label: 'Captain', line: 'Yours: a bunk, a desk and the ship’s papers.' },
    { id: 'mast', deck: 'upper', state: 'fitted', name: 'Sensor mast', label: 'Sensor mast', line: 'A dish, a yard and a lamp behind the cabin, with a mount for a sensor suite.' },
    {
      id: 'mounts', deck: 'upper', state: 'fitted', name: 'Gun mounts', label: 'Gun mounts',
      line: many(s.mounts, 'mount') + ': ' + ringNames.slice(0, s.mounts).join(', ').replace(/, ([^,]*)$/, ' and $1') + '. The guns are fitted on the bench.',
      count: s.mounts, unit: 'mounts', who: gunner?.name,
    },
    // Main deck
    {
      id: 'bunks', deck: 'main', state: 'fitted', name: 'Bunks', label: 'Bunks',
      line: many(s.bunks, 'bunk') + ' for the crew, ' + game.crew.length + ' taken.',
      count: s.bunks, unit: 'bunks', used: Math.min(s.bunks, game.crew.length),
    },
    {
      id: 'galley', deck: 'main', state: 'fitted', name: 'Galley and provisions store', label: 'Galley',
      line: 'The galley, and the store under it: ' + step('provisions', 0) + ' days of provisions. With all she has fitted she carries ' + s.provisionsDays + ' days.',
      count: step('provisions', 0), unit: 'days', who: steward?.name,
    },
    {
      id: 'store-modules', deck: 'main', state: added('provisions', 1), name: 'Store modules', label: 'Store modules',
      line:
        t('provisions') >= 2 ? 'Two store modules behind the cabin: ' + modules + ' days more.'
        : t('provisions') === 1 ? 'A store module behind the cabin: ' + modules + ' days more. A second fits beside it.'
        : 'A yard adds a store module behind the cabin: ' + modules + ' days more.',
      count: modules, unit: 'days',
    },
    {
      id: 'garden', deck: 'main', state: added('provisions', 3), name: 'Garden blister', label: 'Garden',
      line: (t('provisions') >= 3 ? 'A garden under glass: ' : 'The third tier of Provisions is a garden under glass: ') + (step('provisions', 3) - step('provisions', 2)) + ' days more.',
      count: step('provisions', 3) - step('provisions', 2), unit: 'days',
    },
    {
      id: 'cabins', deck: 'main', state: 'fitted', name: 'Passenger cabins', label: 'Cabins',
      line: many(forward, 'cabin') + ' for fares, ' + Math.min(forward, fares) + ' taken.' + (t('cabins') < 1 ? ' Two more fit beside them.' : ''),
      count: forward, unit: 'cabins', used: Math.min(forward, fares),
    },
    {
      id: 'cabin-ring', deck: 'main', state: added('cabins', 2), name: 'Cabin ring', label: 'Cabin ring',
      line:
        t('cabins') >= 3 ? 'Two rings of cabins behind the bridge: ' + ring + ' more.'
        : t('cabins') === 2 ? 'A ring of cabins behind the bridge: ' + ring + ' more. A second ring fits behind it.'
        : 'A yard adds a ring of cabins behind the bridge: ' + ring + ' more.',
      count: ring, unit: 'cabins', used: t('cabins') >= 2 ? clamp(fares - forward, 0, ring) : 0,
    },
    {
      id: 'airlock', deck: 'main', state: 'fitted', name: 'Airlock and docking collar', label: 'Airlock and collar',
      line: 'On the port side of the cabin. A station arm takes her here, and the shuttle’s passengers come in.',
    },
    {
      id: 'fabricator', deck: 'main', state: 'fitted', name: 'Fabricator bench', label: 'Fabricator',
      line: 'One line at the bench, tooling level ' + s.tooling + '. It makes ' + (s.tooling >= 2 ? 'small and medium parts.' : 'small parts.'),
      count: 1, unit: 'lines',
    },
    {
      id: 'workshop', deck: 'main', state: added('lines', 1), name: 'Workshop blister', label: 'Workshop',
      line:
        t('lines') >= 1 ? 'A workshop on the stern quarter with ' + many(t('lines'), 'more line') + '.' + (t('lines') < 3 ? ' There is room for ' + (3 - t('lines')) + ' more.' : '')
        : 'A yard adds a workshop with a second line. A second line builds a harvester.',
      count: Math.max(1, t('lines')), unit: 'lines',
    },
    {
      id: 'bunker', deck: 'main', state: 'fitted', name: 'Material bunker', label: 'Bunker',
      line: 'Material for the bench: ' + Math.round(stockKg(game)) + ' of ' + s.bunkerKg + ' kg aboard.',
      count: s.bunkerKg, unit: 'kg', used: Math.min(s.bunkerKg, Math.round(stockKg(game))),
    },
    // Lower deck
    {
      id: 'racks', deck: 'lower', state: 'fitted', name: 'Pod racks', label: 'Pod racks',
      line: 'Two rows of ten along the spine: ' + step('hold', 0) + ' pods, ' + Math.min(step('hold', 0), loaded) + ' loaded.',
      count: step('hold', 0), unit: 'pods', used: Math.min(step('hold', 0), loaded),
    },
    {
      id: 'racks-outer', deck: 'lower', state: added('hold', 1), name: 'Outer rack rows', label: 'Outer rows',
      line:
        t('hold') >= 2 ? 'A third and a fourth row of racks: ' + outer + ' pods more.'
        : t('hold') === 1 ? 'A third row of racks: ' + outer + ' pods more. A fourth fits on the other side.'
        : 'A yard adds a third row of racks: ' + outer + ' pods more.',
      count: outer, unit: 'pods', used: t('hold') >= 1 ? clamp(loaded - step('hold', 0), 0, outer) : 0,
    },
    {
      id: 'racks-deep', deck: 'lower', state: added('hold', 3), name: 'Deep racks', label: 'Deep racks',
      line: (t('hold') >= 3 ? 'Racks two deep under the keel: ' : 'The third tier of the Hold is racks two deep: ') + (step('hold', 3) - step('hold', 2)) + ' pods more.',
      count: step('hold', 3) - step('hold', 2), unit: 'pods', used: t('hold') >= 3 ? clamp(loaded - step('hold', 2), 0, step('hold', 3) - step('hold', 2)) : 0,
    },
    {
      id: 'cradles', deck: 'lower', state: 'fitted', name: 'Cradles', label: 'Cradles',
      line:
        'Two cradles under the stern quarter for craft up to ' + magpie.cradleMetres + ' m. ' + craftWords +
        (t('cradles') >= 3 ? ' One frame is long enough for a craft of 45 m.' : ''),
      count: magpie.cradles, unit: 'cradles', used: Math.min(magpie.cradles, aboard.length), who: pilot?.name,
    },
    {
      id: 'cradle-3', deck: 'lower', state: added('cradles', 1), name: 'Third cradle', label: 'Third cradle',
      line: t('cradles') >= 1 ? 'One more frame on the port shoulder.' : 'A yard adds a third cradle on the port shoulder.',
      count: 1, unit: 'cradles', used: t('cradles') >= 1 && game.craft[2] && !game.craft[2].away ? 1 : 0,
    },
    {
      id: 'cradle-4', deck: 'lower', state: added('cradles', 2), name: 'Fourth cradle', label: 'Fourth cradle',
      line: t('cradles') >= 2 ? 'One more frame on the starboard shoulder.' : 'A yard adds a fourth cradle on the starboard shoulder.',
      count: 1, unit: 'cradles', used: t('cradles') >= 2 && game.craft[3] && !game.craft[3].away ? 1 : 0,
    },
    {
      id: 'tanks', deck: 'lower', state: 'fitted', name: 'Tanks', label: 'Tanks',
      line: 'Two spheres hard against the cabin: ' + step('tanks', 0) + ' t of reaction mass. With all she has fitted she carries ' + s.tankKg / 1000 + ' t.',
      count: step('tanks', 0), unit: 't',
    },
    {
      id: 'saddle-tanks', deck: 'lower', state: added('tanks', 1), name: 'Saddle tanks', label: 'Saddle tanks',
      line: (t('tanks') >= 1 ? 'Saddle tanks on the spine: ' : 'A yard adds a pair of saddle tanks on the spine: ') + saddle + ' t more.',
      count: saddle, unit: 't',
    },
    {
      id: 'reactor', deck: 'lower', state: 'fitted', name: 'Reactor room', label: 'Reactor',
      line: 'Power at ' + s.power + '% of what she was built with. A shield and plating together want more.',
      count: s.power, unit: '% power',
    },
    {
      id: 'drive', deck: 'lower', state: 'fitted', name: 'Drive room', label: 'Drive room',
      line: 'Twin drives and their bells: ' + s.drives.at(-1) + ' g at most.',
      count: s.drives.at(-1), unit: 'g',
    },
    {
      id: 'frame', deck: 'lower', state: 'fitted', name: 'Frame and plating', label: 'Frame',
      line: 'Her frame is good for ' + s.hullPoints + ' hull points. Her hull stands at ' + game.hull + '.',
      count: s.hullPoints, unit: 'hull points', used: Math.min(s.hullPoints, game.hull),
    },
  ];
  const hit = hitRooms(game);
  return list.map((room) =>
    room.state === 'fitted' && hit.includes(room.id) ? { ...room, state: 'amber', line: room.line + ' Hit: a yard or a patch plate mends it.' } : room,
  );
}

/** What the fitted rooms hold of a thing, all told: her sheet's number. */
export const told = (list: Room[], unit: Unit) =>
  list.filter((room) => room.unit === unit && room.state !== 'dashed').reduce((n, room) => n + (room.count ?? 0), 0);

// ── The drawing ────────────────────────────────────────────────────────
// Side view: her 240 stations run from the stern at x 1156 to the bow at x 44,
// eight pixels to the metre. Heights are drawn taller than they are, so a
// room has space for its name. The view from above is to one scale.

export const PLAN_WIDTH = 1200;
export const PLAN_HEIGHT = 520;
// The view from above: pixels a hull unit, the bow, and the keel line.
const K = 2.085;
const tx = (station: number) => 44 + (240 - station) * K;
const ty = (abeam: number) => 432 + abeam * K;
const cell = (x: number, y: number, w: number, h: number, on: boolean, fitted = true) => rect(x, y, w, h, fitted ? (on ? 'cell on' : 'cell') : 'more', 2);

/** The plan as a drawing: one part for each room, and the sheet round them. */
export function deckPlan(game: PlanGame): Drawing {
  const list = rooms(game);
  const by = Object.fromEntries(list.map((room) => [room.id, room]));
  const s = sheet(game);
  const t = (id: LineId) => tierOf(game, id);
  /** The class of a piece a later tier adds: drawn like the room once fitted, faint until then. */
  const at = (id: LineId, from: number, k = 'room') => (t(id) >= from ? k : 'more');
  const marks: Record<string, Mark[]> = {};

  // The hull itself is the frame's part: cabin, spine and stern quarter, in both views.
  const posts = Array.from({ length: 11 }, (_, i) => 400 + i * 42.6);
  marks.frame = [
    path('M53 206L100 184L174 151L229 107.5L322 107.5L345 127L345 268L322 280L229 280L174 277L100 265L53 250Q40 228 53 206Z', 'hull'),
    shape([[181, 151.5], [225, 116.5], [229, 121], [185, 156]], 'glass'),
    line(345, 150, 832, 150, 'hull'),
    line(345, 237, 832, 237, 'hull'),
    ...posts.map((x) => line(x, 150, x, 237, 'thin')),
    ...posts.slice(0, -1).map((x, i) => line(x, 193, posts[i + 1], 150, 'thin')),
    shape([[832, 160], [859, 145], [897, 137.5], [1045, 137.5], [1068, 145], [1068, 253], [1045, 257.5], [897, 257.5], [859, 253], [832, 242.5]], 'hull'),
    // The radiator she was built with, canted up from the shoulder.
    shape([[934, 134], [1038, 134], [1032, 80], [940, 80]], 'thin'),
    ...[956, 978, 1000, 1022].map((x) => line(x, 134, x - 2, 80, 'thin')),
    // Ribs along the spine, doubled plates on the cabin, a belt of plate round the stern.
    ...posts.flatMap((x) => [rect(x - 2.5, 144, 5, 12, at('frame', 1, 'plate'), 1), rect(x - 2.5, 231, 5, 12, at('frame', 1, 'plate'), 1)]),
    shape([[58, 209.5], [101, 187.5], [175, 154.5], [230, 111], [321, 111], [341.5, 128.5]], at('frame', 2, 'hull'), true),
    shape([[58, 246.5], [101, 261.5], [174.5, 273.5], [229, 276.5], [321, 276.5], [341.5, 266.5]], at('frame', 2, 'hull'), true),
    shape([[1045, 133.5], [1072, 142.5], [1072, 174]], at('frame', 3, 'plate'), true),
    shape([[1072, 226], [1072, 255.5], [1045, 261.5]], at('frame', 3, 'plate'), true),
    line(470, 257, 470, 240, 'lead'),
    text(455, 271, 'Frame · hull ' + game.hull + ' of ' + s.hullPoints, 'name'),
    // From above.
    path(
      'M48.2 420.7L69 412L102.4 402.8L127.4 398.6L169.1 398.6L179.5 407L179.5 457L169.1 465.4L127.4 465.4L102.4 461.2L69 452L48.2 443.3Q41 432 48.2 420.7Z',
      'hull',
    ),
    shape([[119, 400], [142, 398.6], [142, 465.4], [119, 464]], 'band'),
    line(179.5, 429, 398.5, 429, 'hull'),
    line(179.5, 435, 398.5, 435, 'hull'),
    shape([[398.5, 419.5], [411, 392.4], [427.6, 373.6], [494.4, 373.6], [504.8, 380.9], [504.8, 483.1], [494.4, 490.4], [427.6, 490.4], [411, 471.6], [398.5, 444.5]], 'hull'),
  ];

  // Upper deck
  marks.bridge = [
    shape([[168, 166], [168, 160], [176, 156.5], [228, 113.5], [262, 113.5], [262, 166]], 'room'),
    line(270, 101, 257, 119, 'lead'),
    text(264, 97, 'Bridge', 'name'),
  ];
  stations.forEach((station, i) => {
    const x = 186 + i * 20;
    const y = 128 - i * 18;
    const room = by['desk-' + station];
    marks[room.id] = [
      rect(x - 6, 157, 12, 6, room.who ? 'cell on' : 'cell', 1.5),
      line(x, 156, x, y - 4, 'lead'),
      text(x - 5, y, room.label + ' · ' + (room.who ?? 'nobody'), 'who', 'end'),
    ];
  });
  marks.captain = [shape([[266, 113.5], [320, 113.5], [341, 131], [341, 166], [266, 166]], 'room'), text(303, 146, by.captain.label, 'name', 'middle')];
  marks.mast = [
    rect(349, 138, 18, 12, 'room', 2),
    line(358, 138, 358, 56, 'hull'),
    line(349, 74, 367, 74, 'hull'),
    path('M350 56Q358 66 366 56', 'hull'),
    circle(358, 51, 2.6, 'cell on'),
    text(371, 62, by.mast.label, 'name'),
  ];
  marks.mounts = [
    rect(606, 143, 16, 7, 'room', 2),
    circle(614, 138, 6, 'room'),
    line(614, 138, 598, 130, 'hull'),
    circle(150, 286, 6, 'room'),
    line(150, 286, 133, 291, 'hull'),
    circle(336, 112, 6, at('mounts', 1)),
    circle(520, 248, 8, at('mounts', 2)),
    circle(700, 248, 8, at('mounts', 3)),
    line(614, 84, 614, 131, 'lead'),
    text(614, 79, by.mounts.label + ' · ' + s.mounts, 'name', 'middle'),
  ];

  // Main deck
  const crewAboard = by.bunks.used ?? 0;
  marks.bunks = [
    shape([[104, 187], [131, 174], [170, 174], [170, 234], [104, 234]], 'room'),
    ...Array.from({ length: s.bunks }, (_, i) => cell(111 + Math.floor(i / 2) * 19, 196 + (i % 2) * 19, 15, 15, i < crewAboard)),
    text(143, 190, by.bunks.label, 'name', 'middle'),
  ];
  marks.galley = [
    rect(174, 174, 58, 60, 'room'),
    shape([[112, 242], [341, 242], [341, 265], [320, 276], [229, 276], [174, 273], [112, 263]], 'room'),
    line(203, 234, 203, 242, 'thin'),
    text(203, 208, by.galley.label, 'name', 'middle'),
    text(228, 263, 'Stores · ' + s.provisionsDays + ' days', 'note', 'middle'),
  ];
  const fares = usedCabins(game);
  marks.cabins = [
    rect(236, 174, 62, 60, 'room'),
    ...Array.from({ length: 6 }, (_, i) => cell(241 + Math.floor(i / 2) * 19, 196 + (i % 2) * 19, 15, 15, i < fares, i < (by.cabins.count ?? 4))),
    text(267, 190, by.cabins.label, 'name', 'middle'),
  ];
  const ringCells = by['cabin-ring'].state === 'dashed' ? 0 : (by['cabin-ring'].count ?? 0);
  const ringFares = by['cabin-ring'].used ?? 0;
  marks['cabin-ring'] = [
    rect(378, 106, 46, 42, 'room', 6),
    ...[0, 1].map((i) => cell(384 + i * 19, 120, 15, 15, i < ringFares, i < ringCells)),
    rect(428, 106, 70, 42, at('cabins', 3), 6),
    ...[0, 1, 2, 3].map((i) => cell(433 + i * 16, 120, 13, 15, i + 2 < ringFares, i + 2 < ringCells)),
    text(438, 98, by['cabin-ring'].label, 'name', 'middle'),
  ];
  marks['store-modules'] = [
    rect(506, 112, 42, 36, 'room', 4),
    line(506, 124, 548, 124, 'thin'),
    rect(552, 112, 42, 36, at('provisions', 2), 4),
    text(550, 98, by['store-modules'].label, 'name', 'middle'),
  ];
  marks.garden = [path('M632 148L632 130Q666 98 700 130L700 148Z', 'room'), path('M644 148Q666 118 688 148', 'thin'), text(666, 98, by.garden.label, 'name', 'middle')];
  marks.airlock = [
    rect(302, 174, 39, 60, 'room'),
    circle(321.5, 206, 12, 'room'),
    circle(321.5, 206, 7, 'thin'),
    line(321.5, 219, 321.5, 289, 'lead'),
    text(310, 302, by.airlock.label, 'name'),
    rect(tx(190) - 5, 465.4, 10, 5, 'room', 1),
  ];
  marks.fabricator = [
    shape([[838, 196], [838, 161], [861, 149], [897, 142], [946, 142], [946, 196]], 'room'),
    ...[0, 1, 2].map((i) => rect(868 + i * 14, 180, 10, 10, s.tooling > i ? 'cell on' : 'more', 2)),
    text(912, 190, 'tooling ' + s.tooling, 'note'),
    text(894, 168, by.fabricator.label, 'name', 'middle'),
  ];
  const moreLines = by.workshop.state === 'dashed' ? 0 : t('lines');
  marks.workshop = [
    path('M862 143.5L862 124Q892 100 922 124L922 137.5L897 137.5Z', 'room'),
    ...[0, 1, 2].map((i) => cell(871 + i * 15, 121, 11, 11, i < moreLines, i < moreLines)),
    text(892, 98, by.workshop.label, 'name', 'middle'),
  ];
  marks.bunker = [
    shape([[950, 142], [1045, 142], [1062, 148], [1062, 196], [950, 196]], 'room'),
    ...[0, 1, 2].flatMap((tier) => [0, 1, 2].map((i) => rect(956 + tier * 36 + i * 10, 184, 8, 8, at('bunker', tier + 1, 'cell on'), 1.5))),
    text(1006, 161, by.bunker.label, 'name', 'middle'),
    text(1006, 178, s.bunkerKg + ' kg', 'note', 'middle'),
  ];

  // Lower deck
  const loaded = usedPods(game);
  const pitch = (392 - 206) / 10;
  marks.racks = [
    ...Array.from({ length: 10 }, (_, i) => cell(404 + i * 42.6, 195, 34.6, 40, 9 - i < loaded)),
    rect(532, 157, 162, 24, 'blank', 3),
    text(613, 174, by.racks.label + ' · ' + s.pods + ' pods', 'name', 'middle'),
    // From above: port row, then starboard, the after bays first.
    ...Array.from({ length: 10 }, (_, i) => cell(206 + i * pitch, 443.5, 15, 12, 9 - i < loaded)),
    ...Array.from({ length: 10 }, (_, i) => cell(206 + i * pitch, 408.5, 15, 12, 9 - i < loaded - 10)),
  ];
  const outerOn = by['racks-outer'].used ?? 0;
  marks['racks-outer'] = [
    ...Array.from({ length: 8 }, (_, i) => cell(206 + (i + 2) * pitch, 459, 15, 12, 7 - i < outerOn, t('hold') >= 1)),
    ...Array.from({ length: 8 }, (_, i) => cell(206 + (i + 2) * pitch, 393, 15, 12, 7 - i < outerOn - 8, t('hold') >= 2)),
  ];
  const deepOn = by['racks-deep'].used ?? 0;
  marks['racks-deep'] = Array.from({ length: 12 }, (_, i) => cell(206 + i * 15.5, 426, 13, 12, 11 - i < deepOn, t('hold') >= 3));
  const craftAt = (i: number) => (game.craft[i] ? (game.craft[i].away ? 'away' : 'aboard') : 'empty');
  const shuttle = (x: number, y: number, how: string): Mark[] =>
    how === 'empty' ? [] : [path('M' + x + ' ' + (y + 5) + 'q0-5 8-5h28l5 3h22l4 2-4 2h-22l-5 3h-28q-8 0-8-5Z', how === 'aboard' ? 'cell on' : 'more')];
  const frameAbove = (y: number, i: number, fitted = true): Mark[] => [rect(414, y - 8, 90, 16, fitted ? 'room' : 'more', 3), ...(fitted ? shuttle(425, y - 6, craftAt(i)) : [])];
  marks.cradles = [
    line(902, 257.5, 902, 272, 'hull'),
    line(1030, 257.5, 1030, 272, 'hull'),
    line(890, 272, 1042, 272, 'hull'),
    ...[906, 946, 986, 1026].map((x) => line(x, 272, x, 279, 'hull')),
    ...(craftAt(0) === 'empty'
      ? []
      : [
          path('M896 298Q896 281 918 281L960 281L966 288L1030 288L1037 300L1030 311L918 311Q896 311 896 298Z', craftAt(0) === 'aboard' ? 'cell on' : 'more'),
          line(912, 318, 1022, 318, craftAt(0) === 'aboard' ? 'hull' : 'more'),
        ]),
    line(686, 272, 890, 272, at('cradles', 3, 'hull')),
    ...[700, 780].map((x) => line(x, 262, x, 272, at('cradles', 3, 'hull'))),
    text(966, 340, by.cradles.label + ' · ' + s.cradles, 'name', 'middle'),
    ...frameAbove(ty(15), 0),
    ...frameAbove(ty(-15), 1),
    rect(tx(62.5) - 70, ty(27) - 7, 70, 14, at('cradles', 3), 3),
  ];
  marks['cradle-3'] = [rect(414, ty(27) - 7, 90, 14, 'room', 3), ...(t('cradles') >= 1 ? shuttle(425, ty(27) - 5, craftAt(2)) : [])];
  marks['cradle-4'] = [rect(414, ty(-27) - 7, 90, 14, 'room', 3), ...(t('cradles') >= 2 ? shuttle(425, ty(-27) - 5, craftAt(3)) : [])];
  marks.tanks = [
    ellipse(373, 200, 22, 32, 'room'),
    line(351, 200, 395, 200, 'thin'),
    text(352, 262, by.tanks.label + ' · ' + s.tankKg / 1000 + ' t', 'name'),
    circle(tx(169), ty(8.4), 10, 'room'),
    circle(tx(169), ty(-8.4), 10, 'room'),
  ];
  marks['saddle-tanks'] = [
    rect(708, 118, 36, 30, 'room', 13),
    rect(748, 118, 36, 30, at('tanks', 2), 13),
    rect(788, 118, 36, 30, at('tanks', 3), 13),
    text(766, 98, by['saddle-tanks'].label, 'name', 'middle'),
  ];
  marks.reactor = [
    shape([[838, 200], [940, 200], [940, 253], [861, 253], [838, 240]], 'room'),
    circle(860, 226, 7, 'cell on'),
    ...[1, 2, 3].map((tier) => circle(860, 226, 7 + tier * 4, at('reactor', tier, 'thin'))),
    text(909, 222, by.reactor.label, 'name', 'middle'),
    text(909, 240, s.power + '%', 'note', 'middle'),
  ];
  const bells = [0, 14, 28, 44][t('drive')];
  marks.drive = [
    shape([[944, 200], [1062, 200], [1062, 249], [1045, 253], [944, 253]], 'room'),
    text(1003, 222, by.drive.label, 'name', 'middle'),
    text(1003, 240, s.drives.at(-1) + ' g', 'note', 'middle'),
    shape([[1068, 178], [1084, 178], [1146 + bells, 150 - bells / 4], [1146 + bells, 250 + bells / 4], [1084, 222], [1068, 222]], 'room'),
    ...(t('drive') < 3 ? [shape([[1146 + bells, 150 - bells / 4], [1190, 139], [1190, 261], [1146 + bells, 250 + bells / 4]], 'more')] : []),
    // The second radiator pair stands above the first.
    shape([[941, 76], [1031, 76], [1027, 46], [945, 46]], at('drive', 2, 'thin')),
    // From above: two bells.
    ...[-11, 11].flatMap((side) => {
      const y = ty(side);
      const reach = bells * 0.36;
      return [shape([[504.8, y - 6], [540 + reach, y - 12 - reach / 5], [540 + reach, y + 12 + reach / 5], [504.8, y + 6]], 'room')];
    }),
  ];

  const part = (room: Room): Part => ({
    id: 'dp-' + room.id,
    k: 'dp-room',
    state: room.state,
    name: room.name,
    line: room.line + (room.who && !room.id.startsWith('desk-') ? ' ' + room.who + ' sees to it.' : ''),
    pick: room.id,
    marks: marks[room.id] ?? [],
  });
  // The frame is drawn first, so every room lies over the hull it is in.
  const order = [by.frame, ...list.filter((room) => room.id !== 'frame')];
  const metres20 = (1112 / magpie.metres) * 20;
  const key: Part = {
    id: 'dp-key',
    k: 'dp-key',
    marks: [
      text(470, 34, game.name + ' · ' + magpie.class + ' class · ' + magpie.registry + ' · ' + magpie.metres + ' m', 'title'),
      line(1156 - metres20, 30, 1156, 30, 'hull'),
      line(1156 - metres20, 25, 1156 - metres20, 35, 'hull'),
      line(1156, 25, 1156, 35, 'hull'),
      text(1156 - metres20 / 2, 22, '20 m', 'note', 'middle'),
      text(44, 384, 'From above', 'title'),
      text(44, 300, 'Bow', 'title'),
      text(1156, 300, 'Stern', 'title', 'end'),
      rect(640, 388, 24, 15, 'room', 2),
      text(672, 400, 'Fitted', 'note'),
      rect(748, 388, 24, 15, 'more', 2),
      text(780, 400, 'A yard can add it', 'note'),
      rect(934, 388, 24, 15, 'room hit', 2),
      text(966, 400, 'Hit', 'note'),
      rect(1030, 388, 24, 15, 'cell on', 2),
      text(1062, 400, 'In use', 'note'),
      text(640, 440, s.pods + ' pods · ' + s.cabins + ' cabins · ' + s.bunks + ' bunks · ' + s.cradles + ' cradles', 'name'),
      text(640, 462, s.tankKg / 1000 + ' t of tank · ' + s.provisionsDays + ' days of stores · ' + s.hullPoints + ' hull points', 'note'),
      text(640, 482, s.drives.at(-1) + ' g · ' + s.mounts + ' gun mounts · ' + s.lines + (s.lines === 1 ? ' fabricator line' : ' fabricator lines') + ' · ' + s.bunkerKg + ' kg bunker', 'note'),
    ],
  };
  return {
    k: 'pp-plan',
    w: PLAN_WIDTH,
    h: PLAN_HEIGHT,
    name: 'Deck plan of ' + game.name + ': a side cutaway with the bow to the left, and a view from above.',
    parts: [key, ...order.map(part)],
  };
}
