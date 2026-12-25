import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Career } from './career';
import { ContractDesk, type ContractCommand } from './desk';
import { LivingMarket, type Report } from './market';
import type { Command } from './trading';
import { lentArrives, lentCommand, settleLoan, type LentCommand } from './lent-ship';

export type Request = { open: Career } | { until: number; command?: Command | ContractCommand | LentCommand };
/** The exchange's report, plus `notes` on what happened to the captain's jobs in this step. */
export type Settled = Omit<Report, 'handled'> & {
  handled?: (Command | ContractCommand | LentCommand)['kind'];
  notes: string[];
};
export type Response = Settled | { error: string };
let market: LivingMarket;
let desk: ContractDesk;

/**
 * When the page must ask again, in seconds of the exchange: at its next event,
 * or when the lent ship arrives or the yard is done if that is sooner. Those
 * are not the exchange's, so without this they would wait for some other ship.
 */
function nextLook(next: number, career: Career) {
  const dates = [career.loan ? lentArrives(career.loan) : null, career.yard?.done ?? null].filter((jd) => jd !== null);
  const trade = career.trade;
  if (!dates.length || !trade) return next;
  return Math.min(next, Math.max(trade.time, (Math.min(...dates) - trade.epoch) * DAY));
}

// The exchange moves the ships and the money; the desk then settles the
// captain's jobs against where the ship went, and the exchange carries on
// from the career the desk hands back.
function settle(report: Report): Settled {
  const first = desk.settle(report.career);
  // The lent ship flies on Sol's date. The desk looks once more when she
  // berths, so it sees her leave before she arrives, even on a course /ship
  // flew while this page was closed.
  const berthed = settleLoan(first.career, first.career.clock.jd);
  const settled = berthed === first.career ? first : desk.settle(berthed);
  const notes = settled === first ? first.notes : [...first.notes, ...settled.notes];
  const career = settled.career;
  const next = nextLook(report.next, career);
  if (career === report.career) return { ...report, next, notes };
  market.adopt(career);
  return { ...report, career, next, notes, save: true };
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    if ('open' in data) {
      const { trade, clock } = data.open;
      market = new LivingMarket(data.open);
      desk = new ContractDesk(data.open);
      const until = trade ? Math.max(trade.time, (clock.jd - trade.epoch) * DAY) : 0;
      self.postMessage(settle(market.advance(until)));
    } else if (data.command?.kind === 'contract') {
      const report = settle(market.advance(data.until));
      const { career, message } = desk.command(report.career, data.command);
      market.adopt(career);
      const next = nextLook(report.next, career);
      self.postMessage({ ...report, career, next, message, save: true, handled: 'contract' } satisfies Settled);
    } else if (data.command?.kind === 'lent') {
      const report = settle(market.advance(data.until));
      const sent = lentCommand(report.career, data.command);
      // The desk looks again at once: the jobs that sail with her start as she leaves.
      const { career, notes } = desk.settle(sent.career);
      market.adopt(career);
      const next = nextLook(report.next, career);
      const message = sent.message;
      self.postMessage({ ...report, career, next, notes: [...report.notes, ...notes], message, save: true, handled: 'lent' } satisfies Settled);
    } else self.postMessage(settle(market.advance(data.until, data.command)));
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not open the market.' });
  }
};
