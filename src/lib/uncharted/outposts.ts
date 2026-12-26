import { tollFor } from '../world/encounters';
import { leftIn, siteOf, type Grade, type Site } from './claims';
import { freePods, goodsNames, listPrice, stow } from './goods';
import { loadHours } from './jobs';
import { note, pay } from './money';
import { abroad } from './raider-crews';
import { towns } from './towns';
import { cr, daysOf, did, no, roll, dayOf, DAY, HOUR, type Deed, type Did, type Game, type Jump, type Outpost, type OutpostWork } from './types';

// An outpost on a claim, and the jumpers who come for what it digs.
//
// This is Uncharted's own rule, counted in pods like everything else aboard
// her. A drill and a bunker are left on ground she holds a deed of. They dig
// while she is away and stop when the bunker is full. What can be lost is a
// share of the bunker: never the deed, the works or the ground.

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
const worldName = (s: Site) => s.near[0].toUpperCase() + s.near.slice(1);
const deedOf = (game: Game, id: string) => game.deeds.find((d) => d.site === id);
/** The game with this deed in place of the one it holds. The same game when nothing changed, so a screen is not drawn again for it. */
const put = (game: Game, deed: Deed): Game => (game.deeds.includes(deed) ? game : { ...game, deeds: game.deeds.map((d) => (d.site === deed.site ? deed : d)) });
/** A full bunker stops the drill. When room opens, it starts again from that moment. */
const reopened = (o: Outpost, t: number): Outpost => (o.pods >= bunkerOf(o) ? { ...o, at: Math.max(o.at, t) } : o);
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
    put(paid.game, { ...deed, outpost: { ...(work === 'bunker' ? reopened(deed.outpost!, game.at) : deed.outpost!), works: [...deed.outpost!.works, work] } }),
    works[work].name + ' for ' + s.name + ': ' + cr(works[work].price) + '. ' + works[work].does,
  );
}

/** The bunker as it is at a moment: the deed after the outpost has dug to it. */
function digTo(game: Game, deed: Deed, t: number): Deed {
  const o = deed.outpost;
  if (!o || t <= o.at) return deed;
  const cap = Math.min(bunkerOf(o) - o.pods, leftIn(game, deed));
  // A full bunker or empty ground: the drill is stopped (see `reopened`).
  if (cap < 1) return deed;
  const rate = rateOf(o);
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
  const size = bunkerOf(o);
  return {
    pods: o.pods,
    size,
    rate: rateOf(o),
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
  const hours = loadHours(settled, { pods, heads: 0 });
  const next: Game = {
    ...put(settled, { ...deed, outpost: { ...reopened(o, settled.at), pods: o.pods - pods } }),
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

const windowOf = (at: number) => Math.floor(dayOf(at) / JUMP_DAYS);
const calmer: Record<Site['risk'], Site['risk']> = { raided: 'watched', watched: 'quiet', quiet: 'quiet' };
/** How a site is listed once its beacon is counted. */
export function riskOf(deed: Deed): Site['risk'] {
  const listed = siteOf(deed.site)?.risk ?? 'quiet';
  return deed.outpost?.works.includes('beacon') ? calmer[listed] : listed;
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
  const lost = o ? Math.min(o.pods, Math.max(o.pods >= 1 ? 1 : 0, Math.floor(o.pods * share))) : 0;
  let next = setJump(game, { ...jump, end: lost ? 'lost' : 'nothing', lost });
  if (deed && o && lost) next = put(next, { ...deed, outpost: { ...reopened(o, Math.min(game.at, Math.max(jump.due, o.at))), pods: o.pods - lost } });
  return note(
    next,
    lost
      ? jump.crew + ' ' + how + ' ' + s.name + ': ' + lost + ' pods of ' + goodsNames[s.ore].toLowerCase() + ' are gone from the bunker. The deed is yours still.'
      : jump.crew + ' came to ' + s.name + ' and found the bunker empty.',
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
    if (roll(next.seed, 'jump', id, window) >= JUMP_CHANCE[riskOf(deed)]) continue;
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
    next = put(next, digTo(next, deedOf(next, id)!, jump.due));
    const deed = deedOf(next, id)!;
    const o = deed.outpost!;
    if ((o.guardUntil ?? 0) >= jump.due) {
      next = note(setJump(next, { ...jump, end: 'guarded' }), 'The Ironvale cutter at ' + s.name + ' turned ' + jump.crew + ' away. Nothing was taken.');
      continue;
    }
    if (o.pods < 1) {
      next = rob(next, jump, 'jumped');
      continue;
    }
    const there = next.inPort && next.world === s.near && (next.call?.since ?? Infinity) <= jump.due;
    if (there && !next.meeting) {
      const raider = abroad(next, dayOf(jump.warned));
      const share = JUMP_SHARE[riskOf(deed)] || JUMP_SHARE.watched;
      next = {
        ...setJump(next, { ...jump, met: true }),
        meeting: { id: jump.id, raider: raider.name, at: now, toll: tollFor(worth(s, o.pods * share) * 2), hull: raider.hull, site: id },
      };
      next = note(next, jump.crew + ' has come for the bunker at ' + s.name + ', and she lies beside it.');
      continue;
    }
    next = rob(next, jump, 'jumped');
  }

  const before = deedOf(next, id)!;
  const after = digTo(next, before, now);
  next = put(next, after);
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
