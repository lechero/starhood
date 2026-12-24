import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { dispatch, emptyFleet, fleetSchema, startRoute, type Fleet } from './ship-dispatch';
import { account } from './ship-economy';
import { away, idle, onDeck, podKg } from './ship-freight';
import {
  alignHauls,
  charterId,
  dropHaul,
  haulBoard,
  haulCraft,
  haulFix,
  haulIssue,
  haulLines,
  haulOffer,
  openHaulage,
  planHaul,
  sendHaul,
  settleHauls,
  type HaulOffer,
} from './ship-hauls';
import { openIndustry, type Industry } from './ship-industry';
import { stationOf, stationWorlds } from './ship-stations';

const now = 1_800_000_000_000;
const books = (fleet: Fleet = emptyFleet(), industry: Industry = openIndustry()) => ({ fleet, industry });
const board = (fleet: Fleet, world = 'earth') => haulBoard(world, fleet.haulage, fleet.exchange.shift);
const carrying = (fleet: Fleet) => board(fleet).filter((o) => !o.terms.material);
const wanted = (fleet: Fleet) => board(fleet).find((o) => o.terms.material)!;
const offerOf = (pods: number): HaulOffer => ({
  id: 'earth/0',
  terms: { from: 'station/earth/0', to: 'station/earth/2', goods: 'Test', pods, pay: 1000 },
});

describe('the cargo board', () => {
  it('posts sound jobs at every world, and the same ones however often it is read', () => {
    for (const world of stationWorlds)
      for (let turn = 0; turn < 12; turn++) {
        const offers = haulBoard(world, openHaulage(), turn);
        expect(offers).toHaveLength(haulLines);
        expect(haulBoard(world, openHaulage(), turn)).toEqual(offers);
        for (const { terms } of offers) {
          expect(stationOf(terms.to)?.id).toBe(world);
          expect(terms.from === undefined).toBe(!!terms.material);
          if (terms.from) expect(terms.from).not.toBe(terms.to);
          expect(terms.pay).toBeGreaterThan(0);
        }
      }
  });

  it('changes its postings as the market shifts', () => {
    const at = (turn: number) => JSON.stringify(haulBoard('earth', openHaulage(), turn));
    expect(new Set([0, 3, 6, 9].map(at)).size).toBe(4);
  });
});

describe('allocating craft', () => {
  it('offers both Petrels and a charter from the first day', () => {
    const craft = haulCraft(emptyFleet(), 'earth');
    expect(craft.map((c) => c.id)).toEqual(['petrel/0', 'petrel/1', charterId('earth')]);
    expect(craft.every((c) => !c.busy)).toBe(true);
  });

  it('shares trips so that more craft are never slower', () => {
    const [one, two, charter] = haulCraft(emptyFleet(), 'earth');
    const load = offerOf(12).terms;
    const alone = planHaul(load, [one])!;
    const pair = planHaul(load, [one, two])!;
    const all = planHaul(load, [one, two, charter])!;
    expect(alone.trips).toEqual([3]);
    expect(pair.trips.reduce((a, b) => a + b)).toBe(3);
    expect(pair.seconds).toBeLessThan(alone.seconds);
    expect(all.seconds).toBeLessThanOrEqual(pair.seconds);
    expect(planHaul(load, [])).toBeUndefined();
  });

  it('charges a charter for only what it carries', () => {
    const [petrel, , charter] = haulCraft(emptyFleet(), 'earth');
    expect(planHaul(offerOf(4).terms, [petrel])).toMatchObject({ fee: 0, net: 1000 });
    expect(planHaul(offerOf(4).terms, [charter])).toMatchObject({ fee: 350, net: 650 });
    const { fee } = planHaul(offerOf(10).terms, [petrel, charter])!;
    expect(fee).toBeGreaterThan(0);
    expect(fee).toBeLessThan(350);
  });

  it('runs separate jobs at once, each with its own craft', () => {
    let state = books();
    const jobs = carrying(state.fleet).slice(0, 3);
    const crews = ['petrel/0', 'petrel/1', charterId('earth')];
    jobs.forEach((offer, i) => (state = sendHaul(state, { offer, crew: [crews[i]] }, now)!));
    expect(state.fleet.haulage.runs.map((r) => r.crew)).toEqual(crews.map((id) => [id]));
    expect(state.fleet.shuttles.every((f) => away(f) && !onDeck(f) && !idle(f))).toBe(true);
    // Nothing is left to send, so a fourth job has to wait.
    const [fourth] = board(state.fleet);
    expect(haulIssue(state, { offer: fourth, crew: ['petrel/0'] })).toBe('Petrel 01 is busy');
    expect(sendHaul(state, { offer: fourth, crew: ['petrel/0'] }, now)).toBeUndefined();
    // The jobs under way have left the board.
    expect(board(state.fleet)).toHaveLength(haulLines - 3);
  });

  it('keeps a Petrel on a job out of the trade routes, and one that trades off the jobs', () => {
    const state = sendHaul(books(), { offer: carrying(emptyFleet())[0], crew: ['petrel/0'] }, now)!;
    const route = { mode: 'trade', source: 'quarry', port: 'gateway', own: false, pods: 2, runs: 1 } as const;
    expect(startRoute(state.fleet, 0, route, {}, 0)).toBe(state.fleet);
    expect(dispatch(state.fleet, 0, { kind: 'fly', to: 'gateway' }, {}, 0)).toBe(state.fleet);
    const trading = startRoute(emptyFleet(), 1, route, {}, 0);
    expect(haulCraft(trading, 'earth')[1].busy).toBe('Trading');
    expect(haulIssue(books(trading), { offer: carrying(trading)[0], crew: ['petrel/1'] })).toBe('Petrel 02 is busy');
  });

  it('leaves a craft the load has no use for on deck', () => {
    const fleet = emptyFleet();
    let turn = 0;
    // Find a posting one Petrel can lift in a single trip.
    while (!haulBoard('earth', fleet.haulage, turn).some((o) => !o.terms.material && o.terms.pods <= 4)) turn++;
    const state = books({ ...fleet, exchange: { ...fleet.exchange, shift: turn } });
    const offer = carrying(state.fleet).find((o) => o.terms.pods <= 4)!;
    const sent = sendHaul(state, { offer, crew: ['petrel/0', 'petrel/1'] }, now)!;
    expect(sent.fleet.haulage.runs[0].crew).toHaveLength(1);
    expect(sent.fleet.shuttles.filter(away)).toHaveLength(1);
  });
});

describe('settling jobs', () => {
  it('pays once, when the last craft is home, and posts another job', () => {
    const offer = carrying(emptyFleet())[0];
    const { fleet } = sendHaul(books(), { offer, crew: ['petrel/0', charterId('earth')] }, now)!;
    const [run] = fleet.haulage.runs;
    expect(settleHauls(fleet, run.end - 1)).toBe(fleet);
    const paid = settleHauls(fleet, run.end);
    expect(account(paid, {}).balance).toBe(offer.terms.pay - run.fee);
    expect(paid.exchange.history[0]).toMatchObject({ kind: 'Haul', change: offer.terms.pay - run.fee });
    expect(paid.shuttles.some(away)).toBe(false);
    expect(settleHauls(paid, run.end + 1e6)).toBe(paid);
    const line = Number(offer.id.split('/')[1]);
    expect(haulOffer('earth', line, paid.haulage, 0)?.terms).not.toEqual(offer.terms);
  });

  it('takes ordered material from the bunkers, and asks for no more until the posting changes', () => {
    const fleet = emptyFleet();
    const offer = wanted(fleet);
    const material = offer.terms.material!;
    const kg = offer.terms.pods * podKg;
    const poor = { ...openIndustry(), stores: { ice: 0, basalt: 0, hydrate: 0, metal: 0, pgm: 0 } };
    expect(haulIssue(books(fleet, poor), { offer, crew: ['petrel/0'] })).toContain('Aurora has 0 kg');
    const rich = { ...poor, stores: { ...poor.stores, [material]: kg + 10 } };
    const sent = sendHaul(books(fleet, rich), { offer, crew: ['petrel/0'] }, now)!;
    expect(sent.industry.stores[material]).toBe(10);
    const line = Number(offer.id.split('/')[1]);
    const paid = settleHauls(sent.fleet, now + 1e7);
    expect(haulOffer('earth', line, paid.haulage, 0)).toBeUndefined();
    expect(haulOffer('earth', line, paid.haulage, 3)).toBeDefined();
    // Called off, the same job hands it back and is posted again.
    const back = dropHaul(sent, offer.id)!;
    expect(back.industry.stores[material]).toBe(kg + 10);
    expect(back.fleet.shuttles.some(away)).toBe(false);
    expect(haulOffer('earth', line, back.fleet.haulage, 0)).toEqual(offer);
    expect(account(back.fleet, {}).balance).toBe(0);
  });

  it('refuses terms that are no longer posted', () => {
    const offer = carrying(emptyFleet())[0];
    const dear = { ...offer, terms: { ...offer.terms, pay: 999_999 } };
    expect(haulIssue(books(), { offer: dear, crew: ['petrel/0'] })).toBe('This posting has changed');
    expect(haulIssue(books(), { offer, crew: [] })).toBe('Choose a craft');
    expect(haulIssue(books(), { offer, crew: ['lighter/station/earth/0/1'] })).toBe('That craft is not here');
  });

  it('shows a job on its way from the pick-up to the drop', () => {
    const { fleet } = sendHaul(books(), { offer: carrying(emptyFleet())[0], crew: ['petrel/0'] }, now)!;
    const [run] = fleet.haulage.runs;
    const fixes = Array.from({ length: 101 }, (_, i) => haulFix(run, now + ((run.end - now) * i) / 100));
    expect(fixes[0]).toMatchObject({ phase: 'Outbound', at: 0, progress: 0 });
    expect(fixes[100]).toMatchObject({ phase: 'Homing', progress: 1, left: 0 });
    expect(fixes.some((f) => f.phase === 'Carrying' && f.at > 0.2 && f.at < 0.8)).toBe(true);
    expect(fixes.every((f) => f.at >= 0 && f.at <= 1)).toBe(true);
  });

  it('reads back from a save, opens an older one, and puts the marks right', () => {
    const { fleet } = sendHaul(books(), { offer: carrying(emptyFleet())[0], crew: ['petrel/0'] }, now)!;
    const read = (value: unknown) => v.parse(fleetSchema, JSON.parse(JSON.stringify(value)));
    expect(read(fleet)).toEqual(fleet);
    const { haulage: _, ...old } = emptyFleet();
    expect(read(old)).toEqual(emptyFleet());
    // Jobs that no longer read are dropped, and their Petrel comes free.
    const broken = read({ ...fleet, haulage: { runs: [{ id: 'nonsense' }] } });
    expect(broken.haulage).toEqual(openHaulage());
    expect(alignHauls(broken).shuttles.some(away)).toBe(false);
  });
});
