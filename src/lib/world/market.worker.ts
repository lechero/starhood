import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Career } from './career';
import { LivingMarket, type Report } from './market';
import type { Command } from './trading';

export type Request = { open: Career } | { until: number; command?: Command };
export type Response = Report | { error: string };
let market: LivingMarket;
self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    if ('open' in data) {
      const { trade, clock } = data.open;
      market = new LivingMarket(data.open);
      const until = trade ? Math.max(trade.time, (clock.jd - trade.epoch) * DAY) : 0;
      self.postMessage(market.advance(until));
    } else self.postMessage(market.advance(data.until, data.command));
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not open the market.' });
  }
};
