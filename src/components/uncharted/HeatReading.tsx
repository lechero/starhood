import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { AU_KM } from '~/lib/astro/constants';
import { km } from '~/lib/uncharted/equipment';
import { daysAboard } from '~/lib/uncharted/harbour';
import { PATROLLED_AU } from '~/lib/uncharted/raiders';
import { cruiseBank, runQuiet, shine } from '~/lib/uncharted/hunt';
import { engineHeat, HOT } from '~/lib/uncharted/thermal';
import { daysOf, HOUR } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { usePlay, type Ui } from './play';

/** How far off a stranger can see us, on every crossing, and the standing order that makes it less. */
export function HeatReading(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, now } = usePlay(() => props.deck, () => props.ui);
  const heat = createMemo(() => engineHeat(props.deck.status().course ?? undefined, sheet(game()).drives.at(-1)!, now()));
  const reach = () => shine(game(), cruiseBank(game()), false, heat());
  const warm = () => reach() > 1.2 * shine(game(), cruiseBank(game()), false, 0);
  const cooling = createMemo(() => {
    const course = props.deck.status().course;
    const rating = sheet(game()).drives.at(-1)!;
    return !!course && heat() > HOT && engineHeat(course, rating, now() + HOUR / 6) < heat();
  });
  const state = () => game().radar ? 'Radar on' : heat() > HOT ? (cooling() ? 'Engines cooling' : 'Engines hot')
    : warm() ? 'Engines warm'
    : game().quiet ? 'Quiet · stores for ' + daysOf(Math.floor(daysAboard(game()))) : 'Radiators open';
  // Inside the patrol line nobody hunts us. A phone keeps that room for the chart.
  const patrolled = createMemo(() => {
    const course = props.deck.status().course;
    return !!course && course.samples.every(s => Math.hypot(...s.position) <= PATROLLED_AU * AU_KM);
  });
  // One raider a crossing. Once they have been, there is nobody left to hide from.
  const useful = () => game().quiet || game().raids.met >= 0;
  return (
    <aside class="uc-shine" data-over-chart aria-label="Our heat" data-hot={heat() > HOT || !!game().radar} data-quiet={!!game().quiet} data-safe={patrolled() && !game().quiet && !game().radar}>
      <Glyph name="flame" size={20} />
      <div><b>Seen from {km(Math.round(reach() / 100) * 100)}</b><small>{state()}</small></div>
      <Show when={useful()}>
        <button aria-pressed={game().quiet ? 'true' : 'false'} onClick={() => act(runQuiet)}
          title={game().quiet ? 'Back to normal running' : 'Fewer raiders find us, and the stores go a quarter faster'}>
          {game().quiet ? 'Quiet' : 'Run quiet'}
        </button>
      </Show>
    </aside>
  );
}
