import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';

import { FittingBench, type BenchDesk } from '~/components/fitting/FittingBench';
import { Glyph } from '~/components/ui/icons';
import { addedStrength } from '~/lib/fitting/battle';
import { partById } from '~/lib/fitting/components';
import type { Loadout } from '~/lib/fitting/hardpoints';
import { STORE, storeUsed } from '~/lib/fitting/locker';
import { priceOf, resaleOf } from '~/lib/fitting/recipes';
import { type Career, formatDays } from '~/lib/world/career';
import type { ContractCommand } from '~/lib/world/desk';
import { captainStrength, fittedTo, fittingShip, lockerOf } from '~/lib/world/refits';
import { cannotBuy, cannotSell, quoteWork, yardHold } from '~/lib/world/yard';
import './yard.css';

const credits = (n: number) => n.toLocaleString('en-US') + ' cr';

/** The fitting screen for the captain's own ship, with the yard that sells her parts. */
export function CareerYard(props: {
  career: Career;
  jd: number;
  busy: string;
  message: string;
  onCommand: (command: ContractCommand) => void;
  onClose: () => void;
}) {
  let dialog!: HTMLDialogElement;
  // The yard's own answer takes the place of what the bench said last.
  const [said, say] = createSignal<string>(() => props.message);
  const store = createMemo(() => lockerOf(props.career).parts);
  // The career is a new object many times a minute. She is the same ship.
  const ship = createMemo(() => fittingShip(props.career.ships[0]), {
    equals: (a, b) => a.id === b.id && a.hull === b.hull && a.frame.name === b.frame.name,
  });
  const order = (command: Omit<ContractCommand, 'kind'>) => {
    if (props.busy) return false;
    props.onCommand({ kind: 'contract', ...command });
    return true;
  };
  const strength = (to: Loadout) => {
    const now = captainStrength({ ...props.career, loan: undefined });
    const change = addedStrength(ship(), to) - addedStrength(ship(), fittedTo(props.career));
    const text = (n: number) => String(Math.round(n * 100) / 100);
    return [
      {
        id: 'strength',
        label: 'Strength in a raid',
        before: text(now),
        after: text(now + change),
        change: change
          ? (change > 0 ? '+' : '−') + text(Math.abs(change)) + (change > 0 ? ' stronger' : ' weaker')
          : '',
        ...(change ? { better: change > 0 } : {}),
      },
    ];
  };
  const desk = createMemo((): BenchDesk => {
    const { career } = props;
    const { yard } = career;
    return {
      ships: [],
      ship: ship(),
      choose: () => {},
      now: fittedTo(career),
      store: store(),
      known: [],
      hold: yardHold(career),
      quote: (to) => quoteWork(career, to),
      more: strength,
      fit: (to) => order({ action: 'refit', id: ship().id, to }),
      work: yard && {
        name: ship().frame.name,
        left: formatDays(Math.max(0, yard.done - props.jd)),
        stop: () => order({ action: 'stop', id: ship().id }),
      },
      buy: {
        verb: 'Buy',
        label: (part) => 'Buy · ' + credits(priceOf(part)),
        issue: (part) => cannotBuy(career, part),
        order: (part) => order({ action: 'buy', id: part }),
        done: 'ordered from the yard.',
      },
      say,
    };
  });
  onSettled(() => {
    dialog.showModal();
  });
  return (
    <dialog ref={(el) => (dialog = el)} class="lv-yard" aria-label="Parts and fitting" onClose={() => props.onClose()}>
      <header>
        <div>
          <h2>Parts and fitting</h2>
          <p role="status">{props.busy || said() || yardHold(props.career) || 'Pick a mount, then a part for it.'}</p>
        </div>
        <span class="lv-credits">{credits(props.career.credits)}</span>
        <button type="button" class="sh-icon" aria-label="Close" onClick={() => dialog.close()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <section class="lv-yard-store" aria-label="Parts in store">
        <span>
          In store · {storeUsed(store())} of {STORE} places
        </span>
        <Show when={Object.keys(store()).length} fallback={<span>No parts yet.</span>}>
          <ul>
            <For each={Object.keys(store())}>
              {(id) => (
                <li>
                  <strong>{partById(id)!.name}</strong> × {store()[id]}
                  <button
                    type="button"
                    disabled={!!props.busy || !!cannotSell(props.career, id)}
                    title={cannotSell(props.career, id) || 'The yard takes it back for half its price'}
                    onClick={() => order({ action: 'sell', id })}
                  >
                    Sell · {credits(resaleOf(id))}
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>
      <div class="lv-yard-bench">
        <FittingBench desk={desk()} />
      </div>
    </dialog>
  );
}
