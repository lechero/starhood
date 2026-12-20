import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Career } from './career';
import { ContractDesk, type ContractCommand } from './desk';
import { LivingMarket, type Report } from './market';
import type { Command } from './trading';
import { settleLoan, lentCommand, type LentCommand } from './lent-ship';

export type Request = { open: Career } | { until: number; command?: Command | ContractCommand | LentCommand };
/** The exchange's report, plus `notes` on what happened to the captain's jobs in this step. */
export type Settled = Omit<Report, 'handled'> & {
  handled?: (Command | ContractCommand | LentCommand)['kind'];
  notes: string[];
};
export type Response = Settled | { error: string };
let market: LivingMarket;
let desk: ContractDesk;

// The exchange moves the ships and the money; the desk then settles the
// captain's jobs against where the ship went, and the exchange carries on
// from the career the desk hands back.
function settle(report: Report): Settled {
  const settled = desk.settle(report.career);
  const notes = settled.notes;
  // The lent ship flies on Sol's date: her arrival is settled with everything else.
  const career = settleLoan(settled.career, settled.career.clock.jd);
  if (career === report.career) return { ...report, notes };
  market.adopt(career);
  return { ...report, career, notes, save: true };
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
      self.postMessage({ ...report, career, message, save: true, handled: 'contract' } satisfies Settled);
    } else if (data.command?.kind === 'lent') {
      const report = settle(market.advance(data.until));
      const { career, message } = lentCommand(report.career, data.command);
      market.adopt(career);
      self.postMessage({ ...report, career, message, save: true, handled: 'lent' } satisfies Settled);
    } else self.postMessage(settle(market.advance(data.until, data.command)));
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not open the market.' });
  }
};
