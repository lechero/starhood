import type { PlanAsk, PlanSaid } from '~/lib/uncharted/company-plan.worker';
import { forecast, type Forecast } from '~/lib/uncharted/company-plans';
import type { Stop } from '~/lib/uncharted/company-types';
import type { Game } from '~/lib/uncharted/types';

// What a line would bring in, reckoned beside the page so that no press waits
// for it. Where there is no worker it is done here, one loop between two
// pictures.

interface Job extends PlanAsk { said: (Forecast | undefined)[]; left: number; done: (said: Forecast[]) => void }
type Beside = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;
const beside = (): Beside => new Worker(new URL('../../lib/uncharted/company-plan.worker.ts', import.meta.url), { type: 'module' });

export function createPlanner(open: () => Beside = beside, later: (next: () => void) => void = (next) => { setTimeout(next, 16); }) {
  let worker: Beside | undefined, alone = false, asked = 0;
  let job: Job | undefined;
  function take(ask: number, i: number, said: Forecast) {
    if (!job || job.ask !== ask || job.said[i]) return;
    job.said[i] = said;
    if (--job.left) return;
    const { done, said: all } = job;
    job = undefined;
    done(all as Forecast[]);
  }
  /** Here on the page, as long as nobody asks something else. */
  function step(mine: Job) {
    if (job !== mine) return;
    const i = mine.said.findIndex((said) => !said);
    take(mine.ask, i, forecast(mine.game, mine.ship, mine.lists[i]));
    later(() => step(mine));
  }
  function fail() {
    alone = true;
    worker?.terminate();
    worker = undefined;
    if (job) step(job);
  }
  return {
    /** Reckon these loops for a ship. A new question ends the one before it, which is then never answered. */
    reckon(game: Game, ship: string, lists: Stop[][], done: (said: Forecast[]) => void) {
      const mine: Job = (job = { ask: ++asked, game, ship, lists, said: lists.map(() => undefined), left: lists.length, done });
      if (!lists.length) {
        job = undefined;
        return done([]);
      }
      if (alone) return later(() => step(mine));
      try {
        if (!worker) {
          worker = open();
          worker.onmessage = ({ data }: MessageEvent<PlanSaid>) => take(data.ask, data.i, data.said);
          worker.onerror = fail;
        }
        worker.postMessage({ ask: mine.ask, game, ship, lists } satisfies PlanAsk);
      } catch {
        fail();
      }
    },
    stop() {
      job = undefined;
      worker?.terminate();
      worker = undefined;
    },
  };
}
