import { stockKg } from './bench';
import { BED_BONUS, mateAt } from './crew';
import { circle, ellipse, line, path, rect, shape, text, type Drawing, type Mark, type Part } from './drawing';
import { usedCabins } from './jobs';
import { podWords, seats, stowage, type PodSize, type Seat, type Stowed } from './pods';
import { magpie } from './ship';
import { roll, stations, type Game, type LineId } from './types';
import { lines, sheet, stepAt, tierOf } from './upgrades';

// Her deck plan: every room she has, the rooms a yard can add, and who stands
// where. `rooms` is the list a screen reader hears. `deckPlan` is the same
// list drawn: a side cutaway with the bow to the left and a small view from
// above, 1200 by 520. Both are plain data worked out from the game, so the
// plan changes the moment a tier is bought, a plate is holed or a hand signs on.
//
// What a yard adds is drawn where the hull wears it (src/engine/uncharted/
// windfall-dress.ts), station for station: saddle tanks on the top chord,
// store modules under the keel behind the cabin, a band of cabins round the
// cabin, racks on to the cabin and outboard at both ends, frames ahead of the
// cradles. Every pod is drawn in the place it stands in, as long as it is.

export type Deck = 'upper' | 'main' | 'lower';
/** Fitted, or a room a yard can add (drawn dashed), or fitted and hit (drawn amber). */
export type RoomState = 'fitted' | 'dashed' | 'amber';
export type Unit = 'desks' | 'bunks' | 'beds' | 'cabins' | 'pods' | 'cradles' | 't' | 'days' | 'lines' | 'kg' | 'hull points' | 'mounts' | '% power' | 'g';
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
export type PlanGame = Pick<Game, 'seed' | 'name' | 'upgrades' | 'engines' | 'hull' | 'crew' | 'hold' | 'cabins' | 'craft' | 'bench'>;
export const planKeys = ['seed', 'name', 'upgrades', 'engines', 'hull', 'crew', 'hold', 'cabins', 'craft', 'bench'] as const satisfies readonly (keyof Game)[];

const deskNames = { helm: 'Helm', tactical: 'Tactical', operations: 'Operations', engineer: 'Engineering' } as const;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const many = (n: number, one: string, more = one + 's') => n + ' ' + (n === 1 ? one : more);
const listed = (words: string[]) => words.join(', ').replace(/, ([^,]*)$/, ' and $1');

// The three looks of a worn hull, as she wears them outside: scorched plates
// under three quarters, a dead light under a half, a venting tank under a
// quarter. Each brings one more room with it, drawn by the save's seed.
const sure = ['frame', 'mast', 'tanks'];
const soft = ['captain', 'bunks', 'galley', 'cabins', 'airlock', 'fabricator', 'bunker', 'racks', 'cradles', 'reactor', 'drive', 'mounts'];
/** The rooms that show her damage: more of them the lower her hull, and the same ones for the same save. */
export function hitRooms(game: Pick<Game, 'seed' | 'hull' | 'upgrades'>): string[] {
  const share = game.hull / sheet(game).hullPoints;
  const looks = share < 0.25 ? 3 : share < 0.5 ? 2 : share < 0.75 ? 1 : 0;
  const drawn = [...soft].sort((a, b) => roll(game.seed, 'hit', a) - roll(game.seed, 'hit', b));
  return [...sure.slice(0, looks), ...drawn.slice(0, looks)];
}

/** Which room a place in her racks belongs to. */
const rackOf = ({ outer, level, bay }: Pick<Seat, 'outer' | 'level' | 'bay'>) =>
  outer ? 'racks-outboard' : level && bay > 5 ? 'racks-upper' : 'racks';
const podsIn = (game: Pick<Game, 'hold' | 'upgrades'>) => stowage(game.hold, tierOf(game, 'hold')).flat();

/** Every room of the plan, deck by deck. */
export function rooms(game: PlanGame): Room[] {
  const s = sheet(game);
  const t = (id: LineId) => tierOf(game, id);
  const step = (id: LineId, tier: number) => stepAt(lines[id], clamp(tier, 0, 4));
  const added = (id: LineId, from: number): RoomState => (t(id) >= from ? 'fitted' : 'dashed');
  const stowed = podsIn(game);
  /** Places taken in a room of racks, counted one by one: a long pod may stand in two rooms. */
  const taken = (room: string) =>
    stowed.reduce((n, pod) => n + Array.from({ length: pod.size }, (_, i) => rackOf({ ...pod, bay: pod.bay + i })).filter((id) => id === room).length, 0);
  const fares = usedCabins(game);
  const aboard = game.craft.filter((c) => !c.away);
  const pilot = mateAt(game, 'pilot');
  const steward = mateAt(game, 'steward');
  const gunner = mateAt(game, 'gunner');
  const first = step('hold', 0);
  const upper = step('hold', 1) - first;
  const outboard = step('hold', Math.max(2, t('hold'))) - step('hold', 1);
  const forward = step('cabins', Math.min(t('cabins'), 1));
  const ring = step('cabins', Math.max(2, t('cabins'))) - step('cabins', 1);
  const modules = step('provisions', clamp(t('provisions'), 1, 2)) - step('provisions', 0);
  const saddle = step('tanks', Math.max(1, t('tanks'))) - step('tanks', 0);
  const ahead = step('cradles', clamp(t('cradles'), 1, 2)) - step('cradles', 0);
  const rings = ['the deck tub', 'the chin mount', 'a ring on the foredeck', 'a medium ring under the cabin', 'a medium ring on the after deck'];
  const craftWords = game.craft.length
    ? game.craft.map((c) => c.name + (c.away ? ' is away' : ' is aboard')).join(', ') + '.'
    : 'Both are empty.';
  const craftAhead = game.craft.slice(magpie.cradles).filter((c) => !c.away).length;

  const list: Room[] = [
    // Upper deck
    {
      id: 'bridge', deck: 'upper', state: 'fitted', name: 'Bridge', label: 'Bridge',
      line: 'Four desks under the window band: helm, tactical, operations and engineering.' + (t('computer') ? ' A course computer of tier ' + t('computer') + ' stands under the helm: ' + step('computer', t('computer')) + '% more from a tonne.' : ''),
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
      line: many(s.mounts, 'mount') + ': ' + listed(rings.slice(0, s.mounts)) + '. The guns are fitted on the bench.',
      count: s.mounts, unit: 'mounts', who: gunner?.name,
    },
    {
      id: 'saddle-tanks', deck: 'upper', state: added('tanks', 1), name: 'Saddle tanks', label: 'Saddle tanks',
      line: (t('tanks') >= 4 ? 'Saddle tanks on the top of the spine, and a long pair under it off our own slip: ' : t('tanks') >= 1 ? 'Saddle tanks on the top of the spine: ' : 'A yard adds a pair of saddle tanks on the top of the spine: ') + saddle + ' t more.',
      count: saddle, unit: 't',
    },
    {
      id: 'engine-house', deck: 'upper', state: 'fitted', name: 'Engine house', label: 'Engine house',
      line: 'A glazed house on the after deck, over the reactor. A ladder goes down to the bench and the engines. There is always a light on.',
      who: mateAt(game, 'engineer')?.name,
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
      id: 'cabins', deck: 'main', state: 'fitted', name: 'Passenger cabins', label: 'Cabins',
      line: many(forward, 'cabin') + ' for fares, ' + Math.min(forward, fares) + ' taken.' + (t('cabins') < 1 ? ' Two more fit beside them.' : ''),
      count: forward, unit: 'cabins', used: Math.min(forward, fares),
    },
    {
      id: 'cabin-ring', deck: 'main', state: added('cabins', 2), name: 'Cabin ring', label: 'Cabin ring',
      line:
        t('cabins') >= 4 ? 'Two bands of cabins round the cabin, and a saloon on the roof behind the bridge: ' + ring + ' more.'
        : t('cabins') === 3 ? 'Two bands of cabins round the cabin, behind the bridge: ' + ring + ' more.'
        : t('cabins') === 2 ? 'A band of cabins round the cabin, behind the bridge: ' + ring + ' more. A second band fits behind it.'
        : 'A yard adds a band of cabins round the cabin, behind the bridge: ' + ring + ' more.',
      count: ring, unit: 'cabins', used: t('cabins') >= 2 ? clamp(fares - forward, 0, ring) : 0,
    },
    {
      id: 'sick-bay', deck: 'main', state: added('sickbay', 1), name: 'Sick bay', label: 'Sick bay',
      line:
        t('sickbay') ? many(step('sickbay', t('sickbay')), 'bed') + ' in the nose of the cabin. Fares pay ' + Math.round(step('sickbay', t('sickbay')) * BED_BONUS * 100) + '% more, and short rations cost the crew nothing at their desks.' + (t('sickbay') > 3 ? ' Under it is the storm shelter, with water in its walls: no dose at Jupiter.' : '')
        : 'A yard adds a sick bay in the nose of the cabin, with a bed.',
      count: step('sickbay', Math.max(1, t('sickbay'))), unit: 'beds',
    },
    {
      id: 'airlock', deck: 'main', state: 'fitted', name: 'Airlock and docking collar', label: 'Airlock',
      line: 'On the port side of the cabin. A station arm takes her here, and the shuttle’s passengers come in.',
    },
    {
      id: 'passage', deck: 'main', state: 'fitted', name: 'Spine passage', label: 'Spine passage',
      line: 'The way aft: a pressure tube down the middle of the spine, from the airlock to the fabricator and the reactor room. The pods stand either side of it, the arm runs over it, and a ladder goes up to the deck tub.',
    },
    {
      id: 'fabricator', deck: 'main', state: 'fitted', name: 'Fabricator bench', label: 'Fabricator',
      line: 'One line at the bench, tooling level ' + s.tooling + '. It makes ' + (s.tooling >= 2 ? 'small and medium parts.' : 'small parts.'),
      count: 1, unit: 'lines',
    },
    {
      id: 'workshop', deck: 'main', state: added('lines', 1), name: 'Workshop blister', label: 'Workshop',
      line:
        t('lines') >= 1 ? 'A workshop on the wall of the stern quarter with ' + many(t('lines'), 'more line') + '.' + (t('lines') < 3 ? ' There is room for ' + (3 - t('lines')) + ' more.' : '')
        : 'A yard adds a workshop on the starboard wall with a second line. A second line builds a harvester.',
      count: Math.max(1, t('lines')), unit: 'lines',
    },
    {
      id: 'bunker', deck: 'main', state: 'fitted', name: 'Material bunker', label: 'Bunker',
      line: 'Material for the bench: ' + Math.round(stockKg(game)) + ' of ' + s.bunkerKg + ' kg aboard.',
      count: s.bunkerKg, unit: 'kg', used: Math.min(s.bunkerKg, Math.round(stockKg(game))),
    },
    // Lower deck
    {
      id: 'store-modules', deck: 'lower', state: added('provisions', 1), name: 'Store modules', label: 'Store modules',
      line:
        t('provisions') >= 2 ? 'Two store modules under the keel behind the cabin: ' + modules + ' days more.'
        : t('provisions') === 1 ? 'A store module under the keel behind the cabin: ' + modules + ' days more. A second fits behind it.'
        : 'A yard adds a store module under the keel behind the cabin: ' + modules + ' days more.',
      count: modules, unit: 'days',
    },
    {
      id: 'garden', deck: 'lower', state: added('provisions', 3), name: 'Garden blister', label: 'Garden',
      line: (t('provisions') > 3 ? 'A garden under glass below the store modules, and a glass house down each side of them: ' + (step('provisions', 4) - step('provisions', 2)) + ' days more.' : (t('provisions') >= 3 ? 'A garden under glass, below the store modules: ' : 'The third tier of Provisions is a garden under glass: ') + (step('provisions', 3) - step('provisions', 2)) + ' days more.'),
      count: step('provisions', Math.max(3, t('provisions'))) - step('provisions', 2), unit: 'days',
    },
    {
      id: 'tanks', deck: 'lower', state: 'fitted', name: 'Tanks', label: 'Tanks',
      line: 'Two spheres hard against the cabin: ' + step('tanks', 0) + ' t of reaction mass. With all she has fitted she carries ' + s.tankKg / 1000 + ' t.',
      count: step('tanks', 0), unit: 't',
    },
    {
      id: 'cradles', deck: 'lower', state: 'fitted', name: 'Cradles', label: 'Cradles',
      line:
        'Two cradles under the stern quarter for craft up to ' + magpie.cradleMetres + ' m. ' + craftWords +
        (t('cradles') >= 3 ? ' The port frames are joined into one long enough for a craft of 45 m.' : ''),
      count: magpie.cradles, unit: 'cradles', used: Math.min(magpie.cradles, aboard.length), who: pilot?.name,
    },
    {
      id: 'cradles-forward', deck: 'lower', state: added('cradles', 1), name: 'Forward cradles', label: 'Forward cradles',
      line:
        t('cradles') >= 2 ? 'Two more frames under the spine, ahead of the first two.'
        : t('cradles') === 1 ? 'One more frame under the spine to port, ahead of the first two. A fourth fits to starboard.'
        : 'A yard adds a third cradle under the spine, ahead of the first two.',
      count: ahead, unit: 'cradles', used: t('cradles') >= 1 ? Math.min(ahead, craftAhead) : 0,
    },
    {
      id: 'racks', deck: 'lower', state: 'fitted', name: 'Pod racks', label: 'Pod racks',
      line:
        'Ten places a side along the spine and six over them: ' + first + ' in all, ' + taken('racks') + ' taken. ' +
        'A pod is one, two or four places long. ' + (stowed.length ? 'She carries ' + podWords(stowed) + '.' : 'She carries none.'),
      count: first, unit: 'pods', used: taken('racks'),
    },
    {
      id: 'arm', deck: 'lower', state: 'fitted', name: 'Cargo arm', label: 'Cargo arm',
      line: 'It rides a rail along the starboard racks and reaches both sides. It lifts pods in and out when the load changes. It is worked from the booth on the roof.' + (t('arm') ? ' A yard made it quicker: ' + step('arm', t('arm')) + '% of its first pace.' : ''),
    },
    {
      id: 'racks-upper', deck: 'lower', state: added('hold', 1), name: 'Forward upper racks', label: 'Upper racks',
      line: (t('hold') >= 1 ? 'The upper racks run on to the cabin: ' : 'A yard runs the upper racks on to the cabin: ') + upper + ' pods more.',
      count: upper, unit: 'pods', used: taken('racks-upper'),
    },
    {
      id: 'racks-outboard', deck: 'lower', state: added('hold', 2), name: 'Outboard racks', label: 'Outboard racks',
      line:
        t('hold') >= 3 ? 'Racks outboard at both ends of the spine, two high: ' + outboard + ' pods more.'
        : t('hold') === 2 ? 'Racks outboard at both ends of the spine: ' + outboard + ' pods more. A second row fits over them.'
        : 'The second tier of the Hold is racks outboard at both ends of the spine: ' + outboard + ' pods more.',
      count: outboard, unit: 'pods', used: taken('racks-outboard'),
    },
    {
      id: 'reactor', deck: 'lower', state: 'fitted', name: 'Reactor room', label: 'Reactor',
      line: 'Power at ' + s.power + '% of what she was built with. A shield and plating together want more.' + (t('cooling') ? ' Her coolers shed heat at ' + step('cooling', t('cooling')) + '%.' : '') + (t('cooling') > 3 ? ' The rain between her wings spares the bells: they wear 40% slower.' : ''),
      count: s.power, unit: '% power',
    },
    {
      id: 'drive', deck: 'lower', state: 'fitted', name: 'Drive room', label: 'Drive room',
      line: (s.engine.id === 'twins' ? 'Twin drives rated for ' : 'The ' + s.engine.name + ', rated for ') + s.drives.at(-1) + ' G.' + (s.drives.at(-1)! < 3 ? ' Transfer boost reaches 3 G and runs hotter.' : ''),
      count: s.drives.at(-1), unit: 'g',
    },
    {
      id: 'frame', deck: 'lower', state: 'fitted', name: 'Frame and plating', label: 'Frame',
      line: 'Her frame is good for ' + s.hullPoints + ' hull points' + (t('frame') >= 4 ? ', with a prow of belt metal' : '') + '. Her hull stands at ' + game.hull + '.',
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
/** Where a station of her hull is drawn in the side view. */
const sx = (station: number) => 1156 - station * (1112 / 240);
// The view from above: pixels a hull unit, the bow, and the keel line. Port is down.
const K = 2.085;
const tx = (station: number) => 44 + (240 - station) * K;
const ty = (abeam: number) => 432 + abeam * K;
// Her racks: ten bays a side from station 72, 9.2 stations each. Bay 0 is the aftermost and fills first.
const bayAt = (bay: number) => 72 + bay * 9.2;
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
  const craftAt = (i: number) => (game.craft[i] ? (game.craft[i].away ? 'away' : 'aboard') : 'empty');
  /** A small craft hanging in a frame, from the side and from above. An empty frame draws none. */
  const craftSide = (x: number, how: string): Mark[] =>
    how === 'empty' ? [] : [path('M' + Math.round(x) + ' 314q0-17 22-17h42l6 7h64l7 12-7 11h-112q-22 0-22-13Z', how === 'aboard' ? 'cell on' : 'more')];
  const craftAbove = (x: number, y: number, how: string): Mark[] =>
    how === 'empty' ? [] : [path('M' + Math.round(x) + ' ' + Math.round(y) + 'q0-5 8-5h28l5 3h22l4 2-4 2h-22l-5 3h-28q-8 0-8-5Z', how === 'aboard' ? 'cell on' : 'more')];

  // The hull itself is the frame's part: cabin, spine and stern quarter, in both views.
  const posts = Array.from({ length: 11 }, (_, i) => sx(bayAt(10 - i)));
  marks.frame = [
    path('M53 206L100 184L174 151L229 107.5L322 107.5L345 127L345 268L322 280L229 280L174 277L100 265L53 250Q40 228 53 206Z', 'hull'),
    shape([[181, 151.5], [225, 116.5], [229, 121], [185, 156]], 'glass'),
    line(345, 150, 832, 150, 'hull'),
    line(345, 237, 832, 237, 'hull'),
    ...posts.map((x) => line(x, 150, x, 237, 'thin')),
    shape([[832, 160], [859, 145], [897, 137.5], [1045, 137.5], [1068, 145], [1068, 253], [1045, 257.5], [897, 257.5], [859, 253], [832, 242.5]], 'hull'),
    // The radiator she was built with, canted up from the shoulder.
    shape([[940, 134], [1034, 134], [1028, 84], [946, 84]], 'thin'),
    ...[960, 980, 1000, 1020].map((x) => line(x, 134, x - (x - 987) * 0.12, 84, 'thin')),
    // Ribs along the spine, doubled plates on the brow of the cabin, a belt of plate round the stern.
    // A prow of belt metal.
    shape([[46, 212], [76, 196], [76, 256], [50, 249]], at('frame', 4, 'armour'), true),
    ...posts.flatMap((x) => [rect(x - 2.5, 144, 5, 12, at('frame', 1, 'plate'), 1), rect(x - 2.5, 231, 5, 12, at('frame', 1, 'plate'), 1)]),
    shape([[sx(231.5), 186.7], [100, 179.5], [sx(213), 148.7]], at('frame', 2, 'armour'), true),
    line(sx(55.5), 261, sx(24.5), 261, at('frame', 3, 'armour')),
    line(560, 239, 560, 271, 'lead'),
    text(440, 285, 'Frame · hull ' + game.hull + ' of ' + s.hullPoints, 'name'),
    // From above.
    path(
      'M48.2 420.7L69 412L102.4 402.8L127.4 398.6L169.1 398.6L179.5 407L179.5 457L169.1 465.4L127.4 465.4L102.4 461.2L69 452L48.2 443.3Q41 432 48.2 420.7Z',
      'hull',
    ),
    shape([[110, 401.5], [122, 399.5], [122, 464.5], [110, 462.5]], 'band'),
    line(179.5, 429, 398.5, 429, 'hull'),
    line(179.5, 435, 398.5, 435, 'hull'),
    shape([[398.5, 419.5], [411, 392.4], [427.6, 373.6], [494.4, 373.6], [504.8, 380.9], [504.8, 483.1], [494.4, 490.4], [427.6, 490.4], [411, 471.6], [398.5, 444.5]], 'hull'),
    rect(tx(50), 354, tx(30) - tx(50), 19.6, 'thin'),
    rect(tx(50), 490.4, tx(30) - tx(50), 19.6, 'thin'),
  ];

  // Upper deck
  marks.bridge = [
    // The course computer under the helm, a unit for each tier, and its eyes on the brow and behind the bridge.
    ...[1, 2, 3].map((tier) => rect(222 + tier * 9, 121, 6, 9, at('computer', tier, 'cell on'), 1)),
    circle(sx(215.5), 147, 3, at('computer', 1)),
    circle(tx(215.5), ty(-3.6), 2.4, at('computer', 2)),
    path('M' + Math.round(sx(180.6)) + ' 107q-8-3-9-11 9 2 9 11Z', at('computer', 3, 'hull')),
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
    // The deck tub and the chin mount she was built with.
    rect(sx(118) - 8, 143, 16, 7, 'room', 2),
    circle(sx(118), 138, 6, 'room'),
    line(sx(118), 138, sx(118) - 16, 130, 'hull'),
    circle(sx(216), 282, 6, 'room'),
    line(sx(216), 282, sx(216) - 17, 287, 'hull'),
    // A ring on the foredeck, one under the cabin, one on the after deck.
    circle(sx(227.2), 176, 6, at('mounts', 1)),
    circle(sx(204.5), 287.5, 7.5, at('mounts', 2)),
    circle(sx(29), 130, 7.5, at('mounts', 3)),
    line(sx(118), 84, sx(118), 131, 'lead'),
    text(sx(118), 79, by.mounts.label + ' · ' + s.mounts, 'name', 'middle'),
    circle(tx(118), 432, 4.5, 'room'),
    circle(tx(227.2), 432, 4, at('mounts', 1)),
    circle(tx(29), 432, 5, at('mounts', 3)),
  ];
  marks['saddle-tanks'] = [
    rect(sx(166), 108, sx(146) - sx(166), 34, 'room', 16),
    rect(sx(144), 108, sx(126) - sx(144), 34, at('tanks', 2), 16),
    rect(sx(85.5), 108, sx(73) - sx(85.5), 34, at('tanks', 3), 16),
    ...[sx(162.8), sx(149.2)].map((x) => line(x, 142, x, 150, 'thin')),
    // The long pair off our own slip, under the spine.
    rect(sx(154), 262, sx(107) - sx(154), 22, at('tanks', 4), 11),
    text(480, 98, by['saddle-tanks'].label, 'name', 'middle'),
    rect(tx(166), 422, tx(146) - tx(166), 20, 'room', 9),
    rect(tx(144), 422, tx(126) - tx(144), 20, at('tanks', 2), 9),
    rect(tx(85.5), 422, tx(73) - tx(85.5), 20, at('tanks', 3), 9),
  ];

  // Main deck
  const crewAboard = by.bunks.used ?? 0;
  marks.bunks = [
    shape([[104, 187], [131, 174], [170, 174], [170, 234], [104, 234]], 'room'),
    ...Array.from({ length: s.bunks }, (_, i) => cell(111 + Math.floor(i / 2) * 19, 196 + (i % 2) * 19, 15, 15, i < crewAboard)),
    text(143, 190, by.bunks.label, 'name', 'middle'),
  ];
  marks.galley = [
    rect(174, 174, 54, 60, 'room'),
    shape([[112, 242], [341, 242], [341, 265], [320, 276], [229, 276], [174, 273], [112, 263]], 'room'),
    line(201, 234, 201, 242, 'thin'),
    text(201, 208, by.galley.label, 'name', 'middle'),
    text(228, 263, 'Stores · ' + by.galley.count + ' days', 'note', 'middle'),
  ];
  const fares = usedCabins(game);
  marks.cabins = [
    rect(232, 174, 58, 60, 'room'),
    ...Array.from({ length: 6 }, (_, i) => cell(237 + Math.floor(i / 2) * 18, 196 + (i % 2) * 19, 14, 15, i < fares, i < (by.cabins.count ?? 4))),
    text(261, 190, by.cabins.label, 'name', 'middle'),
  ];
  const ringCells = by['cabin-ring'].state === 'dashed' ? 0 : (by['cabin-ring'].count ?? 0);
  const ringFares = by['cabin-ring'].used ?? 0;
  marks['cabin-ring'] = [
    // A band shows under the keel in a cutaway: the roof stays clear.
    rect(229, 282, 26, 26, 'room', 3),
    ...[0, 1].map((i) => cell(232 + i * 11, 289, 9, 12, i < ringFares, i < ringCells)),
    rect(296, 282, 26, 26, at('cabins', 3), 3),
    ...[0, 1, 2, 3].map((i) => cell(299 + (i % 2) * 11, 285 + Math.floor(i / 2) * 11, 9, 9, i + 2 < ringFares, i + 2 < ringCells)),
    // The saloon on the roof behind the bridge.
    rect(sx(195), 92, sx(184) - sx(195), 15, at('cabins', 4, 'glass'), 5),
    text(275.5, 327, by['cabin-ring'].label, 'name', 'middle'),
    ...[395, 465.4].flatMap((y) => [rect(tx(199.6), y, 10, 3.6, 'room'), rect(tx(185.3), y, 10, 3.6, at('cabins', 3))]),
  ];
  marks['sick-bay'] = [
    rect(sx(224.5), 236, sx(213.5) - sx(224.5), 5, 'room', 1),
    ...[0, 1, 2, 3].map((i) => cell(117 + i * 13, 223, 10, 7, false, i < (by['sick-bay'].state === 'dashed' ? 0 : by['sick-bay'].count!))),
    shape([[tx(219.5), ty(13.2)], [tx(213.5), ty(14.9)], [tx(213.5), ty(17)], [tx(219.5), ty(15.3)]], at('sickbay', 1)),
    shape([[tx(224.5), ty(11.8)], [tx(219.5), ty(13.2)], [tx(219.5), ty(15.3)], [tx(224.5), ty(13.9)]], at('sickbay', 2)),
    shape([[tx(224.5), ty(-11.8)], [tx(213.5), ty(-14.9)], [tx(213.5), ty(-17)], [tx(224.5), ty(-13.9)]], at('sickbay', 3)),
    line(tx(219), ty(15.6), 92, 487, 'lead'),
    text(60, 499, by['sick-bay'].label, 'name'),
  ];
  marks.airlock = [
    rect(294, 174, 47, 60, 'room'),
    circle(326, 204, 9, 'room'),
    circle(326, 204, 5, 'thin'),
    text(311, 204, by.airlock.label, 'name', 'middle', -90),
    rect(tx(190) - 5, 465.4, 10, 5, 'room', 1),
  ];
  // Down the middle of the spine, between the two rows of pods from the side and from above.
  const landing = sx(bayAt(5));
  marks.passage = [
    rect(345, 189, 832 - 345, 8, 'room', 3),
    ...Array.from({ length: 10 }, (_, i) => rect(sx(bayAt(i + 0.5)) - 3, 191.5, 6, 3, 'glass', 1)),
    rect(sx(118) - 3, 150, 6, 39, 'room', 1),
    line(landing, 197, landing, 247, 'lead'),
    text(landing, 259, by.passage.label, 'name', 'middle'),
    rect(tx(177), 428.5, tx(66) - tx(177), 7, 'room', 3),
  ];
  marks.fabricator = [
    shape([[838, 196], [838, 161], [861, 149], [897, 142], [946, 142], [946, 196]], 'room'),
    text(894, 164, by.fabricator.label, 'name', 'middle'),
    rect(860, 169, 14, 10, 'cell on', 2),
    text(894, 192, 'tooling ' + s.tooling, 'note', 'middle'),
  ];
  const moreLines = by.workshop.state === 'dashed' ? 0 : t('lines');
  marks.workshop = [
    // The bench lines it adds stand beside the first. The blister itself is on the wall: see it from above.
    ...[0, 1, 2].map((i) => cell(878 + i * 18, 169, 14, 10, i < moreLines, i < moreLines)),
    rect(tx(51.6), 365.6, tx(40) - tx(51.6), 8, 'room', 3),
    rect(tx(40), 365.6, tx(30.2) - tx(40), 8, at('lines', 2), 3),
    rect(tx(51.6), 490.4, tx(30.2) - tx(51.6), 8, at('lines', 3), 3),
    line(tx(30.2) + 3, 369.6, 510, 369.6, 'lead'),
    text(514, 374, by.workshop.label, 'name'),
  ];
  marks['engine-house'] = [
    shape([[sx(55), 137.5], [sx(55), 119], [sx(53.8), 114], [sx(47.2), 114], [sx(46), 119], [sx(46), 137.5]], 'room'),
    rect(sx(53.6), 120, sx(47.4) - sx(53.6), 7, 'glass', 1.5),
    line(sx(50.5), 137.5, sx(50.5), 142, 'hull'),
    line(sx(50.5), 114, 905, 103, 'lead'),
    text(934, 99, by['engine-house'].label, 'name', 'end'),
    rect(tx(55), 432 - 4.4 * K, tx(46) - tx(55), 8.8 * K, 'room', 3),
  ];
  marks.bunker = [
    shape([[950, 142], [1045, 142], [1062, 148], [1062, 196], [950, 196]], 'room'),
    ...[0, 1, 2].flatMap((tier) => [0, 1, 2].map((i) => rect(956 + tier * 36 + i * 10, 185, 8, 7, at('bunker', tier + 1, 'cell on'), 1.5))),
    text(1006, 161, by.bunker.label, 'name', 'middle'),
    text(1006, 178, s.bunkerKg + ' kg', 'note', 'middle'),
  ];

  // Lower deck
  marks['store-modules'] = [
    rect(sx(175.4), 242, sx(165.8) - sx(175.4), 38, 'room', 5),
    rect(sx(165.4), 242, sx(155.8) - sx(165.4), 38, at('provisions', 2), 5),
    text(440, 259, by['store-modules'].label, 'name'),
  ];
  marks.garden = [path('M352 281Q389 319 426 281Z', 'room'), path('M366 281Q389 304 412 281', 'thin'), text(389, 322, by.garden.label, 'name', 'middle')];
  marks.tanks = [
    ellipse(373, 200, 26, 33, 'room'),
    text(373, 198, by.tanks.label, 'name', 'middle'),
    text(373, 215, by.tanks.count + ' t', 'note', 'middle'),
    circle(tx(169), ty(8.4), 10, 'room'),
    circle(tx(169), ty(-8.4), 10, 'room'),
  ];
  marks.cradles = [
    line(890, 257.5, 890, 288, 'hull'),
    line(1042, 257.5, 1042, 288, 'hull'),
    line(sx(60), 288, sx(22), 288, 'hull'),
    ...[906, 946, 986, 1026].map((x) => line(x, 288, x, 295, 'hull')),
    ...craftSide(896, craftAt(0)),
    // The long cradle: the two port frames joined into one.
    line(sx(67), 288, sx(60), 288, at('cradles', 3, 'hull')),
    line(sx(63.5), 288, sx(63.5), 295, at('cradles', 3, 'hull')),
    text(966, 353, by.cradles.label + ' · ' + by.cradles.count, 'name', 'middle'),
    rect(tx(60), ty(15) - 8, tx(22) - tx(60), 16, 'room', 3),
    rect(tx(60), ty(-15) - 8, tx(22) - tx(60), 16, 'room', 3),
    ...craftAbove(tx(60) + 6, ty(15), craftAt(0)),
    ...craftAbove(tx(60) + 6, ty(-15), craftAt(1)),
    rect(tx(67), ty(15) - 4, tx(60) - tx(67), 8, at('cradles', 3), 1),
  ];
  marks['cradles-forward'] = [
    line(sx(101), 237, sx(101), 288, 'hull'),
    line(sx(71), 237, sx(71), 288, 'hull'),
    line(sx(105), 288, sx(67), 288, 'hull'),
    ...[sx(101) + 9, sx(101) + 49, sx(71) - 49, sx(71) - 9].map((x) => line(x, 288, x, 295, 'hull')),
    ...(t('cradles') >= 1 ? craftSide(sx(105) + 18, craftAt(2)) : []),
    text((sx(105) + sx(67)) / 2, 353, by['cradles-forward'].label + ' · ' + by['cradles-forward'].count, 'name', 'middle'),
    rect(tx(105), ty(15) - 9, tx(67) - tx(105), 18, 'room', 3),
    rect(tx(105), ty(-15) - 9, tx(67) - tx(105), 18, at('cradles', 2), 3),
    ...(t('cradles') >= 1 ? craftAbove(tx(105) + 6, ty(15), craftAt(2)) : []),
    ...(t('cradles') >= 2 ? craftAbove(tx(105) + 6, ty(-15), craftAt(3)) : []),
  ];
  const stowed = podsIn(game);
  const same = (a: Seat, b: Seat) => a.side === b.side && a.level === b.level && a.outer === b.outer;
  const under = (pod: Stowed, seat: Seat) => same(pod, seat) && seat.bay >= pod.bay && seat.bay < pod.bay + pod.size;
  /** The racks of one room: a box for each pod, as long as the pod is, one for each empty place, and a faint one where a yard can add a place. */
  const boxes = (room: string, draw: (seat: Seat, size: PodSize, on: boolean, fitted: boolean) => Mark | undefined): Mark[] => [
    ...stowed.filter((pod) => rackOf(pod) === room).map((pod) => draw(pod, pod.size, true, true)),
    ...seats(3)
      .filter((seat) => rackOf(seat) === room && !stowed.some((pod) => under(pod, seat)))
      .map((seat) => draw(seat, 1, false, seats(t('hold')).some((has) => same(has, seat) && has.bay === seat.bay))),
  ].filter((mark): mark is Mark => !!mark);
  const fore = (seat: Seat, size: number) => bayAt(seat.bay + size);
  // From the port side: her port rows. From above: both, and what stands on top drawn smaller.
  const fromPort = (seat: Seat, size: PodSize, on: boolean, fitted: boolean) =>
    seat.side < 0 ? undefined : cell(sx(fore(seat, size)) + 4, seat.level ? 153 : 200, size * 42.63 - 8, seat.level ? 33 : 35, on, fitted);
  const fromAbove = (seat: Seat, size: PodSize, on: boolean, fitted: boolean) => {
    const y = seat.outer ? (seat.side > 0 ? 458 : 394) : seat.side > 0 ? 443.5 : 408.5,
      inset = seat.level ? 3 : 0;
    return cell(tx(fore(seat, size)) + 2 + inset, y + inset, size * 19.18 - 4 - 2 * inset, 12 - 2 * inset, on, fitted);
  };
  marks.racks = [
    ...boxes('racks', fromPort),
    text(700, 259, by.racks.label + ' · ' + by.racks.count, 'name'),
    ...boxes('racks', fromAbove),
  ];
  marks['racks-upper'] = [
    ...boxes('racks-upper', fromPort),
    text(700, 279, by['racks-upper'].label + ' · ' + by['racks-upper'].count, 'name'),
    ...boxes('racks-upper', fromAbove),
  ];
  marks['racks-outboard'] = [
    ...boxes('racks-outboard', fromAbove),
    line(231, 472, 231, 486, 'lead'),
    text(200, 500, by['racks-outboard'].label + ' · ' + by['racks-outboard'].count, 'name'),
  ];
  marks.arm = [
    // Her rail, and the arm folded over the after racks as it is for a flight.
    line(sx(164.5), 149, sx(71.5), 149, 'hull'),
    rect(sx(81.9), 142, sx(72.1) - sx(81.9), 6, 'room', 2),
    line(sx(77), 142, sx(93), 116, 'hull'),
    line(sx(93), 116, sx(108.8), 144, 'hull'),
    circle(sx(77), 140, 3.5, 'room'),
    circle(sx(93), 116, 3.5, 'room'),
    rect(sx(108.8) - 7, 143, 14, 4, 'room', 1),
    // Lamps along the rail, then a parts crane on the after deck and a second.
    ...[90, 110, 130, 150].map((s) => circle(sx(s), 152.5, 2, at('arm', 1, 'cell on'))),
    ...([[53, 41, 2, 13], [57.6, 47, 3, -9.5]] as const).flatMap(([foot, tip, tier, y]) => [
      line(sx(foot), 138, sx(foot), 92, at('arm', tier, 'hull')), line(sx(foot), 92, sx(tip), 98, at('arm', tier, 'hull')),
      line(tx(foot), ty(y), tx(tip), ty(y), at('arm', tier, 'hull')), circle(tx(foot), ty(y), 3, at('arm', tier)),
    ]),
    text(sx(93), 97, by.arm.label, 'name', 'middle'),
  ];
  marks.reactor = [
    shape([[838, 200], [940, 200], [940, 253], [861, 253], [838, 240]], 'room'),
    circle(860, 226, 7, 'cell on'),
    ...[1, 2, 3].map((tier) => circle(860, 226, 7 + tier * 4, at('reactor', tier, 'thin'))),
    text(909, 222, by.reactor.label, 'name', 'middle'),
    text(909, 240, s.power + '%', 'note', 'middle'),
    // A wider housing under the stern between the cradles, a radiator fin straight down from it, then its own radiators.
    shape([[sx(50), 278], [sx(31), 278], [sx(33.5), 333], [sx(47.5), 333]], at('reactor', 2, 'thin')),
    rect(sx(55), 264, sx(27) - sx(55), 14, at('reactor', 1), 3),
    rect(sx(55) - 5, 262, sx(27) - sx(55) + 10, 19, at('reactor', 3), 4),
    rect(tx(55), 425, tx(27) - tx(55), 14, at('reactor', 1), 3),
  ];
  const bells = [0, 14, 28, 44][Math.min(3, t('drive'))];
  marks.drive = [
    shape([[944, 200], [1062, 200], [1062, 249], [1045, 253], [944, 253]], 'room'),
    text(1003, 222, s.engine.id === 'twins' ? by.drive.label : s.engine.name, 'name', 'middle'),
    // Coolers along the radiator: a pipe for each tier.
    ...[1, 2, 3].map((tier) => line(946 - tier, 134 - tier * 12, 1030 + tier, 134 - tier * 12, at('cooling', tier, 'hull'))),
    text(1003, 240, s.drives.at(-1) + ' g', 'note', 'middle'),
    shape([[1068, 178], [1084, 178], [1146 + bells, 150 - bells / 4], [1146 + bells, 250 + bells / 4], [1084, 222], [1068, 222]], 'room'),
    ...(t('drive') < 3 ? [shape([[1146 + bells, 150 - bells / 4], [1190, 139], [1190, 261], [1146 + bells, 250 + bells / 4]], 'more')] : []),
    // The second radiator pair lies under the first: from above it shows past its edges.
    rect(tx(50) - 4, 347.6, tx(30) - tx(50) + 8, 26, at('drive', 2, 'thin')),
    rect(tx(50) - 4, 490.4, tx(30) - tx(50) + 8, 26, at('drive', 2, 'thin')),
    // From above: two bells, or one great bell in the middle.
    ...(s.engine.one ? [0] : [-15, 15]).flatMap((side) => {
      const y = ty(side);
      const reach = bells * 0.36;
      const wide = s.engine.one ? 2.4 : 1;
      return [shape([[504.8, y - 6 * wide], [540 + reach, y - (12 + reach / 5) * wide], [540 + reach, y + (12 + reach / 5) * wide], [504.8, y + 6 * wide]], 'room')];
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
      text(44, 34, game.name + ' · ' + magpie.class + ' class · ' + magpie.registry + ' · ' + magpie.metres + ' m', 'title'),
      line(1156 - metres20, 30, 1156, 30, 'hull'),
      line(1156 - metres20, 25, 1156 - metres20, 35, 'hull'),
      line(1156, 25, 1156, 35, 'hull'),
      text(1156 - metres20 / 2, 22, '20 m', 'note', 'middle'),
      text(44, 384, 'From above', 'title'),
      text(44, 318, 'Bow', 'title'),
      text(1156, 318, 'Stern', 'title', 'end'),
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
