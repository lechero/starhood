import { For, Show, createSignal } from 'solid-js';
import { buyVi, CHARTER, charterHold, COMPANY_TOWN, papersFor, register, VI, viForSale } from '~/lib/uncharted/company';
import { charterSteps } from '~/lib/uncharted/company-views';
import { HAUL } from '~/lib/uncharted/lines';
import { hullPicture } from '~/lib/uncharted/old-hulls';
import { magpie } from '~/lib/uncharted/ship';
import { cr, type Did, type Game } from '~/lib/uncharted/types';
import { CounterOrder } from './CounterTools';
import { Icon } from './icons';
import './company.css';

// What the registrar at Occator has for a captain: the company, and after that
// the old ship. The office there and the company's own desk show the same cards.

interface OfferProps { game: Game; run: (move: (game: Game) => Did) => void }

/** What a company is, what it still takes, and the line for its name once all of that is there. */
export function CharterCard(props: OfferProps) {
  const [name, setName] = createSignal('');
  return (
    <section class="uc-supply uc-co-charter">
      <header>
        <Icon name="company" size={26} />
        <div><h3>A company of our own</h3><small>Entered in the register at Occator Exchange</small></div>
      </header>
      <p>Our old ships fly lines for her, and our bases grow plants and people. She has an account of her own beside the purse, and takes orders from us wherever we are.</p>
      <ul class="uc-co-steps" aria-label="What it takes">
        <For each={charterSteps(props.game)} keyed={(step) => step.id}>{(step) =>
          <li data-done={step().done}><i aria-hidden="true"><Show when={step().done}><Icon name="paid" size={14} /></Show></i>{step().text}<span class="uc-co-told">{step().done ? ', done' : ', still to do'}</span></li>
        }</For>
      </ul>
      <Show when={!charterHold(props.game)}>
        <form class="uc-co-name" onSubmit={(event) => {
          event.preventDefault();
          const title = name();
          props.run((game) => register(game, title));
        }}>
          <label>
            <span>What shall she be called?</span>
            <input value={name()} maxlength="32" placeholder={magpie.name + ' & Company'} autocomplete="off" enterkeyhint="done" onInput={(event) => setName(event.currentTarget.value)} />
          </label>
          <button class="uc-go"><Icon name="deed" size={18} />Enter it<b>{cr(CHARTER)}</b></button>
        </form>
      </Show>
    </section>
  );
}

/** The old ore carrier, for as long as she is for sale and we are where she lies. */
export function ViCard(props: OfferProps) {
  const full = () => (props.game.oldShips?.length ?? 0) >= papersFor(props.game);
  return (
    <Show when={viForSale(props.game) && props.game.call?.town === COMPANY_TOWN}>
      <section class="uc-supply uc-co-vi">
        <img src={hullPicture('mule', 'freighter')} alt={VI.name + ', an old Mule'} />
        <header><div><h3>{VI.name}</h3><small>A Mule, fitted as a freighter · {HAUL} pods on a line</small></div></header>
        <p>She flew ore for your aunt’s mine, and she lies here with nobody to fly for. She is ready today.</p>
        <CounterOrder icon="company" label={'Buy ' + VI.name} note="Paid out of the purse" price={VI.price} purse={props.game.purse}
          off={full() ? 'We have papers for no more ships' : undefined} onOrder={() => props.run(buyVi)} />
      </section>
    </Show>
  );
}
