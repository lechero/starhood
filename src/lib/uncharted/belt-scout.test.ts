import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { alongBelt, beltReach, beltReaches, reachIds, type ReachId } from '../flight/belt-reaches';
import { lagrangePoint } from '../flight/lagrange';
import { darkAt, stopAt } from './anchorages';
import { beltPlan, stranded } from './belt-plan';
import {
  beltLog, clustersAt, clusterState, covered, crossed, leftBelt, lookHold, looking, looks, nextTo, onChart, passed, refugeHold, refuges, settleLook, signal, startLook, stopLook, thereIs, turnOf, waysBack,
} from './belt-scout';
import { clusterIds, type ClusterId } from './clusters';
import { courseHold, massOf, newGame, tick } from './game';
import { lookRows, reachRows } from './guide';
import { portStop } from './port-clock';
import { file, fileFee, survey, surveyHold, unseen } from './prospecting';
import { regions, regionsOf } from './rocks';
import { openGame } from './save';
import { nextLook, reachStep, scoutLure } from './scout-advice';
import { USUAL_JD } from './towns';
import { DAY, HOUR, lookKinds, type Game, type LookKind } from './types';

const at = (world: string, patch: Partial<Game> = {}): Game => ({
  ...newGame(7, USUAL_JD), purse: 6_000, provisions: 600, fuel: 11_000, story: null, world, inPort: true, call: undefined, ...patch,
});
const ok = (did: { game: Game } | { no: string }) => {
  expect(did).not.toHaveProperty('no');
  return (did as { game: Game }).game;
};
/** Look once, and wait for it. */
const look = (game: Game, kind: LookKind) => {
  const on = ok(startLook(game, kind));
  return settleLook({ ...on, at: looking(on)!.until });
};
const seeds = Array.from({ length: 40 }, (_, i) => i * 7919 + 3);

describe('the reaches of the long belt', () => {
  it('go all the way round, a twelfth of the circle apart, with Ceres in the gap', () => {
    const turns = [0, ...beltReaches.map((r) => (r.turn + 360) % 360)].sort((a, b) => a - b);
    expect(turns).toEqual(Array.from({ length: 12 }, (_, i) => i * 30));
    expect(new Set(beltReaches.map((r) => r.name)).size).toBe(beltReaches.length);
    for (const id of reachIds) expect(lagrangePoint(id)?.name, id).toBe(beltReach(id)!.name);
    for (const r of beltReaches) expect(nextTo(r), r.id).toHaveLength(r.arm === 'ahead' || r.arm === 'astern' ? (Math.abs(r.turn) === 30 ? 1 : 2) : 2);
  });
  it('have fuel at the camps alone', () => {
    const game = at('ceres');
    for (const r of beltReaches) {
      expect(!!stopAt(game, r.id), r.id).toBe(!!r.camp);
      expect(darkAt(game, r.id), r.id).toBe(!r.camp);
    }
  });
  it('are compared only near where she is', () => {
    expect(alongBelt('ceres', 'ahead-60')).toBe(true);
    expect(alongBelt('ceres', 'ahead-90')).toBe(false);
    expect(alongBelt('ahead-150', 'astern-150')).toBe(true);
    expect(alongBelt('moon', 'ahead-30')).toBe(false);
  });
  it('are the tables in the guide', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...reachRows(), ...lookRows()]) expect(guide, row).toContain(row);
    expect(beltReaches.filter((r) => !r.camp)).toHaveLength(7);
  });
});

describe('looking for clusters', () => {
  it('finds nothing from a port, and hides what nobody has seen', () => {
    const game = at('ceres');
    for (const kind of lookKinds) expect(startLook(game, kind)).toHaveProperty('no');
    const hidden = clusterIds.filter((id) => regions[id].sign!.known === undefined);
    expect(hidden.length).toBeGreaterThan(20);
    for (const id of hidden) {
      expect(clusterState(game, id), id).toBe('unknown');
      expect(onChart(game, regions[id]), id).toBe(false);
      expect(surveyHold(at(regions[id].near), id), id).toBeTruthy();
    }
  });
  it('runs one look at a time, for its hours, and the clock stops at its end', () => {
    const game = at('ahead-30'), on = ok(startLook(game, 'heat'));
    expect(looking(on)!.until - on.at).toBe(looks.heat.hours * HOUR);
    for (const kind of lookKinds) expect(lookHold(on, kind)).toBeTruthy();
    expect(portStop(on)!.until).toBe(looking(on)!.until);
    expect(settleLook({ ...on, at: looking(on)!.until - 1 }).belt!.look).toBeDefined();
    const off = ok(stopLook(on));
    expect(off.belt!.look).toBeUndefined();
    expect(off.belt!.looks).toEqual({});
    expect(stopLook(off)).toHaveProperty('no');
  });
  it('lets everybody hear a radar sweep, and nobody a watch', () => {
    const game = at('ahead-30', { at: 5 * DAY });
    expect(ok(startLook(game, 'radar')).lastSweep).toBe(game.at);
    expect(ok(startLook(game, 'heat')).lastSweep).toBe(game.lastSweep);
  });
  it('adds up, and never takes back what it has seen', () => {
    for (const reach of reachIds) {
      let game = at(reach);
      let before = covered(game, reach);
      for (const kind of ['heat', 'radar', 'climb', 'heat', 'radar', 'climb'] as const) {
        if (lookHold(game, kind)) break;
        game = look(game, kind);
        const now = covered(game, reach);
        expect(now, reach).toBeGreaterThanOrEqual(before);
        before = now;
      }
    }
  });
  it('settles every reach in a stay she has the stores for, the far side last', () => {
    for (const reach of reachIds) {
      let game = at(reach), days = 0;
      for (let n = 0; n < 24 && nextLook(game) && covered(game, reach) < 1; n++) {
        const kind = nextLook(game)!;
        days += looks[kind].hours / 24;
        game = look(game, kind);
      }
      expect(covered(game, reach), reach).toBe(1);
      expect(days, reach).toBeLessThan(40);
      for (const row of clustersAt(game, reach)) expect(['chart', 'dust'], row.id).toContain(row.state);
    }
  });
  it('sees wet rock in the infrared and metal on the radar', () => {
    for (const id of clusterIds) {
      const { heat, radar } = regions[id].sign!;
      if (Math.abs(heat - radar) < 0.1) continue;
      const near = regions[id].near, warm = signal(look(at(near), 'heat'), id), loud = signal(look(at(near), 'radar'), id);
      if (regions[id].sign!.known !== 'rumoured' && Math.max(warm, loud) > 0.5) expect(warm > loud, id).toBe(heat > radar);
    }
  });
  it('finds dust in some saves and a cluster in others, where it is not sure', () => {
    const doubtful = clusterIds.filter((id) => regions[id].sign!.odds < 9);
    expect(doubtful.length).toBeGreaterThan(5);
    for (const id of doubtful) {
      const real = seeds.filter((seed) => thereIs({ seed }, id)).length;
      expect(real, id).toBeGreaterThan(5);
      expect(real, id).toBeLessThan(40);
    }
    for (const id of clusterIds.filter((c) => regions[c].sign!.odds >= 10)) expect(seeds.every((seed) => thereIs({ seed }, id)), id).toBe(true);
  });
  it('leaves the best of it opposite Ceres', () => {
    const grade = (reach: ReachId) => {
      const all = seeds.slice(0, 12).flatMap((seed) => regionsOf(reach).filter((r) => thereIs({ seed }, r.id as ClusterId)).map((r) => r.far));
      return all.length;
    };
    expect(grade('far-side')).toBeGreaterThan(0);
    expect(regionsOf('far-side').length).toBeGreaterThan(regionsOf('ahead-30').length);
  });
});

describe('getting there and away again', () => {
  it('passes the reaches in between, and sees a little of them', () => {
    expect(passed('ceres', 'ahead-90', USUAL_JD).sort()).toEqual(['ahead-30', 'ahead-60']);
    expect(passed('ahead-90', 'ceres', USUAL_JD).sort()).toEqual(['ahead-30', 'ahead-60']);
    expect(passed('ceres', 'far-side', USUAL_JD)).toEqual([]);
    expect(passed('moon', 'ahead-60', USUAL_JD)).toEqual([]);
    const out = leftBelt(at('ceres'), 'ceres');
    expect(out.belt!.from).toBe('ceres');
    const there = crossed({ ...out, world: 'ahead-90' }, 'ahead-90');
    expect(there.belt!.from).toBeUndefined();
    expect(there.belt!.looks['ahead-30']).toEqual({ pass: 1 });
    expect(covered(there, 'ahead-60')).toBeGreaterThan(covered(at('ceres'), 'ahead-60'));
    expect(leftBelt(at('moon'), 'moon').belt).toBeUndefined();
  });
  it('counts degrees from Ceres, whatever the day', () => {
    for (const jd of [USUAL_JD, USUAL_JD + 700]) {
      expect(turnOf('ceres', jd)).toBe(0);
      expect(turnOf('ahead-60', jd)).toBe(60);
    }
  });
  it('always knows a place with fuel, and the quickest way comes first', () => {
    const game = at('ahead-90');
    expect(refuges(game)).toEqual(expect.arrayContaining(['ceres', 'vesta', 'pallas', 'psyche', 'ahead-60', 'ahead-120']));
    for (const id of reachIds) {
      const ways = waysBack(game, id, USUAL_JD, massOf(game));
      expect(ways.length, id).toBeGreaterThan(6);
      expect(ways.map((w) => w.days), id).toEqual(ways.map((w) => w.days).sort((a, b) => a - b));
      expect(ways.some((w) => w.fuelKg < massOf(game).tankKg), id).toBe(true);
    }
  });
  it('holds her at the berth when there would be no way on', () => {
    const full = at('ceres', { fuel: 12_000, provisions: 1_200 }), ask = { to: 'ahead-30', days: 38, wait: 0, fuelKg: 2_900 };
    expect(refugeHold(full, ask, massOf(full), 400)).toBeUndefined();
    expect(refugeHold({ ...full, provisions: 200 }, ask, massOf(full), 400)).toMatch(/Take stores for \d+ days/);
    expect(refugeHold({ ...full, provisions: 200 }, ask, massOf(full), 40)).toMatch(/at most/);
    expect(refugeHold({ ...full, fuel: 3_000 }, ask, massOf(full), 400)).toMatch(/t of fuel/);
    const out = { from: 'ceres', to: 'ahead-30', seconds: 38 * DAY, fuelKg: 2_900 };
    expect(courseHold({ ...full, provisions: 200 }, out)).toMatch(/No fuel and no stores at Bow Shoals/);
  });
  it('draws up a plan that says where the next fuel is', () => {
    const game = at('ceres', { fuel: 12_000, provisions: 1_200 });
    const dark = beltPlan(game, 'ahead-30', 12_000)!, camp = beltPlan(game, 'ahead-60', 12_000)!;
    expect(dark.on!.name).toBeTruthy();
    expect(camp.on).toBeUndefined();
    expect(dark.days).toBeGreaterThan(20);
    expect(beltPlan(game, 'ceres', 12_000)).toBeUndefined();
  });
  it('knows when she is stuck', () => {
    expect(stranded(at('ahead-30', { fuel: 11_000 }), 11_000)).toBeUndefined();
    const short = stranded(at('ahead-30', { fuel: 200 }), 200)!;
    expect(short.kg).toBeGreaterThan(1_000);
    expect(stranded(at('ahead-60', { fuel: 200 }), 200)).toBeUndefined();
    expect(stranded(at('ceres', { fuel: 200 }), 200)).toBeUndefined();
  });
  it('comes in through the clock of the game, and starts and ends a look there', () => {
    const facts = (elapsed: number, world: string, phase: string) => ({ elapsed, world, phase, fuel: 8_000, au: 2.8 });
    let game = tick({ ...newGame(7, USUAL_JD), purse: 6_000, provisions: 900, fuel: 8_000, story: null }, facts(0, 'ceres', 'parked'));
    game = tick({ ...game, call: game.call && { ...game.call, berthPaid: true } }, facts(HOUR, 'ceres', 'coasting'));
    expect(game.belt!.from).toBe('ceres');
    game = tick(game, facts(40 * DAY, 'ahead-30', 'arrived'));
    expect(game.world).toBe('ahead-30');
    expect(game.belt!.from).toBeUndefined();
    const ate = game.provisions;
    game = ok(startLook(game, 'radar'));
    game = tick(game, facts(41 * DAY, 'ahead-30', 'arrived'));
    expect(game.belt!.look).toBeUndefined();
    expect(game.belt!.looks['ahead-30']).toMatchObject({ radar: 1 });
    expect(game.provisions).toBeLessThan(ate);
  });
});

describe('what the looks lead to', () => {
  it('surveys a cluster once it is on the chart, and files its rocks by radio', () => {
    let game = at('ahead-30');
    expect(unseen(game, 'ahead-30-a')).toBeGreaterThan(0);
    game = ok(survey(game, 'ahead-30-a'));
    expect(game.craft.some((c) => c.away)).toBe(true);
    const rock = regionsOf('ahead-30')[0];
    expect(rock.sign!.known).toBe('charted');
    expect(file(game, 'rock/ahead-30-a/nothing/1')).toHaveProperty('no');
    expect(fileFee).toBeTypeOf('function');
  });
  it('keeps the log in the save, and opens an old save without one', () => {
    const game = look(at('ahead-30'), 'heat');
    const back = openGame(JSON.parse(JSON.stringify(game)));
    expect(back.belt).toEqual(game.belt);
    const { belt: _, ...old } = JSON.parse(JSON.stringify(at('ceres')));
    expect(openGame(old).belt).toBeUndefined();
    expect(beltLog(openGame(old)).found).toEqual([]);
  });
});

describe('Pip on the long belt', () => {
  it('always has a next step at a reach, and ends at the way home', () => {
    for (const reach of reachIds) {
      let game = at(reach, { provisions: 2_000 });
      for (let n = 0; n < 40; n++) {
        const step = reachStep(game, 11_000)!;
        expect(step, reach).toBeDefined();
        expect(step.hint.length, step.hint).toBeLessThan(190);
        if (step.does !== 'look') {
          // Surveys and the board need the craft. Say the rocks are seen, and go on.
          if (step.does !== 'survey') break;
          game = { ...game, prospects: { ...game.prospects!, finds: game.prospects?.finds ?? [], seen: { ...game.prospects?.seen, [step.pick!]: 99 } } };
          continue;
        }
        game = look(game, step.kind!);
      }
      expect(reachStep(game, 11_000)!.does, reach).toBe('belt');
    }
  });
  it('wants to leave while the stores last, and calls for fuel when there is none', () => {
    expect(reachStep(at('ahead-30', { provisions: 60 }), 11_000)!.title).toBe('Time to leave');
    expect(reachStep(at('ahead-30'), 100)!.title).toBe('Call a relief tender');
    expect(reachStep(at('ceres'), 11_000)).toBeUndefined();
  });
  it('speaks of the belt at Occator, and not before the story is told', () => {
    const berthed = { ...at('ceres'), call: { ...newGame(7, USUAL_JD).call!, town: 'occator' as const } };
    expect(scoutLure(berthed)!.title).toBe('Two ways into the dark');
    expect(scoutLure({ ...berthed, belt: { ...beltLog(berthed), looks: { 'ahead-30': { heat: 1 } } } })!.title).toBe('Go on scouting');
    expect(scoutLure(at('ceres'))).toBeUndefined();
  });
});
