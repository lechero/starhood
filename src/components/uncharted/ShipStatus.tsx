import { Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { usedPods } from '~/lib/uncharted/goods';
import { daysAboard, rename, RENAME_FEE } from '~/lib/uncharted/harbour';
import { freeCabins } from '~/lib/uncharted/jobs';
import { magpie } from '~/lib/uncharted/ship';
import { cr, daysOf, type Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { apart } from '~/lib/uncharted/words';
import { DeckPlan, ShipPapers } from './DeckPlan';
import { Icon, Mark } from './icons';
import { tonnes, usePlay, type Ui } from './play';

export function Gauges(props: { game: Game; fuel: number }) {
  const s = createMemo(() => sheet(props.game));
  return (
    <dl class="uc-gauges">
      <div data-low={props.fuel < 1000}><dt><Icon name="fuel" size={16} /> Fuel</dt><dd>{props.fuel < 1000 ? Math.floor(props.fuel) + ' kg' : tonnes(props.fuel)}</dd><meter aria-label="Fuel" value={props.fuel} max={s().tankKg} /></div>
      <div data-low={daysAboard(props.game) < 3}><dt><Icon name="provisions" size={16} /> Stores</dt><dd>{daysOf(Math.floor(daysAboard(props.game)))}</dd><meter aria-label="Stores" value={daysAboard(props.game)} max={s().provisionsDays} /></div>
      <div data-low={props.game.hull < s().hullPoints / 2}><dt><Icon name="hull" size={16} /> Hull</dt><dd>{props.game.hull} / {s().hullPoints}</dd><meter aria-label="Hull" value={props.game.hull} max={s().hullPoints} /></div>
      <div><dt><Icon name="hold" size={16} /> Pods</dt><dd>{usedPods(props.game)} / {s().pods}</dd></div>
      <div><dt><Icon name="cabins" size={16} /> Cabins</dt><dd>{s().cabins - freeCabins(props.game)} / {s().cabins}</dd></div>
      <div><dt><Icon name="crew" size={16} /> Crew</dt><dd>{props.game.crew.length} / {s().bunks}</dd></div>
    </dl>
  );
}

/** One live ship record, whether opened aboard or at a station counter. */
export function ShipStatus(props: { deck: DeckFrame; ui: Ui }) {
  const { game, fuel, act, last } = usePlay(() => props.deck, () => props.ui);
  const [editing, setEditing] = createSignal(false);
  const [name, setName] = createSignal('');
  const [reply, setReply] = createSignal('');
  return (
    <section class="uc-record" aria-label="Ship status">
      <header>
        <Mark size={42} />
        <div><small>{magpie.class} · {magpie.registry}</small><b>{game().name}</b></div>
        <Show when={game().call}>
          <button class="uc-edit" aria-expanded={editing() ? 'true' : 'false'} onClick={() => { setEditing(!editing()); setReply(''); }}>
            <Icon name="deed" size={17} />Rename
          </button>
        </Show>
      </header>
      <Show when={editing() && game().call}>
        <form class="uc-rename" onSubmit={(event) => {
          event.preventDefault();
          if (act(g => rename(g, name()))) {
            setName('');
            setEditing(false);
          }
          const result = apart(last());
          setReply(result.figure || result.words);
        }}>
          <label>
            <span>New ship name</span>
            <input value={name()} maxlength="24" placeholder={game().name} onInput={event => setName(event.currentTarget.value)} />
          </label>
          <button class="uc-cmd" disabled={name().trim().length < 2}>
            <b>Save</b><em>{game().renamed ? cr(RENAME_FEE) : 'Free once'}</em>
          </button>
        </form>
      </Show>
      <Show when={reply() && !props.ui.ashore()}><p role="status" class="uc-told">{reply()}</p></Show>
      <Gauges game={game()} fuel={fuel()} />
      <details class="uc-reports">
        <summary>Ship’s papers · Specifications</summary>
        <ShipPapers game={game()} />
      </details>
      <DeckPlan game={game()} />
    </section>
  );
}
