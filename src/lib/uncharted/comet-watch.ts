import type { SkyPart } from '../flight/comets';
import { skyParts } from '../flight/comets';
import { enter, tell } from './company-books';
import { allComets, canStop, cometOf, heardAt, lostBy, shows, stopsOn, sunAu, YARD_AU, type Comet, type CometId, type EngineWay, type RouteWay } from './comet-path';
import { mooredNumber, nucleus } from './comet-rocks';
import { listPrice } from './goods';
import { leg } from './legs';
import { note } from './money';
import { owners, type OwnerId } from './owners';
import { beltKey, mooringPlaces, nearName, rockId, rockOf, sizeWords, type Mooring } from './rocks';
import { dateOf, USUAL_JD } from './towns';
import { cr, daysOf, did, no, dayOf, roll, DAY, type Chase, type CometLog, type Did, type Game, type MishapId } from './types';

// The Oort cloud. It begins two thousand times as far out as Earth, and a ship
// that left for it today would be there in a hundred and fifty years. So nobody
// goes. Now and then a piece of it falls towards the Sun by itself, and a
// company that hears it early enough can be there, stand on it and stop it.
//
// Listening posts hear a comet years before a telescope sees it. A gang goes
// out and lands on it. There the captain says how it is to be stopped and where
// it is to lie, and a part of it goes out of the back for that. On the way
// things happen, and each of them asks for a word. What arrives is a rock of
// her own, kilometres of it, with ice nobody near the Sun has ever had.

const empty: CometLog = { posts: [], stopped: 0 };
export const cometLog = (game: Pick<Game, 'comets'>): CometLog => game.comets ?? empty;
const jdAt = (game: Pick<Game, 'epoch' | 'at'>, at = game.at) => dateOf(game as Game, at) ?? USUAL_JD + at / DAY;
const atOf = (game: Pick<Game, 'epoch' | 'at'>, jd: number) => (jd - jdAt(game, 0)) * DAY;
const wake = (game: Game, change: Partial<CometLog>): Game => ({ ...game, comets: { ...cometLog(game), ...change } });
export const kernel = (game: Pick<Game, 'seed'>, comet: CometId) => nucleus({ key: beltKey(game), comet })!;

// ── What is up there ───────────────────────────────────────────────────

/** `heard`: by our posts only. `seen`: by everybody. `hidden`: nobody knows of it, or it is gone again. */
export type CometState = 'hidden' | 'heard' | 'seen';
const postsOn = (game: Pick<Game, 'comets'>, part: SkyPart, at: number) => cometLog(game).posts.filter((p) => p.part === part && p.from <= at).length;
/** The moment our posts pick a comet up: as soon as it is close enough for those that stand there by then. */
export function pickedUp(game: Pick<Game, 'comets' | 'epoch' | 'at'>, comet: Comet): number {
  const own = cometLog(game).posts.filter((p) => p.part === comet.part).map((p) => p.from).sort((a, b) => a - b);
  return Math.min(Infinity, ...own.slice(0, 2).map((from, i) => Math.max(from, atOf(game, heardAt(comet, i + 1)))));
}
export function cometState(game: Pick<Game, 'comets' | 'epoch' | 'at'>, comet: Comet, at = game.at): CometState {
  const jd = jdAt(game, at), [from, until] = shows(comet, jd);
  if (jd >= from && jd < until) return 'seen';
  return jd < from && pickedUp(game, comet) <= at ? 'heard' : 'hidden';
}
/** One that was stopped is no longer where its orbit says. */
export const mooredComet = (game: Pick<Game, 'deeds'>, comet: CometId) => game.deeds.find((d) => /^rock\/moor-/.test(d.site) && rockOf(d.site)?.name === cometOf(comet)?.name);
/** Stopped, or being stopped. */
const taken = (game: Game, comet: CometId) => !!mooredComet(game, comet) || (cometLog(game).chase?.step === 'haul' && cometLog(game).chase!.comet === comet);

/** Who else is after a fresh one, and when they put their name on it: some months after everybody can see it. */
export function rivalOf(game: Pick<Game, 'seed' | 'epoch' | 'at'>, comet: Comet): { owner: OwnerId; at: number } | undefined {
  if (!canStop(comet) || comet.real) return;
  const r = (what: string) => roll(beltKey(game), comet.id, what);
  const owner = (['halden', 'occator', 'freehold'] as const)[Math.floor(r('who') * 3)];
  return { owner, at: atOf(game, shows(comet, comet.nearest)[0] + 110 + 240 * r('when')) };
}
export const freeDeed = (game: Pick<Game, 'deeds'>, comet: CometId) => game.deeds.find((d) => d.site.startsWith('rock/' + comet + '/'));
/** Somebody else's name is on it. */
export function ownedBy(game: Game, comet: Comet, at = game.at): OwnerId | undefined {
  const rival = rivalOf(game, comet);
  if (!rival || rival.at > at) return;
  const deed = freeDeed(game, comet.id), chase = cometLog(game).chase;
  if ((deed && (deed.at ?? 0) <= rival.at) || (chase?.comet === comet.id && chase.step !== 'out' && !chase.owner) || mooredComet(game, comet.id)) return;
  return rival.owner;
}

export interface CometRow {
  comet: Comet;
  state: CometState;
  /** From the Sun today, in AU. */
  au: number;
  /** Days until it is nearest to the Sun. Under nought: since. */
  near: number;
  /** What it may measure, as far as anybody can tell from here. */
  size: string;
  owner?: OwnerId;
  /** Ours on paper, out there or stopped. */
  ours: boolean;
}
/** How large it may be: the further off, the wider the guess. */
function guess(game: Game, comet: Comet, au: number) {
  const { metres } = kernel(game, comet.id);
  if (comet.real) return sizeWords(metres);
  const doubt = Math.min(0.6, au * 0.05), lean = roll(beltKey(game), comet.id, 'guess') - 0.5;
  const middle = metres * (1 + doubt * lean);
  return sizeWords(Math.round((middle * (1 - doubt / 2)) / 100) * 100).replace(' km', '') + ' to ' + sizeWords(Math.round((middle * (1 + doubt / 2)) / 100) * 100);
}
/** The comets she knows of today, the one that is nearest first. */
export function cometRows(game: Game): CometRow[] {
  const jd = jdAt(game);
  return allComets.flatMap((comet): CometRow[] => {
    const state = cometState(game, comet);
    if (state === 'hidden' || taken(game, comet.id)) return [];
    const au = sunAu(comet, jd), [from, until] = shows(comet, state === 'heard' ? comet.nearest : jd);
    return [{ comet, state, au, near: (from + until) / 2 - jd, size: guess(game, comet, au), owner: ownedBy(game, comet), ours: !!freeDeed(game, comet.id) }];
  }).sort((a, b) => a.au - b.au);
}
/** Whether the chart shows a comet, or a course may be laid to it. */
export const cometKnown = (game: Game, id: string) => { const comet = cometOf(id); return !!comet && cometState(game, comet) !== 'hidden' && !taken(game, comet.id); };
/** Why nobody can lie beside it, for a course that ends on a date. */
export function cometHold(game: Game, id: string, arrives: number): string | undefined {
  const comet = cometOf(id);
  if (!comet) return;
  if (!cometKnown(game, id)) return comet.name + ' is not on the chart.';
  if (arrives >= shows(comet, jdAt(game))[1]) return 'By then ' + comet.name + ' is on its way out, and nobody sees it any more.';
}

// ── Listening posts ────────────────────────────────────────────────────

export const parts: Record<SkyPart, { name: string; word: string }> = {
  hunter: { name: 'Towards Orion', word: 'In the plane of the planets. What comes from there is easiest to stop.' },
  archer: { name: 'Towards Sagittarius', word: 'In the plane as well, with the whole Galaxy humming behind it.' },
  dragon: { name: 'Up, towards Draco', word: 'They come down on us from above, and fast.' },
  swordfish: { name: 'Down, towards Dorado', word: 'They come up from below. Nobody looks there, so nobody else hears them.' },
};
export const POSTS_MOST = 2;
/** Days until a post is out where it is quiet. */
export const POST_DAYS = 150;
const POST_PRICE = 38_000, POST_MORE = 16_000;
export const postPrice = (game: Pick<Game, 'comets'>) => POST_PRICE + POST_MORE * cometLog(game).posts.length;
const broke = (game: Game, cost: number) => (game.company!.account < cost ? 'The account of ' + game.company!.name + ' is ' + cr(cost - game.company!.account) + ' short.' : undefined);
const noCompany = 'This is work for a company. The registrar at Occator Exchange enters them.';
export function postHold(game: Game, part: SkyPart): string | undefined {
  if (!game.company) return noCompany;
  if (cometLog(game).posts.filter((p) => p.part === part).length >= POSTS_MOST) return 'Two posts hear all there is to hear in one part of the sky.';
  return broke(game, postPrice(game));
}
export function sendPost(game: Game, part: SkyPart): Did {
  const hold = postHold(game, part);
  if (hold) return no(hold);
  const from = game.at + POST_DAYS * DAY, second = cometLog(game).posts.some((p) => p.part === part);
  const next = wake(enter(game, 'yard', -postPrice(game)), { posts: [...cometLog(game).posts, { part, from }] });
  const words = 'A listening post goes out, ' + lower(parts[part].name) + '. It is there in ' + daysOf(POST_DAYS) + (second ? ', and with two of them we hear a comet seven years before it is here.' : ', and hears a comet about three years before it is here.');
  return did(tell(next, words), words);
}
const lower = (text: string) => text[0].toLowerCase() + text.slice(1);

// ── The gang ───────────────────────────────────────────────────────────

/** What a gang costs to fit out, and by the day. They hire their own tug. */
export const GANG_PRICE = 85_000, GANG_DAY = 260;
/** A torch for the ice: the reactor, the nozzle and the heavy ice that burns in it. */
export const TORCH_PRICE = 140_000;
/** What a company asks for a comet that has its name on it. */
export const BUY_OUT = 95_000;
/** How long a gang on the ice waits for an answer, and for a word when something happens on the way. */
export const MET_DAYS = 45, ASK_DAYS = 25;
/** The engine of their tug: a Mule's. */
const DRIVE = 0.05;

/** When a gang that leaves Ceres today would stand on it. */
export function gangDays(game: Game, comet: Comet) { return Math.ceil(leg('ceres', comet.id, jdAt(game), DRIVE).days); }
/** The last day a gang can begin to stop it: after that it is past the belt again. */
const tooLate = (comet: Comet, jd: number) => !stopsOn(comet, 'straight', 'ceres', jd) && !stopsOn(comet, 'sun', 'ceres', jd);
export function gangHold(game: Game, id: CometId): string | undefined {
  const comet = cometOf(id), chase = cometLog(game).chase;
  if (!comet || cometState(game, comet) === 'hidden') return 'Nobody knows where that one is.';
  if (!game.company) return noCompany;
  if (taken(game, id)) return comet.name + ' is stopped.';
  if (chase) return 'Our gang is out after ' + cometOf(chase.comet)!.name + ' already. There is no second one like it.';
  if (comet.id === 'bernardinelli') return 'It is as large as a county and never comes nearer than Saturn. There is no kettle for that.';
  if (!canStop(comet)) return 'It has been round so often that there is little left in it. Go and look by all means, but nobody will stop it for you.';
  const owner = ownedBy(game, comet);
  if (owner) return owners[owner].name + ' has its name on ' + comet.name + '.';
  if (tooLate(comet, jdAt(game) + gangDays(game, comet))) return 'They would be there in ' + daysOf(gangDays(game, comet)) + ', and by then it is past the belt and on its way out.';
  return broke(game, GANG_PRICE);
}
export function sendGang(game: Game, id: CometId): Did {
  const hold = gangHold(game, id);
  if (hold) return no(hold);
  const comet = cometOf(id)!, days = gangDays(game, comet);
  const chase: Chase = { comet: id, step: 'out', since: game.at, due: game.at + days * DAY, spent: GANG_PRICE };
  const words = 'Eleven people, a tug and a great many kettles leave Ceres for ' + comet.name + '. They are there in ' + daysOf(days) + '.';
  return did(tell(wake(enter(game, 'hire', -GANG_PRICE), { chase }), words, game.at, id), words);
}
export function callGang(game: Game): Did {
  const chase = cometLog(game).chase;
  if (!chase || chase.step === 'haul') return no('Nobody turns back from that.');
  const words = 'The gang turns back from ' + cometOf(chase.comet)!.name + '. They are paid, and they will not say what they think.';
  return did(tell(wake(game, { chase: undefined }), words, game.at, chase.comet), words);
}

// ── On the ice ─────────────────────────────────────────────────────────

export const engineNames: Record<EngineWay, { name: string; does: string }> = {
  steam: { name: 'Kettles', does: 'A reactor boils the ice and the steam pushes. It costs nothing more, and uses up most of a comet.' },
  torch: { name: 'A torch', does: 'Heavy ice burns in a nozzle in the ground. It throws three times as fast, so more of the comet is left.' },
};
export const routeNames: Record<RouteWay, { name: string; does: string }> = {
  straight: { name: 'At the belt', does: 'Push where it crosses the belt, and be done.' },
  sun: { name: 'By way of the Sun', does: 'Brake where it is fastest, right by the Sun, and let it climb back out to the belt. It takes longer and saves ice.' },
};
export interface StopPlan { engine: EngineWay; route: RouteWay; place: Mooring }
export interface StopSheet {
  /** When it lies still, and how many days of that are for the place to come round. */
  at: number;
  days: number;
  drift: number;
  lost: number;
  cost: number;
  /** What is left of it: how large, and how many pods by the best guess. */
  metres: number;
  pods: [low: number, high: number];
}
/** What a plan comes to, for the gang that stands on the ice, or nothing when it is too late for it. */
export function stopSheet(game: Game, plan: StopPlan, chase = cometLog(game).chase): StopSheet | undefined {
  const comet = chase && cometOf(chase.comet);
  if (!comet) return;
  const stop = stopsOn(comet, plan.route, plan.place, jdAt(game));
  if (!stop) return;
  const lost = lostBy(comet, plan.route, plan.engine), rock = moorRock(game, comet.id, plan.place, lost)!;
  const at = atOf(game, stop.at), days = Math.ceil((at - game.at) / DAY);
  return { at, days, drift: stop.drift, lost, cost: (plan.engine === 'torch' ? TORCH_PRICE : 0) + days * GANG_DAY, metres: rock.metres, pods: rock.site!.reserve };
}
export const moorId = (game: Pick<Game, 'seed'>, comet: CometId, place: Mooring, lost: number) => rockId(beltKey(game), `moor-${place}`, mooredNumber(comet, lost));
const moorRock = (game: Game, comet: CometId, place: Mooring, lost: number) => rockOf(moorId(game, comet, place, lost));
/** The ways that are open now, the one that saves ice only where it does. */
export function routesFor(game: Game, chase = cometLog(game).chase): RouteWay[] {
  const comet = chase && cometOf(chase.comet);
  if (!comet) return [];
  return (['straight', 'sun'] as const).filter((route) => stopsOn(comet, route, 'ceres', jdAt(game)) && (route === 'straight' || lostBy(comet, 'sun', 'steam') < lostBy(comet, 'straight', 'steam') || !stopsOn(comet, 'straight', 'ceres', jdAt(game))));
}
export const placesFor = mooringPlaces;
export const placeWords: Record<Mooring, string> = {
  ceres: 'In sight of the exchange. Everybody will see it, and everybody will want some.',
  'ahead-60': 'The Freehold runs the camp. They ask nothing and charge for it.', 'astern-60': 'Halden runs the camp, and counts what goes past.',
  'ahead-120': 'The Water Company keeps the lamp there. They know ice.', 'astern-120': 'The last camp before the far side. Quiet.',
};

export function stopHold(game: Game, plan: StopPlan): string | undefined {
  const chase = cometLog(game).chase;
  if (chase?.step !== 'met') return 'Nobody of ours stands on a comet.';
  if (chase.owner) return owners[chase.owner].name + ' has its name on it.';
  const sheet = stopSheet(game, plan);
  if (!sheet) return 'It is too late for that way.';
  return plan.engine === 'torch' ? broke(game, TORCH_PRICE) : undefined;
}
/** Say how it is to be stopped, and where it is to lie. */
export function stopComet(game: Game, plan: StopPlan): Did {
  const hold = stopHold(game, plan);
  if (hold) return no(hold);
  const chase = cometLog(game).chase!, comet = cometOf(chase.comet)!, sheet = stopSheet(game, plan)!;
  const r = (what: string) => roll(beltKey(game), comet.id, 'haul', what);
  const pool: MishapId[] = ['crack', 'spin', 'offer', 'pay', 'jet'];
  const first = pool[Math.floor(r('first') * pool.length)], rest = pool.filter((id) => id !== first), second = rest[Math.floor(r('second') * rest.length)];
  const span = sheet.at - game.at;
  const ahead = [{ id: first, at: game.at + span * (0.25 + 0.15 * r('when')) }, ...(r('twice') < 0.6 ? [{ id: second, at: game.at + span * (0.62 + 0.15 * r('again')) }] : [])];
  const torch = plan.engine === 'torch' ? TORCH_PRICE : 0;
  const next = wake(enter(game, 'yard', -torch), { chase: { ...chase, step: 'haul', since: game.at, due: sheet.at, engine: plan.engine, route: plan.route, place: plan.place, lost: sheet.lost, ahead, spent: chase.spent + torch } });
  const words = comet.name + ' is ours on paper. ' + (plan.engine === 'torch' ? 'The torch is lit' : 'The kettles are on') + ', and it will lie ' + by(plan.place) + ' in ' + daysOf(sheet.days) + '.';
  // A paper for it out there is worth nothing once it is somewhere else.
  return did(tell({ ...next, deeds: next.deeds.filter((d) => d !== freeDeed(next, comet.id)) }, words, game.at, comet.id), words);
}
const by = (place: string) => (place === 'ceres' ? 'near Ceres' : 'at ' + nearName(place as Mooring));

/** Blocks they can cut and carry home in the tug, when the whole of it cannot be had. */
const BLOCKS = { A: 32, B: 24, C: 17, D: 12 } as const;
/** The dealers at Occator pay so much of the list for ice that is thrown at them all at once. */
const DUMPED = 0.66;
export const blocksOf = (game: Game, comet: CometId) => { const { ore, grade } = kernel(game, comet); return { pods: BLOCKS[grade], cr: Math.round((BLOCKS[grade] * (listPrice('occator', ore) ?? 0) * DUMPED) / 100) * 100 }; };
/** Take what fits in the tug and let the rest of it go. */
export function cutComet(game: Game): Did {
  const chase = cometLog(game).chase;
  if (chase?.step !== 'met') return no('Nobody of ours stands on a comet.');
  if (chase.owner) return no(owners[chase.owner].name + ' has its name on it.');
  const { pods, cr: gain } = blocksOf(game, chase.comet), name = cometOf(chase.comet)!.name;
  const words = 'The gang cut ' + pods + ' pods of first ice off ' + name + ' and let it go. Occator paid ' + cr(gain) + '.';
  return did(tell(wake(enter(game, 'sold', gain), { chase: undefined }), words), words);
}
/** Pay whoever was there first. */
export function buyOut(game: Game): Did {
  const chase = cometLog(game).chase;
  if (chase?.step !== 'met' || !chase.owner) return no('There is nobody to pay.');
  const hold = broke(game, BUY_OUT);
  if (hold) return no(hold);
  const words = owners[chase.owner].name + ' takes ' + cr(BUY_OUT) + ' and its flag, and wishes us luck.';
  return did(tell(wake(enter(game, 'bought', -BUY_OUT), { chase: { ...chase, owner: undefined, due: Math.max(chase.due, game.at + 20 * DAY), spent: chase.spent + BUY_OUT } }), words), words);
}

// ── On the way in ──────────────────────────────────────────────────────

export interface Mishap { title: string; word: string; /** The first is what the gang does by itself if nobody answers. */ ways: [Way, Way] }
export interface Way { label: string; does: string }
const PAY_MORE = 22_000, MOVE_CAMP = 14_000;
/** What somebody offers for a comet on its way in: part of what the ice is worth at Occator. */
export function offerFor(game: Game, chase = cometLog(game).chase) {
  const site = chase?.place && chase.lost !== undefined ? moorRock(game, chase.comet, chase.place as Mooring, chase.lost)?.site : undefined;
  return site ? Math.max(chase!.spent, Math.round((((site.reserve[0] + site.reserve[1]) / 2) * (listPrice('occator', site.ore) ?? 0) * 0.42) / 1_000) * 1_000) : 0;
}
export function mishap(game: Game, id: MishapId): Mishap {
  switch (id) {
    case 'crack': return {
      title: 'A crack across the middle', word: 'It opened in the night with a noise you could hear through the boots. Push on at full steam, and it may come apart.',
      ways: [{ label: 'Ease off', does: 'It takes 60 days more' }, { label: 'Push on', does: 'One chance in three that a third of it comes off' }],
    };
    case 'spin': return {
      title: 'It has begun to spin', word: 'A jet on the far side turns it faster every day. The kettles point everywhere but backwards.',
      ways: [{ label: 'Wait it out', does: 'It takes 50 days more' }, { label: 'Steam against it', does: 'Another twentieth of the ice' }],
    };
    case 'offer': return {
      title: 'Somebody wants to buy it', word: 'A very polite message from Halden. They would take it from here, gang, kettles and all.',
      ways: [{ label: 'Keep it', does: 'They will ask again. They always do' }, { label: 'Sell it', does: cr(offerFor(game)) + ' today, and no comet' }],
    };
    case 'pay': return {
      title: 'The gang wants more', word: 'Eleven people have looked at the same eleven people for months. They have written a letter, and all of them have signed it.',
      ways: [{ label: 'Say no', does: 'They work to the rules, and that takes 70 days more' }, { label: 'Pay them', does: cr(PAY_MORE) + ' from the account' }],
    };
    case 'jet': return {
      title: 'A jet under the kitchen', word: 'The ground began to smoke at breakfast. By lunch the table was gone, and it was a heavy table.',
      ways: [{ label: 'Move the camp', does: cr(MOVE_CAMP) + ' for a new kitchen' }, { label: 'Bolt it down', does: 'One chance in four that a sixth of the ice blows off' }],
    };
  }
}
export function answerGang(game: Game, pick: 0 | 1): Did {
  const chase = cometLog(game).chase;
  if (!chase?.ask) return no('The gang is not waiting for anything.');
  const next = settleAsk(game, chase, pick);
  return did(next.game, next.say);
}
function settleAsk(game: Game, chase: Chase, pick: 0 | 1, t = game.at): { game: Game; say: string } {
  const { id } = chase.ask!, comet = cometOf(chase.comet)!, dice = roll(beltKey(game), comet.id, 'dice', id);
  const on = (change: Partial<Chase>, sum = 0): Game => wake(sum ? enter(game, 'hire', -sum, t) : game, { chase: { ...chase, ask: undefined, ...change, spent: chase.spent + sum } });
  const later = (days: number) => ({ due: chase.due + days * DAY, ahead: chase.ahead?.map((a) => (a.at > t ? { ...a, at: a.at + days * DAY } : a)) });
  const without = (part: number) => ({ lost: 1 - (1 - chase.lost!) * (1 - part) });
  let next: Game, say: string;
  if (id === 'crack') [next, say] = !pick ? [on(later(60)), 'They ease off. The crack stays where it is.'] : dice < 1 / 3 ? [on(without(1 / 3)), 'It went with a bang. A third of ' + comet.name + ' is on its way to somewhere else.'] : [on({}), 'It held. Nobody slept, but it held.'];
  else if (id === 'spin') [next, say] = !pick ? [on(later(50)), 'They wait until it points the right way, and push then.'] : [on(without(0.05)), 'It stands still again, and is a little smaller.'];
  else if (id === 'offer') {
    const sum = offerFor(game, chase);
    [next, say] = !pick ? [on({}), 'Halden is sorry to hear it.'] : [wake(enter(game, 'sold', sum, t), { chase: undefined }), comet.name + ' is Halden’s, and ' + cr(sum) + ' is in the account.'];
  } else if (id === 'pay') [next, say] = !pick ? [on(later(70)), 'They work to the rules. There are a great many rules.'] : [on({}, PAY_MORE), 'They are paid, and somebody was heard to sing.'];
  else [next, say] = !pick ? [on({}, MOVE_CAMP), 'The kitchen stands on firm ice again.'] : dice < 1 / 4 ? [on(without(1 / 6)), 'The bolts held. The ground they were in did not.'] : [on({}), 'The bolts held. Dinner is late.'];
  return { game: tell(next, say, t, comet.id), say };
}

// ── Time ───────────────────────────────────────────────────────────────

/** Whether she would hear of comets at all: somebody who has never looked up from the lanes is left in peace. */
const listens = (game: Game) => !!game.company || !!game.belt || !!game.prospects;
interface Moment { at: number; run: (game: Game, t: number) => Game }
const say = (game: Game, text: string, t: number, about?: string): Game => tell(note(game, text), text, t, about);
/** The next thing that happens with comets after a moment. */
function nextMoment(game: Game, after: number, until: number): Moment | undefined {
  const list: Moment[] = [], log = cometLog(game), chase = log.chase;
  const push = (at: number, run: Moment['run']) => { if (at > after && at <= until) list.push({ at, run }); };
  if (chase) {
    const late = Math.max(after + 1e-3, chase.due);
    if (chase.ask) push(Math.max(after + 1e-3, chase.ask.until), (g, t) => settleAsk(g, cometLog(g).chase!, 0, t).game);
    else {
      const ahead = chase.ahead?.[0];
      if (ahead) push(Math.max(after + 1e-3, ahead.at), (g, t) => {
        const c = cometLog(g).chase!;
        return say(wake(g, { chase: { ...c, ahead: c.ahead!.slice(1), ask: { id: ahead.id, until: t + ASK_DAYS * DAY } } }), 'From ' + cometOf(c.comet)!.name + ': ' + lower(mishap(g, ahead.id).title) + '. The gang waits for a word.', t, c.comet);
      });
      push(late, chase.step === 'out' ? metIt : chase.step === 'met' ? goneHome : arrived);
    }
  }
  for (const post of log.posts) push(post.from, (g, t) => tell(g, 'The listening post ' + lower(parts[post.part].name) + ' is in its place. It is very quiet out there.', t));
  const quiet = !listens(game);
  for (const comet of allComets) {
    if (!comet.fresh || comet.real || taken(game, comet.id)) continue;
    const seen = atOf(game, shows(comet, comet.nearest)[0]), heard = pickedUp(game, comet), rival = rivalOf(game, comet)!;
    if (heard < seen) push(heard, (g, t) => say(g, 'Our post ' + lower(parts[comet.part].name) + ' hears a comet, and nobody else does. It falls past the Sun in ' + daysOf(Math.round(comet.nearest - jdAt(g, t))) + '. It should be called ' + heardBy(g) + '. The Comet Watch calls it ' + comet.family + '.', t, comet.id));
    if (!quiet) {
      push(seen, (g, t) => say(g, comet.name + ' is on the chart. It comes from the Oort cloud, and is nearest to the Sun in ' + daysOf(Math.round(comet.nearest - jdAt(g, t))) + '.', t, comet.id));
      push(rival.at, (g, t) => (ownedBy(g, comet, t) ? say(g, owners[rival.owner].name + ' puts its name on ' + comet.name + '.', t, comet.id) : g));
    }
    const deed = freeDeed(game, comet.id);
    if (deed) push(atOf(game, shows(comet, comet.nearest)[1]), (g, t) => say({ ...g, deeds: g.deeds.filter((d) => d !== freeDeed(g, comet.id)) }, comet.name + ' is gone for the next few million years, and our deed of it with it.', t));
  }
  return list.sort((a, b) => a.at - b.at)[0];
}
const heardBy = (game: Game) => game.company?.name ?? game.name;
function metIt(game: Game, t: number): Game {
  const chase = cometLog(game).chase!, comet = cometOf(chase.comet)!, owner = ownedBy(game, comet, t);
  return say(wake(game, { chase: { ...chase, step: 'met', since: t, due: t + MET_DAYS * DAY, ...(owner && { owner }) } }),
    'The gang stands on ' + comet.name + '. ' + (owner ? 'So does a flag: ' + owners[owner].name + ' was here first.' : 'It is ' + sizeWords(kernel(game, comet.id).metres) + ' across, and it smokes.') + ' They wait for a word.', t, comet.id);
}
function goneHome(game: Game, t: number): Game {
  const chase = cometLog(game).chase!;
  if (chase.owner) return say(wake(game, { chase: undefined }), 'The gang waited, and then it went home.', t);
  const cut = cutComet(game);
  return 'game' in cut ? note(cut.game, 'Nobody answered the gang on ' + cometOf(chase.comet)!.name + '. They cut what they could carry and came home.') : game;
}
function arrived(game: Game, t: number): Game {
  const chase = cometLog(game).chase!, comet = cometOf(chase.comet)!, place = chase.place as Mooring;
  const site = moorId(game, comet.id, place, chase.lost!), rock = rockOf(site)!;
  const next = wake({ ...game, deeds: [...game.deeds, { site, day: dayOf(t), at: t, price: 0, taken: 0, state: 'held' }] }, { chase: undefined, stopped: cometLog(game).stopped + 1 });
  return say(next, comet.name + ' lies still ' + by(place) + '. ' + sizeWords(rock.metres) + ' of ice from the far end of everything, and it is ours. A rig can go down.', t, site);
}
/** Run the comets from one moment of the clock to another. One long skip and a thousand short ones end the same. */
export function settleComets(game: Game, from: number): Game {
  let next = game, t = from;
  for (let n = 0; n < 200; n++) {
    const moment = nextMoment(next, t, game.at);
    next = wages(next, t, moment?.at ?? game.at);
    if (!moment) return next;
    next = moment.run({ ...next, at: moment.at }, moment.at);
    next = { ...next, at: game.at };
    t = moment.at;
  }
  return next;
}
/** The gang is paid by the week, out of the account, each week in the books of its own. */
function wages(game: Game, from: number, to: number): Game {
  const chase = cometLog(game).chase;
  if (!chase || !game.company) return game;
  const week = 7 * DAY, sum = 7 * GANG_DAY;
  let next = game, weeks = 0;
  for (let n = Math.floor((Math.max(from, chase.since) - chase.since) / week) + 1; chase.since + n * week <= to; n++, weeks++) next = enter(next, 'wages', -sum, chase.since + n * week);
  return weeks ? wake(next, { chase: { ...chase, spent: chase.spent + weeks * sum } }) : game;
}
/** Whether anything of this happens before a moment. */
export const cometDue = (game: Game, t: number) => !!nextMoment(game, game.at, t);
/** What the clock can be run to: the gang there, or a comet still. */
export function cometStop(game: Game): { until: number; label: string } | undefined {
  const chase = cometLog(game).chase;
  if (!chase || chase.step === 'met' || chase.ask) return;
  const name = cometOf(chase.comet)!.name, ahead = chase.ahead?.[0];
  return ahead && ahead.at > game.at ? { until: ahead.at, label: 'News from ' + name } : { until: chase.due, label: chase.step === 'out' ? 'The gang stands on ' + name : name + ' lies still' };
}
/** What waits for the captain's word, in a line. */
export function gangAsks(game: Game): string | undefined {
  const chase = cometLog(game).chase;
  if (!chase) return;
  const name = cometOf(chase.comet)!.name;
  if (chase.step === 'met') return 'The gang stands on ' + name + ' and waits for a word.';
  return chase.ask && mishap(game, chase.ask.id).title + ' on ' + name + '. The gang waits for a word.';
}
export { skyParts, YARD_AU, type SkyPart };
