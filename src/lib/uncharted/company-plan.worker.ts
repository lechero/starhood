import { forecast, type Forecast } from './company-plans';
import type { Stop } from './company-types';
import type { Game } from './types';

/** Loops to reckon for a ship, and what came of one of them. */
export interface PlanAsk { ask: number; game: Game; ship: string; lists: Stop[][] }
export interface PlanSaid { ask: number; i: number; said: Forecast }

// One forecast runs the whole company ahead on a copy: with two dozen ships
// that is some 30 ms, and a ship that asks for a line wants fifty of them.
let latest = 0;
self.onmessage = async ({ data }: MessageEvent<PlanAsk>) => {
  latest = data.ask;
  for (const [i, stops] of data.lists.entries()) {
    self.postMessage({ ask: data.ask, i, said: forecast(data.game, data.ship, stops) } satisfies PlanSaid);
    // A newer question is heard between two of them, and ends this one.
    await new Promise<void>((next) => { setTimeout(next); });
    if (latest !== data.ask) return;
  }
};
