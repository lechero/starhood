import { tollFor } from '../world/encounters';
import { leftIn, rockUnder, siteOf, type Grade, type Site } from './claims';
import { freePods, goodsNames, listPrice, stow } from './goods';
import { loadHours } from './jobs';
import { note, pay } from './money';
import { abroad } from './raider-crews';
import { cutting, hasRoom, QUARTERS_RATE, rooms, SPOIL, VAULT } from './rooms';
import { towns } from './towns';
import { cr, daysOf, did, no, roll, dayOf, DAY, HOUR, type Deed, type Did, type Game, type Jump, type Outpost, type OutpostWork } from './types';

// An outpost on a claim, and the jumpers who come for what it digs.
//
// This is Uncharted's own rule, counted in pods like everything else aboard
// her. A drill and a bunker are left on ground she holds a deed of. They dig
// while she is away and stop when the bunker is full. What can be lost is a
// share of the bunker: never the deed, the works or the ground.
//
// On a rock her own crew filed the office sends nobody: the rig is raised from
// parts and rooms are cut under it (`bases.ts`). It is an outpost from then on,
// and what the rooms change is reckoned here.

// ── The outpost ────────────────────────────────────────────────────────

/** What the builders ask, by the grade of the ground. */
export const OUTPOST_PRICE: Record<Grade, number> = { D: 900, C: 1_500, B: 2_400, A: 3_600 };
/** Hours from the order to the first pod. She is not kept at the berth for it. */
export const OUTPOST_HOURS = 12;
/** Pods a day from one drill, and what the bunker holds. A second drill doubles the first, a bigger bunker holds more. */
export const OUTPOST_RATE = 6;
export const BUNKER = 24;
export const BIG_BUNKER = 60;

export const works: Record<OutpostWork, { name: string; price: number; does: string }> = {
  drill: { name: 'A second drill', price: 900, does: 'Digs ' + OUTPOST_RATE * 2 + ' pods a day in place of ' + OUTPOST_RATE + '.' },
  bunker: { name: 'A bigger bunker', price: 800, does: 'Holds ' + BIG_BUNKER + ' pods in place of ' + BUNKER + '.' },
  beacon: { name: 'A beacon', price: 1_200, does: 'The patrols hear it: a raided site counts as watched, and a watched one as quiet.' },
};

export const outpostPrice = (s: Site) => OUTPOST_PRICE[s.grade];
export const rateOf = (o: Pick<Outpost, 'works'>) => OUTPOST_RATE * (o.works.includes('drill') ? 2 : 1);
export const bunkerOf = (o: Pick<Outpost, 'works'>) => (o.works.includes('bunker') ? BIG_BUNKER : BUNKER);
export const worldName = (s: Site) => s.near[0].toUpperCase() + s.near.slice(1);
const deedOf = (game: Game, id: string) => game.deeds.find((d) => d.site === id);
/** What the ground holds in store and digs in a day, with the rooms cut under it counted. */
export const storeOf = (deed: Deed) => (deed.outpost ? bunkerOf(deed.outpost) + (hasRoom(deed, 'vault') ? VAULT : 0) : 0);
export const paceOf = (deed: Deed) => (deed.outpost ? rateOf(deed.outpost) + (hasRoom(deed, 'quarters') ? QUARTERS_RATE : 0) : 0);
/** Pods somebody who jumps the claim can reach: what does not fit in the vault. */
export const inReach = (deed: Deed) => Math.max(0, (deed.outpost?.pods ?? 0) - (hasRoom(deed, 'vault') ? VAULT : 0));
/** The game with this deed in place of the one it holds. The same game when nothing changed, so a screen is not drawn again for it. */
const put = (game: Game, deed: Deed): Game => (game.deeds.includes(deed) ? game : { ...game, deeds: game.deeds.map((d) => (d.site === deed.site ? deed : d)) });
/** A full bunker stops the drill. When room opens, it starts again from that moment. */
const reopened = (deed: Deed, t: number): Outpost => {
  const o = deed.outpost!;
  return o.pods >= storeOf(deed) ? { ...o, at: Math.max(o.at, t) } : o;
};
/** The claims office she stands in, or none. */
const office = (game: Game) => (game.call && towns[game.call.town].cabinet ? game.call.town : undefined);

/** Why no builders can be sent for a deed from here, or nothing. */
function officeHold(game: Game, deed: Deed, what: string) {
  const here = office(game);
  if (!here) return what + ' at a claims office.';
  // A registrar sends nobody to ground he has no record of.
  if (deed.loose && !towns[here].cabinet?.unchecked) return 'The registrar has no record of that deed. The table at Pallas Freehold sends builders for it.';
}
/** Why an outpost cannot be ordered for a site now, or nothing. */
export function outpostHold(game: Game, id: string) {
  const s = siteOf(id);
  const deed = deedOf(game, id);
  if (!s || !deed) return 'You hold no deed of ' + (s?.name ?? 'that site') + '.';
  if (!deed.outpost && rockUnder(deed)) return 'No builder goes to a rock that is not in the cabinet. Raise a rig on it from parts.';
  const hold = officeHold(game, deed, 'An outpost is ordered');
  if (hold) return hold;
  if (deed.outpost) return deed.outpost.ready > game.at ? 'The builders are out at ' + s.name + ' already.' : 'An outpost stands on ' + s.name + ' already.';
  if (deed.state === 'empty' || leftIn(game, deed) <= 0) return s.name + ' is empty. Nobody builds on worked-out ground.';
}
/** Order an outpost for a site she holds. It digs from the hour it stands. */
export function buildOutpost(game: Game, id: string): Did {
  const hold = outpostHold(game, id);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const paid = pay(game, 'Claim', 'Outpost on ' + s.name, outpostPrice(s));
  if ('no' in paid) return paid;
  const ready = game.at + OUTPOST_HOURS * HOUR;
  const outpost: Outpost = { ready, pods: 0, at: ready, works: [], seen: windowOf(ready) };
  return did(
    put(paid.game, { ...deedOf(paid.game, id)!, outpost }),
    'Builders go out to ' + s.name + ' for ' + cr(outpostPrice(s)) + '. The outpost stands in ' + OUTPOST_HOURS + ' hours and digs ' + OUTPOST_RATE + ' pods a day into a bunker of ' + BUNKER + '.',
  );
}
/** Why a work cannot be added now, or nothing. */
export function workHold(game: Game, id: string, work: OutpostWork) {
  const s = siteOf(id);
  const deed = deedOf(game, id);
  if (!s || !deed) return 'You hold no deed of ' + (s?.name ?? 'that site') + '.';
  if (!deed.outpost) return 'No outpost stands on ' + s.name + '.';
  const hold = officeHold(game, deed, 'Works are ordered');
  if (hold) return hold;
  if (deed.outpost.works.includes(work)) return s.name + ' has one already.';
}
/** Add a second drill, a bigger bunker or a beacon. What is in the bunker stays there. */
export function addWork(game: Game, id: string, work: OutpostWork): Did {
  const hold = workHold(game, id, work);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  // What it dug at the old rate is reckoned first.
  const settled = settleOutposts(game);
  const paid = pay(settled, 'Claim', works[work].name + ' for ' + s.name, works[work].price);
  if ('no' in paid) return paid;
  const deed = deedOf(paid.game, id)!;
  return did(
    put(paid.game, { ...deed, outpost: { ...(work === 'bunker' ? reopened(deed, game.at) : deed.outpost!), works: [...deed.outpost!.works, work] } }),
    works[work].name + ' for ' + s.name + ': ' + cr(works[work].price) + '. ' + works[work].does,
  );
}

/** The bunker as it is at a moment: the deed after the outpost has dug to it, with every room opened on the second it was ready. */
function digTo(game: Game, deed: Deed, t: number): Deed {
  let next = deed;
  for (let room = cutting(next); room && room.ready <= t; room = cutting(next)) next = openRoom(game, drillTo(game, next, room.ready), room.ready);
  return drillTo(game, next, t);
}
/** A room is ready: what was cut out goes to the bunker, and a new vault takes what the bunker could not. */
function openRoom(game: Game, deed: Deed, t: number): Deed {
  const outpost = reopened(deed, t);
  const next: Deed = { ...deed, outpost, base: { ...deed.base!, cut: deed.base!.cut + 1 } };
  const spoil = Math.max(0, Math.min(SPOIL, storeOf(next) - outpost.pods, leftIn(game, next)));
  if (!spoil) return next;
  return { ...next, taken: next.taken + spoil, state: leftIn(game, next) <= spoil ? 'empty' : next.state, outpost: { ...outpost, pods: outpost.pods + spoil } };
}
function drillTo(game: Game, deed: Deed, t: number): Deed {
  const o = deed.outpost;
  if (!o || t <= o.at) return deed;
  const cap = Math.min(storeOf(deed) - o.pods, leftIn(game, deed));
  // A full bunker or empty ground: the drill is stopped (see `reopened`).
  if (cap < 1) return deed;
  const rate = paceOf(deed);
  const could = Math.floor(((t - o.at) / DAY) * rate + 1e-9);
  const dug = Math.min(could, cap);
  if (dug < 1) return deed;
  // The part of a pod it is working on stays on the clock.
  const at = dug === could ? o.at + (dug / rate) * DAY : t;
  const left = leftIn(game, deed) - dug;
  return { ...deed, taken: deed.taken + dug, state: left <= 0 ? 'empty' : deed.state, outpost: { ...o, pods: o.pods + dug, at } };
}
/** What the Claims board shows of an outpost. */
export function bunker(game: Game, deed: Deed) {
  const o = deed.outpost;
  if (!o) return undefined;
  const size = storeOf(deed);
  return {
    pods: o.pods,
    size,
    rate: paceOf(deed),
    full: o.pods >= size,
    building: o.ready > game.at,
    hoursToStand: Math.max(0, (o.ready - game.at) / HOUR),
    guarded: (o.guardUntil ?? 0) > game.at,
    guardDays: Math.max(0, ((o.guardUntil ?? 0) - game.at) / DAY),
    risk: riskOf(deed),
  };
}

/** Why she cannot take what the bunker holds now, or nothing. */
export function collectHold(game: Game, id: string) {
  const s = siteOf(id);
  const deed = deedOf(game, id);
  if (!s || !deed) return 'You hold no deed of ' + (s?.name ?? 'that site') + '.';
  if (!deed.outpost) return 'No outpost stands on ' + s.name + '.';
  if (!game.inPort || game.world !== s.near) return 'She must lie at ' + worldName(s) + ' to bring it up.';
  if (game.meeting?.site === id) return game.meeting.raider + ' is at the bunker. Answer her first.';
  if (deed.outpost.pods < 1) return 'The bunker at ' + s.name + ' is empty.';
  if (freePods(game) < 1) return 'The hold is full.';
}
/** Bring up what the bunker holds, as far as the hold has room. The pods are hers, at no cost. */
export function collect(game: Game, id: string): Did {
  const settled = settleOutposts(game);
  const hold = collectHold(settled, id);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const deed = deedOf(settled, id)!;
  const o = deed.outpost!;
  const pods = Math.min(o.pods, freePods(settled));
  const whole = loadHours(settled, { pods, heads: 0 });
  const hours = hasRoom(deed, 'dock') ? Math.max(0.1, Math.round(whole * 2.5) / 10) : whole;
  const next: Game = {
    ...put(settled, { ...deed, outpost: { ...reopened(deed, settled.at), pods: o.pods - pods } }),
    hold: stow(settled.hold, s.ore, pods),
    busy: { until: Math.max(settled.busy?.until ?? 0, settled.at) + hours * HOUR, what: 'Bringing ore up from ' + s.name },
    tally: { ...settled.tally, dug: settled.tally.dug + pods },
  };
  const stay = o.pods - pods;
  return did(
    next,
    pods + ' pods of ' + goodsNames[s.ore].toLowerCase() + ' come up from the bunker at ' + s.name + '. It takes ' + hours + ' h.' +
      (stay ? ' ' + stay + ' stay behind: the hold is full.' : ''),
  );
}

// ── Claim jumpers ──────────────────────────────────────────────────────

/** Days of one draw. A site with an outpost is drawn once a window. */
export const JUMP_DAYS = 12;
/** Days between the warning and their arrival: the window to answer in. */
export const JUMP_NOTICE_DAYS = 6;
/** The chance of jumpers in a window, and the share of the bunker they take. A quiet site is never jumped. */
export const JUMP_CHANCE: Record<Site['risk'], number> = { quiet: 0, watched: 0.25, raided: 0.5 };
export const JUMP_SHARE: Record<Site['risk'], number> = { quiet: 0, watched: 1 / 3, raided: 1 / 2 };
/** A cutter from Ironvale Security, by the day, and the days one hiring posts it for. */
export const GUARD_FEE = 30;
export const GUARD_DAYS = 12;
const JUMPS_KEPT = 12;

export const windowOf = (at: number) => Math.floor(dayOf(at) / JUMP_DAYS);
const calmer: Record<Site['risk'], Site['risk']> = { raided: 'watched', watched: 'quiet', quiet: 'quiet' };
/** How a site is listed once its beacon and its watch room are counted: now, or at a moment that is named. */
export function riskOf(deed: Deed, at?: number): Site['risk'] {
  let risk = siteOf(deed.site)?.risk ?? 'quiet';
  if (deed.outpost?.works.includes('beacon')) risk = calmer[risk];
  if (hasRoom(deed, 'watch', at)) risk = calmer[risk];
  return risk;
}
/** The warnings that have not ended yet, soonest first. */
export const warnings = (game: Game) => (game.jumps ?? []).filter((j) => !j.end).sort((a, b) => a.due - b.due);
/** Hours left to answer a warning. */
export const hoursToAnswer = (game: Game, jump: Jump) => Math.max(0, (jump.due - game.at) / HOUR);
/** What the bunker is worth where its ore is bought beside the claim. */
const worth = (s: Site, pods: number) => pods * (listPrice('occator', s.ore) ?? 100);
const setJump = (game: Game, jump: Jump): Game => ({ ...game, jumps: (game.jumps ?? []).map((j) => (j.id === jump.id ? jump : j)) });

/** Why a guard cannot be hired for a site now, or nothing. */
export function guardHold(game: Game, id: string) {
  const s = siteOf(id);
  const deed = deedOf(game, id);
  if (!s || !deed) return 'You hold no deed of ' + (s?.name ?? 'that site') + '.';
  if (!office(game)) return 'A guard is hired at a claims office.';
  if (!deed.outpost) return 'No outpost stands on ' + s.name + '. There is nothing to guard.';
}
/** Post a cutter from Ironvale Security over a claim, paid by the day in advance. Hiring again adds days. */
export function hireGuard(game: Game, id: string, days = GUARD_DAYS): Did {
  const hold = guardHold(game, id);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const whole = Math.max(1, Math.floor(days));
  const paid = pay(game, 'Claim', 'Ironvale cutter at ' + s.name + ', ' + daysOf(whole), whole * GUARD_FEE);
  if ('no' in paid) return paid;
  const deed = deedOf(paid.game, id)!;
  const guardUntil = Math.max(deed.outpost!.guardUntil ?? 0, game.at) + whole * DAY;
  return did(
    put(paid.game, { ...deed, outpost: { ...deed.outpost!, guardUntil } }),
    'A cutter from Ironvale Security stands over ' + s.name + ' for ' + daysOf(Math.round((guardUntil - game.at) / DAY)) + ': ' + cr(whole * GUARD_FEE) + ', at ' + cr(GUARD_FEE) + ' a day.',
  );
}
/** Say the warning has been read and they may have it. They still come on the day. */
export function takeLoss(game: Game, id: string): Did {
  const jump = (game.jumps ?? []).find((j) => j.id === id && !j.end);
  if (!jump) return no('No such warning.');
  const s = siteOf(jump.site)!;
  return did(setJump(game, { ...jump, left: true }), jump.crew + ' will find ' + s.name + ' as it stands. The deed stays yours whatever they take.');
}

/** They take their share of the bunker. */
function rob(game: Game, jump: Jump, how: string): Game {
  const s = siteOf(jump.site)!;
  const deed = deedOf(game, jump.site);
  const o = deed?.outpost;
  const share = JUMP_SHARE[deed ? riskOf(deed) : 'quiet'] || JUMP_SHARE.watched;
  const reach = deed ? inReach(deed) : 0;
  const lost = Math.min(reach, Math.max(reach >= 1 ? 1 : 0, Math.floor(reach * share)));
  let next = setJump(game, { ...jump, end: lost ? 'lost' : 'nothing', lost });
  if (deed && o && lost) next = put(next, { ...deed, outpost: { ...reopened(deed, Math.min(game.at, Math.max(jump.due, o.at))), pods: o.pods - lost } });
  return note(
    next,
    lost
      ? jump.crew + ' ' + how + ' ' + s.name + ': ' + lost + ' pods of ' + goodsNames[s.ore].toLowerCase() + ' are gone from the bunker. The deed is yours still.'
      : jump.crew + ' came to ' + s.name + (o && o.pods >= 1 ? ' and could not get into the vault. Nothing was taken.' : ' and found the bunker empty.'),
  );
}

/** One deed brought up to now: what it dug, who was warned of, and who came. */
function settleDeed(game: Game, id: string): Game {
  let next = game;
  const s = siteOf(id);
  const first = deedOf(next, id);
  if (!s || !first?.outpost) return next;
  const now = next.at;

  // Draw the windows that have begun since the last one seen. A window whose warning is still ahead waits.
  for (let guard = 0; guard < 60; guard++) {
    const deed = deedOf(next, id)!;
    const o = deed.outpost!;
    const window = o.seen + 1;
    const warned = (window * JUMP_DAYS + roll(next.seed, 'jump-day', id, window) * (JUMP_DAYS - JUMP_NOTICE_DAYS)) * DAY;
    if (warned > now) break;
    next = put(next, { ...deed, outpost: { ...o, seen: window } });
    if (roll(next.seed, 'jump', id, window) >= JUMP_CHANCE[riskOf(deed, warned)]) continue;
    const jump: Jump = { id: 'jump-' + id + '-' + window, site: id, crew: abroad(next, dayOf(warned)).name, warned, due: warned + JUMP_NOTICE_DAYS * DAY };
    next = { ...next, jumps: [...(next.jumps ?? []), jump] };
    next = note(
      next,
      'Word from the claims office: ' + jump.crew + ' has been seen making for ' + s.name + '. They will be at the bunker in ' + daysOf(JUMP_NOTICE_DAYS) +
        '. Be there, post a guard, or let them have their share.',
    );
  }

  // Those whose day has come, in the order they come.
  const dueNow = (next.jumps ?? []).filter((j) => j.site === id && !j.end && j.due <= now).sort((a, b) => a.due - b.due);
  for (const jump of dueNow) {
    if (jump.met) {
      // The meeting is still open, or it was answered without holding the ground: they take their share.
      if (next.meeting?.id === jump.id) continue;
      next = rob(next, jump, 'took what they came for at');
      continue;
    }
    next = workTo(next, id, jump.due);
    const deed = deedOf(next, id)!;
    const o = deed.outpost!;
    if ((o.guardUntil ?? 0) >= jump.due) {
      next = note(setJump(next, { ...jump, end: 'guarded' }), 'The Ironvale cutter at ' + s.name + ' turned ' + jump.crew + ' away. Nothing was taken.');
      continue;
    }
    if (inReach(deed) < 1) {
      next = rob(next, jump, 'jumped');
      continue;
    }
    const there = next.inPort && next.world === s.near && (next.call?.since ?? Infinity) <= jump.due;
    if (there && !next.meeting) {
      const raider = abroad(next, dayOf(jump.warned));
      const share = JUMP_SHARE[riskOf(deed)] || JUMP_SHARE.watched;
      next = {
        ...setJump(next, { ...jump, met: true }),
        meeting: { id: jump.id, raider: raider.name, at: now, toll: tollFor(worth(s, inReach(deed) * share) * 2), hull: raider.hull, site: id },
      };
      next = note(next, jump.crew + ' has come for the bunker at ' + s.name + ', and she lies beside it.');
      continue;
    }
    next = rob(next, jump, 'jumped');
  }

  return workTo(next, id, now);
}
/** Dig and cut to a moment, and say what was finished on the way. */
function workTo(game: Game, id: string, t: number): Game {
  const s = siteOf(id)!;
  const before = deedOf(game, id)!;
  const after = digTo(game, before, t);
  let next = put(game, after);
  for (const { id: room } of after.base?.rooms.slice(before.base?.cut ?? 0, after.base.cut) ?? [])
    next = note(next, rooms[room].name + ' open in ' + s.name + '. ' + rooms[room].does);
  if (after.state === 'empty' && before.state !== 'empty') next = note(next, 'The outpost at ' + s.name + ' has dug the site out. What it dug waits in the bunker.');
  return next;
}
/** Bring every outpost up to now. The clock calls this: nothing here depends on how often. */
export function settleOutposts(game: Game): Game {
  let next = game;
  for (const deed of game.deeds) if (deed.outpost) next = settleDeed(next, deed.site);
  // A warning for ground she no longer holds comes to nothing.
  if (next.jumps?.some((j) => !j.end && !next.deeds.some((d) => d.site === j.site && d.outpost)))
    next = { ...next, jumps: next.jumps.map((j) => (!j.end && !next.deeds.some((d) => d.site === j.site && d.outpost) ? { ...j, end: 'nothing' as const, lost: 0 } : j)) };
  const jumps = next.jumps;
  if (jumps && jumps.length > JUMPS_KEPT) {
    // The open ones are always kept.
    const ended = jumps.filter((j) => j.end);
    const drop = new Set(ended.slice(0, Math.max(0, jumps.length - JUMPS_KEPT)).map((j) => j.id));
    next = { ...next, jumps: jumps.filter((j) => !drop.has(j.id)) };
  }
  return next;
}
