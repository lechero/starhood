import { For, Show, createMemo } from 'solid-js';
import { inStore, working } from '~/lib/uncharted/bays';
import { farmPrice, farmFee, fees, fleetSoon, askFee, portBy, pressPellets, type FarmFee } from '~/lib/uncharted/fuel-farm';
import { dateAt } from '~/lib/uncharted/readings';
import { towns } from '~/lib/uncharted/towns';
import { cr, type Deed, type Did, type Game } from '~/lib/uncharted/types';
import './fuel.css';

/** What a base does with its fuel: the price at the hose of a tank farm, and what a refinery makes. */
export function FuelBays(props: { game: Game; deed: Deed; run: (move: (game: Game) => Did) => void }) {
  const farm = createMemo(() => working(props.deed, props.game.at).some((b) => b.id === 'tankfarm'));
  const refineries = createMemo(() => (props.deed.gallery?.bays ?? []).flatMap((b, index) => (b.id === 'refinery' && b.ready !== undefined && b.ready <= props.game.at ? [{ index, press: !!b.press }] : [])));
  const fleet = createMemo(() => (farm() ? fleetSoon(props.game, props.deed.site) : undefined));
  const fee = () => farmFee(props.deed);
  return (
    <>
      <Show when={farm()}>
        <section class="uc-co-part" data-part="hose">
          <h4>The hose <span>{Math.floor(inStore(props.deed.gallery, 'propellant'))} t of propellant</span></h4>
          <div class="uc-co-chips" role="group" aria-label="What a tonne costs at our hose">
            <For each={Object.keys(fees) as FarmFee[]}>{(id) => <button class="uc-co-chip" aria-pressed={fee() === id ? 'true' : 'false'} onClick={() => { const at = props.deed.site; props.run((game) => askFee(game, at, id)); }}>{fees[id].name}</button>}</For>
          </div>
          <p class="uc-hint">{fee() === 'shut' ? fees.shut.word : 'A passing ship pays ' + cr(farmPrice(props.game, props.deed)) + ' a tonne here. ' + fees[fee()].word + ' The port is ' + towns[portBy(props.deed.site)].name + '.'}</p>
          <Show when={fleet()}>{(f) => <p class="uc-hint"><b>{f().ships} ships {f().from > props.game.at ? 'pass here from ' + dateAt(props.game, f().from) : 'are passing'} until {dateAt(props.game, f().until)}.</b> They take nine times what a quiet day takes, as long as there is any.</p>}</Show>
        </section>
      </Show>
      <For each={refineries()} keyed={false}>{(bay) =>
        <section class="uc-co-part">
          <h4>What the refinery makes</h4>
          <div class="uc-co-chips" role="group" aria-label="What the refinery makes">
            <For each={[false, true]}>{(press) => <button class="uc-co-chip" aria-pressed={bay().press === press ? 'true' : 'false'} onClick={() => { const at = props.deed.site, { index } = bay(); props.run((game) => pressPellets(game, at, index, press)); }}>{press ? 'Fuel pellets' : 'Propellant and oxygen'}</button>}</For>
          </div>
          <p class="uc-hint">{bay().press ? 'It takes heavy ice and helium-3, and gives few pods that are worth a great deal. Nobody here mines helium-3: a ship has to bring it.' : 'It takes ice, water-rich ore or methane. The oxygen is what is left over, and furnaces and crews pay for it.'}</p>
        </section>
      }</For>
    </>
  );
}
