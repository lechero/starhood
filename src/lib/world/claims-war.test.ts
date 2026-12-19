// Phase 6, the claims war: the campaign calendar, the fronts, the war work on
// the boards, and what the captain's part does to the fronts and the purse.
import { describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Career, newCareer } from './career';
import {
  CAMPAIGN_DAYS,
  FRONTS,
  FRONT_IDS,
  WAR_START_JD,
  WarLog,
  campaign,
  campaignAt,
  holderOf,
  nextCampaign,
} from './claims-war';
import { type Offer, cannotTake, emptyBook } from './contracts';
import { ContractDesk, VICTORY_PAY } from './desk';
import { IncidentLog } from './incidents';
import type { PortId } from './ports';
import type { TradeSave } from './trading';

const START = Date.parse('2026-12-10T00:00:00Z');
const fresh = () => newCareer(START, 'war-test');
const JD = fresh().clock.jd;
const EPOCH = JD - 30;

function docked(c: Career, port: PortId, jd: number): Career {
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [{ ...c.ships[0], dockedAt: port }],
    trade: { epoch: EPOCH, fleet: [{ trip: null }] } as unknown as TradeSave,
  };
}
function flying(c: Career, from: PortId, to: PortId, left: number, arrival: number, jd: number, drive = 2): Career {
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [{ ...c.ships[0], dockedAt: null }],
    trade: {
      epoch: EPOCH,
      fleet: [{ trip: { from, to, drive, at: (left - EPOCH) * DAY, arrival: (arrival - EPOCH) * DAY } }],
    } as unknown as TradeSave,
  };
}

describe('the campaign calendar', () => {
  it('opens on 1 December 2026 and runs campaigns of 120 days with truces between', () => {
    expect(campaign(0).open).toBe(WAR_START_JD);
    for (let k = 0; k < 12; k++) {
      const c = campaign(k);
      expect(c.close - c.open).toBe(CAMPAIGN_DAYS);
      const truce = campaign(k + 1).open - c.close;
      expect(truce).toBeGreaterThanOrEqual(60);
      expect(truce).toBeLessThanOrEqual(120);
      expect(campaignAt(c.open + 1)?.index).toBe(k);
      expect(campaignAt(c.close + 1)).toBeNull();
      expect(nextCampaign(c.close + 1).index).toBe(k + 1);
    }
    expect(campaignAt(WAR_START_JD - 1)).toBeNull();
    expect(campaign(0).name).toBe('2026–27');
  });
});

describe('the fronts', () => {
  const log = new WarLog();

  it('stay between 0 and 100 and work out the same for everyone', () => {
    const other = new WarLog();
    for (let jd = WAR_START_JD; jd < WAR_START_JD + 1500; jd += 17) {
      const h = log.holdsAt(jd);
      for (const id of FRONT_IDS) {
        expect(h[id]).toBeGreaterThanOrEqual(0);
        expect(h[id]).toBeLessThanOrEqual(100);
      }
      expect(other.holdsAt(jd)).toEqual(h);
    }
  });

  it('do not move in a truce', () => {
    const c = campaign(0);
    const truce = campaign(1).open - c.close;
    expect(log.holdsAt(c.close + 4)).toEqual(log.holdsAt(c.close + truce - 4));
  });

  it('give each side its share of wins over twenty campaigns', () => {
    const wins = { halden: 0, occator: 0, none: 0 };
    for (let k = 0; k < 20; k++) wins[log.result(k)!.side ?? 'none']++;
    expect(wins.halden).toBeGreaterThanOrEqual(5);
    expect(wins.occator).toBeGreaterThanOrEqual(5);
  });

  it('change hands, and make news while they do', () => {
    const c = campaign(0);
    const events = log.events.filter((e) => e.campaign === 0);
    expect(events[0].kind).toBe('opened');
    expect(events.at(-1)!.kind).toBe('closed');
    expect(events.some((e) => e.kind === 'taken')).toBe(true);
    const news = log.recent(c.close + 1, CAMPAIGN_DAYS + 2).filter((e) => e.campaign === 0);
    expect(news.length).toBeGreaterThan(5);
    expect(news.length).toBeLessThan(40);
  });

  it('move by exactly what the captain pushed, the step they push', () => {
    const jd = campaign(0).open + 40;
    const base = new WarLog().holdsAt(jd + 3);
    const front = FRONT_IDS.find((id) => base[id] < 85)!;
    const pushed = new WarLog([{ campaign: 0, side: 'halden', front, jd, push: 9 }]).holdsAt(jd + 3);
    expect(pushed[front] - base[front]).toBeCloseTo(9, 6);
  });

  it('name a holder only past the marks', () => {
    expect(holderOf(80)).toBe('halden');
    expect(holderOf(20)).toBe('occator');
    expect(holderOf(50)).toBeNull();
  });
});

describe('the war and the incidents', () => {
  it('runs Halden and Occator hotter while a campaign is on', () => {
    const log = new IncidentLog();
    const mean = (from: number, to: number) => {
      let sum = 0;
      let n = 0;
      for (let jd = from; jd < to; jd += 3) {
        sum += log.tension('halden', 'occator', jd);
        n++;
      }
      return sum / n;
    };
    const c = campaign(1);
    const during = mean(c.open + 20, c.close);
    const after = mean(c.close + 20, campaign(2).open);
    expect(during).toBeGreaterThan(after);
  });
});

describe('war work', () => {
  const at = (port: PortId) => new ContractDesk(docked(fresh(), port, JD)).board(port, JD);

  it('is posted by each side at its own port, and only while a campaign is on', () => {
    const halden = at('rheasilvia').filter((o) => o.kind === 'front' || o.kind === 'supply' || o.kind === 'assault');
    const occator = at('occator').filter((o) => o.kind === 'front' || o.kind === 'supply' || o.kind === 'assault');
    expect(halden.map((o) => o.kind).sort()).toEqual(['assault', 'front', 'supply']);
    expect(halden.every((o) => o.client === 'halden' && o.campaign === 0)).toBe(true);
    expect(occator.every((o) => o.client === 'occator')).toBe(true);
    expect(at('highport').some((o) => o.kind === 'front')).toBe(false);
    const truce = campaign(0).close + 10;
    const desk = new ContractDesk(docked(fresh(), 'rheasilvia', truce));
    expect(desk.board('rheasilvia', truce).some((o) => o.kind === 'front')).toBe(false);
  });

  it('keeps a captain to one side a campaign', () => {
    const career = docked(fresh(), 'occator', JD);
    const theirs = at('occator').find((o) => o.kind === 'supply')!;
    const book = { ...emptyBook(), war: { deeds: [{ campaign: 0, side: 'halden' as const, front: 'psyche' as const, jd: JD - 5, push: 4 }], paid: [] } };
    expect(cannotTake(theirs, book, career.standing, 'occator', JD)).toMatch(/knows you fight for Halden/);
    expect(cannotTake(theirs, emptyBook(), career.standing, 'occator', JD)).toBe('');
  });

  /** Sign at the side's port, fly to the front and dock there. */
  function run(offer: Offer, days: number) {
    const career = docked(fresh(), offer.port, JD);
    const desk = new ContractDesk(career);
    desk.settle(career);
    const signed = desk.command(career, { kind: 'contract', action: 'accept', id: offer.id });
    expect(signed.message).toMatch(/^Signed/);
    const away = desk.settle(flying(signed.career, offer.port, offer.to, JD + 0.1, JD + days, JD + 0.1)).career;
    return { desk, done: desk.settle(docked(away, offer.to, JD + days + 0.01)) };
  }

  it('records a push when the supplies land, and the enemy notices', () => {
    const offer = at('rheasilvia').find((o) => o.kind === 'supply')!;
    expect(offer.to).toBe(FRONTS.psyche.port);
    const { done } = run(offer, 10);
    const result = done.career.contracts!.results.at(-1)!;
    if (result.outcome === 'completed') {
      const deed = done.career.contracts!.war!.deeds.at(-1)!;
      expect(deed).toMatchObject({ campaign: 0, side: 'halden', front: 'psyche' });
      expect(deed.push).toBeGreaterThan(0);
      expect(done.career.standing.occator).toBeLessThan(fresh().standing.occator);
    } else expect(result.note).toMatch(/came out to stop you/);
  });

  it('holds a front by the day, and pays only for the days the campaign lasted', () => {
    const offer = at('rheasilvia').find((o) => o.kind === 'front')!;
    const career = docked(fresh(), offer.port, JD);
    const desk = new ContractDesk(career);
    const signed = desk.command(career, { kind: 'contract', action: 'accept', id: offer.id }).career;
    const there = offer.to === offer.port ? JD : JD + 9;
    let c = signed;
    if (offer.to !== offer.port) {
      c = desk.settle(flying(signed, offer.port, offer.to, JD + 0.1, there, JD + 0.1)).career;
      c = desk.settle(docked(c, offer.to, there + 0.01)).career;
    }
    const end = desk.settle(docked(c, offer.to, there + offer.days + 0.5)).career;
    const result = end.contracts!.results.at(-1)!;
    expect(result.outcome).toBe('completed');
    expect(result.credits).toBe(offer.pay);
    expect(end.contracts!.war!.deeds.at(-1)!.front).toBe(offer.front);
  });

  it('pays the winning side’s captains when the campaign closes', () => {
    const c = campaign(0);
    const winner = new WarLog().result(0)!.side;
    if (!winner) return;
    const deeds = [{ campaign: 0, side: winner, front: 'psyche' as const, jd: c.open + 30, push: 1 }];
    const career: Career = { ...docked(fresh(), 'occator', c.close + 2), contracts: { ...emptyBook(), war: { deeds, paid: [] } } };
    const desk = new ContractDesk(career);
    const paid = desk.settle(career).career;
    const won = new WarLog(deeds).result(0)!.side === winner;
    expect(paid.credits).toBe(career.credits + (won ? VICTORY_PAY : 0));
    expect(paid.contracts!.war!.paid).toEqual([0]);
    expect(desk.settle(paid).career.credits).toBe(paid.credits);
  });
});
