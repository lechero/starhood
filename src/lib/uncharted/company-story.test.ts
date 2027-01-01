import { describe, expect, it } from 'vitest';
import { haulAlong } from '../flight/chart-field';
import { orderBay } from './bays';
import { beltField, lanesOf } from './belt-field';
import { alerts, buyVi, register, startLine, transfer, VI } from './company';
import { companyStep, doCompany } from './company-advice';
import { settleCompany } from './company-clock';
import { giveRing, ringRows, stages } from './ring-orders';
import { regionIds, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { advanceStory, chapterOf, finale, nextOrder, orders, readCard, unread } from './story';
import { lying, ok } from './test-kit';
import { DAY, type Deed, type Game } from './types';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
/** At Occator in chapter 9, with a rig on a big rock of iron. */
function captain(): { game: Game; site: string } {
  const start = lying('occator');
  for (let seed = 1; ; seed++) {
    const game = { ...start, seed };
    const site = regionIds.slice(0, 3).flatMap((r) => rocksIn(game, r)).find((id) => rockOf(id)?.solid && rockOf(id)!.metres > 350 && rockOf(id)!.site?.ore === 'iron-nickel');
    if (!site) continue;
    const at = 200 * DAY;
    const deed: Deed = { site, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: at, pods: 0, at, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
    return { site, game: { ...game, at, purse: 60_000, deeds: [deed], call: { ...game.call!, since: at, berthPaid: true }, tally: { ...game.tally, visited: ['highport', 'occator'] }, story: { chapter: 9, done: [], began: 0, read: 9, purse: 2_500, ended: true, script: 2 } } };
  }
}
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return advanceStory(settleCompany({ ...game, at })); };

describe('the second half of the story', () => {
  it('opens once a tug is at work, and keeps the wishes of chapter 8 on the list', () => {
    const { game } = captain();
    const eight = { ...game, story: { ...game.story!, chapter: 8, read: 8 } };
    expect(chapterOf(advanceStory(eight))!.n).toBe(8);
    const tug = advanceStory({ ...eight, deeds: eight.deeds.map((d) => ({ ...d, outpost: { ...d.outpost!, tug: { since: 0, next: 1e9, pods: 0, cr: 0 } } })) });
    expect(chapterOf(tug)).toMatchObject({ n: 9, title: 'Letterhead' });
    expect(orders(tug).map((o) => o.id)).toEqual(['enter', 'vi', 'line', 'payday', 'full', 'three', 'drive', 'vesta', 'list']);
    // A wish that comes true later is ticked off and leaves the list.
    const faster = advanceStory({ ...tug, upgrades: { ...tug.upgrades, drive: 2 } });
    expect(faster.story!.done).toContain('8:drive');
    expect(orders(faster).map((o) => o.id)).not.toContain('drive');
  });
  it('can be followed step by step with Pip, from the name to the first payday', () => {
    let { game } = captain();
    for (const move of ['register', 'vi', 'fund', 'line'] as const) {
      const step = companyStep(game)!;
      expect(step.move).toBe(move);
      game = advanceStory(ok(doCompany(game, step)));
    }
    expect(nextOrder(game)!.id).toBe('payday');
    // The first loop may go as far as the Earth, but she begins at the rock.
    expect(game.company!.lines[0].stops[game.company!.lines[0].next].at).toMatch(/^rock|occator/);
    game = run(game, 130);
    expect(chapterOf(game)!.n).toBe(10);
  });
  it('goes on to the end: a base, a plant, a second rock, the Ring and the last page', () => {
    const { game, site } = captain();
    let now = ok(startLine(ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 30_000)), VI.id, [{ at: 'occator', loads: ['needs'] }, { at: site, loads: ['makes'] }]));
    for (const bay of ['sun', 'sun', 'habitat', 'smelter', 'habitat'] as const) now = ok(orderBay(now, site, bay));
    // Her ore sells at Occator until the smelter eats it. Then the metal wants a port that buys it.
    now = run(run(now, 15), 105);
    expect(alerts(now).find((a) => a.id.startsWith('unsold/'))?.text).toMatch(/full of metals\. Highport and Phobos Yard buy it/);
    expect(chapterOf(now)!.n).toBe(11);
    expect(now.story!.done).toEqual(expect.arrayContaining(['10:calls', '10:sun', '10:habitat', '10:fed', '11:plant']));
    // The rest of it by hand: a second ship, metal at the Ring, and a second gallery.
    now = advanceStory({ ...now, purse: 90_000, company: { ...now.company!, made: 1, lines: [...now.company!.lines, { ...now.company!.lines[0], ship: 'x' }] }, deeds: [...now.deeds, { ...now.deeds[0], site: 'haulani-rim' }] });
    expect(chapterOf(now)).toMatchObject({ n: 13, title: 'The Ring' });
    now = { ...now, call: { ...now.call!, town: 'highport' } };
    for (let i = 0; i < stages.length; i++) {
      expect(unread(readCard(now))).toBeUndefined();
      now = advanceStory(ok(giveRing({ ...readCard(now), hold: ringRows(now).map((r) => ({ goods: r.goods, pods: r.want })) })));
      expect(now.story!.done).toContain('13:stage-' + (i + 1));
    }
    const page = unread(now)!;
    expect(page.kind).toBe('finale');
    expect(words(finale(now).text)).toBeLessThanOrEqual(100);
    expect(finale(now).text).toContain('Norgate & Niece flies');
    const read = readCard(now);
    expect(unread(read)).toBeUndefined();
    expect(readGame(JSON.parse(JSON.stringify(read)))!.story).toEqual(read.story);
  });
  it('asks for the purse to be filled from the account, in a port and only when it is thin', () => {
    const { game } = captain();
    const thin = { ...ok(transfer(ok(buyVi(ok(register(game, 'X')))), 20_000)), purse: 300 };
    expect(companyStep(thin)).toMatchObject({ page: 'company', move: 'draw' });
    expect(ok(doCompany(thin, companyStep(thin)!)).purse).toBe(6_300);
    expect(companyStep({ ...thin, call: undefined })?.move).not.toBe('draw');
    expect(companyStep({ ...thin, purse: 5_000 })?.move).not.toBe('draw');
  });
});

describe('a ship on a line, on the charts', () => {
  it('is drawn on her leg beside the port she lies in, and between the worlds on the way out', () => {
    const { game, site } = captain();
    const hers = (stops: string[]) => ok(startLine(ok(transfer(ok(buyVi(ok(register(game, 'X')))), 20_000)), VI.id, stops.map((at) => ({ at, loads: ['makes' as const] }))));
    let near = hers(['occator', site]);
    const legs = new Set<string>();
    for (let i = 0; i < 120; i++) {
      near = { ...near, at: near.at + 0.1 * DAY };
      near = settleCompany(near);
      expect(lanesOf(near)).toEqual([]);
      for (const c of beltField(near, 'ceres')!.craft) {
        expect(c).toMatchObject({ name: VI.name, haul: 'line/' + VI.id });
        expect(haulAlong(c, near.at)!.share).toBeGreaterThanOrEqual(0);
        legs.add(c.leg!);
      }
    }
    expect([...legs].sort()).toEqual(['in', 'out']);
    let far = hers([site, 'highport']);
    far = settleCompany({ ...far, at: far.at + 12 * DAY });
    expect(lanesOf(far)).toEqual([expect.objectContaining({ id: VI.id, from: 'ceres', to: 'earth', full: true })]);
    expect(beltField(far, 'ceres')!.craft).toEqual([]);
  });
});
