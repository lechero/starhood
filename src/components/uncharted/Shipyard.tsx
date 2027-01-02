import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { sellsParts } from '~/lib/uncharted/bases';
import { detailOf } from '~/lib/uncharted/port-kit';
import { errandName } from '~/lib/uncharted/prospecting';
import { craftKinds } from '~/lib/uncharted/ship';
import { flying } from '~/lib/uncharted/shuttle-roster';
import { placeName, towns } from '~/lib/uncharted/towns';
import { equipment, fitEquipment, fitHold, instruments, km } from '~/lib/uncharted/equipment';
import { HOUR, cr, engineIds, equipmentIds, type EngineId, type Game, type LineId, type TownId } from '~/lib/uncharted/types';
import { depts, figure, lines, offerOf, sheet, stepAt, tierOf, topOf, type Dept, type Line } from '~/lib/uncharted/upgrades';
import { lineOutlook } from '~/lib/uncharted/forecast';
import { engineCounsel, lineCounsel } from '~/lib/uncharted/engine-words';
import { dressLines, type DressLine } from '~/engine/uncharted/windfall-look';
import { buyCraft, craftOn, craftSale, fitDrill, fitEngine, needHold, repair, repairQuote, sellCraft, upgrade, workUp, DRILL_PACK } from '~/lib/uncharted/yard';
import { CounterTabs } from './CounterTabs';
import { CounterOrder, OfficeDrawing, ReturnOrder } from './CounterTools';
import { DeckPlan } from './DeckPlan';
import { EngineShelf } from './EngineShelf';
import { PartsCounter } from './PartsCounter';
import { RefitOutlook } from './RefitOutlook';
import { YardCounsel } from './YardCounsel';
import { YardModel } from './YardModel';
import { Icon, type IconName } from './icons';
import { usePlay, type Ui } from './play';
import { span } from '~/lib/uncharted/readings';

const tabs = [
  { id: 'repairs', label: 'Repairs', icon: 'hull' },
  { id: 'engines', label: 'Engines', icon: 'drive' },
  { id: 'upgrades', label: 'Upgrades', icon: 'yard' },
  { id: 'systems', label: 'Systems', icon: 'raider' },
  { id: 'craft', label: 'Craft', icon: 'wren' },
  { id: 'parts', label: 'Parts', icon: 'pod' },
] as const;
const symbols: Record<LineId, IconName> = {
  drive: 'wren', tanks: 'fuel', provisions: 'provisions', frame: 'hull', mounts: 'raider', reactor: 'settings',
  hold: 'pod', cabins: 'cabin', cradles: 'cradle', lines: 'bench', tooling: 'yard', bunker: 'decks',
  computer: 'route', cooling: 'radiators', sickbay: 'crew', arm: 'arm',
};
const departments = depts.map(name => ({ name, parts: Object.values(lines).filter(line => line.dept === name) }));
/** Nothing outside shows a line that is worn on the inside. */
const shows = (id: LineId): id is DressLine => (dressLines as readonly LineId[]).includes(id);

interface YardProps { deck: DeckFrame; ui: Ui; town: TownId; pick?: string }

export function Shipyard(props: YardProps) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [tab, setView] = createSignal<typeof tabs[number]['id']>();
  const view = () => tab() ?? (props.ui.openSystems() && yard().yard >= 2 ? 'systems' : 'repairs');
  const yard = () => towns[props.town];
  // One department of the yard at a time, and one card with a picture open in it.
  const sells = createMemo(() => departments.filter(d => yard().yard > 1 || d.name === 'Operations' || d.name === 'Engineering'));
  const [desk, setDesk] = createSignal<Dept>();
  const dept = createMemo(() => sells().find(d => d.name === desk()) ?? sells()[0]);
  const fittedOf = (parts: Line[]) => parts.reduce((n, line) => n + tierOf(game(), line.id), 0) + ' / ' + parts.reduce((n, line) => n + topOf(line), 0);
  const [seen, setSeen] = createSignal<string>();
  const look = (id: string) => setSeen(seen() === id ? undefined : id);
  // What Pip would take. Showing it opens its card and brings it into view.
  const onEngines = createMemo(() => engineCounsel(game(), props.town)), onLines = createMemo(() => lineCounsel(game(), props.town));
  let office!: HTMLDivElement;
  function show(id: string) {
    setSeen(id);
    requestAnimationFrame(() => office.querySelector('[data-refit="' + id + '"]')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }
  // Pip means a tab, or a refit by its name.
  createEffect(
    () => props.ui.aim(),
    aim => {
      if (aim === 'craft' || aim === 'repairs') setView(aim);
      else if (aim?.startsWith('parts')) setView('parts');
      else if (aim === 'engines' || engineIds.some(id => id === aim)) setView('engines');
      else if (aim && aim in lines) {
        setView('upgrades');
        setDesk(lines[aim as LineId].dept);
      }
    },
  );
  const quote = createMemo(() => repairQuote(game(), props.town));
  function mend() {
    const town = props.town;
    act(g => repair(g, town));
  }
  function fit(id: LineId) {
    const town = props.town;
    act(g => upgrade(g, town, id));
  }
  function hang(id: EngineId) {
    const town = props.town;
    act(g => fitEngine(g, town, id));
  }
  function work() {
    const town = props.town;
    act(g => workUp(g, town));
  }
  return (
    <div ref={office} class="uc-office uc-counter uc-shipyard">
      <CounterTabs label={placeName(yard(), 'yard')} tabs={tabs.filter(t => t.id === 'systems' || t.id === 'engines' ? yard().yard >= 2 : t.id === 'parts' ? sellsParts(props.town) : t.id !== 'upgrades' || yard().yard > 0)}
        active={view()} onTab={setView} ui={props.ui} />
      <Show when={view() === 'repairs'}>
        <section class="uc-supply uc-repairs" data-pick={props.pick === 'repairs'}>
          <header>
            <img src={detailOf('repairs').small} alt="" />
            <Show when={quote().worn} fallback={<div><h3>Her hull is sound</h3></div>}>
              <div><h3>Hull repairs</h3><small>{cr(quote().rate)} per point</small></div>
            </Show>
            <strong>{game().hull} / {quote().max}</strong>
          </header>
          <Show when={quote().worn}>
            <div class="uc-level" role="meter" aria-label="Hull points" aria-valuenow={game().hull}
              aria-valuemin={0} aria-valuemax={quote().max}>
              <i style={{ width: game().hull / quote().max * 100 + '%' }} />
            </div>
            <CounterOrder icon="bench" label={quote().points < quote().worn ? 'Partial repair' : 'Mend her hull'}
              off={!quote().points ? 'Not enough credits for one point.' : undefined}
              note={quote().points ? '+' + quote().points + ' hull · ' + span(quote().hours * HOUR) + ' on the slip' : undefined}
              price={quote().points ? quote().cost : undefined} onOrder={mend} />
          </Show>
        </section>
        <Show when={!yard().yard}>
          <p class="uc-counter-note">This dock repairs hulls and fits drill packs. Visit a shipyard for upgrades and new craft.</p>
        </Show>
        <OfficeDrawing title="Deck plan"><DeckPlan game={game()} /></OfficeDrawing>
      </Show>
      <Show when={view() === 'engines'}>
        <p class="uc-counter-note">One engine at a time. The yards keep the others for us.</p>
        <YardCounsel text={onEngines().text}><Show when={onEngines().pick}>{id => <button class="uc-see" onClick={() => show(id())}>Show me</button>}</Show></YardCounsel>
        <EngineShelf game={game()} town={props.town} pick={props.pick} seen={seen()} onSee={look} onFit={hang} onWork={work} />
      </Show>
      <Show when={view() === 'upgrades'}>
        <Show when={yard().yard === 1} fallback={<p class="uc-counter-note">Tier {yard().yard} shipyard</p>}><p class="uc-counter-note">This outfitter fits the first tier of Operations and Engineering.</p></Show>
        <div class="uc-depts" role="group" aria-label="Department">
          <For each={sells()} keyed={d => d.name}>{d =>
            <button aria-pressed={dept().name === d().name ? 'true' : 'false'} onClick={() => { setDesk(d().name); setSeen(undefined); }}>{d().name} <small>{fittedOf(d().parts)}</small></button>
          }</For>
        </div>
        <YardCounsel text={onLines().text}><Show when={onLines().pick}>{id => <button class="uc-see" onClick={() => { setDesk(lines[id()].dept); show(id()); }}>Show me</button>}</Show></YardCounsel>
        <div class="uc-office-grid uc-refits uc-lines">
          <For each={dept().parts} keyed={part => part.id}>{part =>
            <Refit game={game()} town={props.town} part={part()} pick={props.pick === part().id} seen={seen() === part().id} onSee={() => look(part().id)} onFit={() => fit(part().id)} />
          }</For>
        </div>
      </Show>
      <Show when={view() === 'systems'}>
        <h3 class="uc-notes-title">Current ranges · {game().name}</h3>
        <div class="uc-band-list">
          <For each={instruments(game(), game().at).bands} keyed={band => band.label}>{band =>
            <span style={{ color: band().color }}>{band().short} <b>{km(band().km)}</b></span>
          }</For>
        </div>
        <p class="uc-counter-note">Open Sensors in Orbit to operate the radar, start a sweep or launch a drone.</p>
        <div class="uc-office-grid uc-refits">
          <For each={equipmentIds}>{id => {
            const item = equipment[id];
            const hold = () => fitHold(game(), props.town, id);
            return (
              <article class="uc-office-card uc-refit" aria-label={item.name}>
                <header><Icon name={id === 'rail' || id === 'rack' ? 'raider' : 'settings'} size={23} /><strong>{item.name}</strong></header>
                <div class="uc-rating">{item.performance}</div>
                <p>{item.detail}</p>
                <Show when={!game().equipment?.[id]} fallback={<span class="uc-sound"><Icon name="paid" /> Installed</span>}>
                  <small>{span(item.hours * HOUR)} on the slip · +{item.mass} kg</small>
                  <button class="uc-counter-action" disabled={!!hold()}
                    onClick={() => act(g => fitEquipment(g, props.town, id))}>
                    <span>Fit <b>{cr(item.price)}</b></span>
                    <Show when={hold()}>{reason => <small>{reason()}</small>}</Show>
                  </button>
                </Show>
              </article>
            );
          }}</For>
        </div>
      </Show>
      <Show when={view() === 'craft'}><CraftBay {...props} /></Show>
      <Show when={view() === 'parts'}><PartsCounter {...props} /></Show>
    </div>
  );
}

function Refit(props: { game: Game; town: TownId; part: Line; pick?: boolean; seen: boolean; onSee: () => void; onFit: () => void }) {
  const offer = createMemo(() => offerOf(props.game, props.town, props.part.id));
  const hold = () => offer().hold ?? needHold(props.game, offer().late?.needs);
  const look = createMemo(() => { const next = offer().next; return next && lineOutlook(props.game, props.town, props.part.id, next); });
  const worn = () => offer().next === 4 ? props.part.late!.seen : props.part.seen[(offer().next ?? 1) - 1];
  const price = () => offer().price ?? 0;
  const missing = () => price() - props.game.purse;
  return (
    <article class="uc-office-card uc-refit" data-refit={props.part.id} data-pick={props.pick} data-seen={props.seen} aria-label={props.part.name}>
      <header><Icon name={symbols[props.part.id]} size={23} /><strong>{offer().late?.name ?? props.part.name}</strong></header>
      <div class="uc-tier-step">
        Tier {offer().tier}
        <For each={props.part.late ? [1, 2, 3, 4] : [1, 2, 3]}>{n => <i data-fitted={n <= offer().tier} data-next={n === offer().next} />}</For>
      </div>
      <div class="uc-rating">
        <Show when={offer().next} fallback={figure(props.part, stepAt(props.part, offer().tier))}>
          {offer().from} → {figure(props.part, offer().to!)}
        </Show>
      </div>
      <Show when={props.seen && offer().next && shows(props.part.id) && { line: props.part.id, tier: offer().next! }}>{part =>
        <YardModel game={props.game} part={part()} seen={worn()} />
      }</Show>
      <p>{offer().late?.word ?? props.part.word}</p>
      <Show when={look()}>{look => <RefitOutlook look={look()} price={price()} />}</Show>
      <Show when={offer().next && !offer().hold}>
        <small><Icon name="clock" size={16} /> {span(offer().hours! * HOUR)} · +{offer().addsKg} kg</small>
      </Show>
      <Show when={hold()}>{hold => <small class="uc-fit-limit"><Show when={offer().late && !offer().hold}><b>{cr(price())}</b></Show> {hold()}</small>}</Show>
      <Show when={offer().next && (shows(props.part.id) || !hold())}>
        <div class="uc-refit-acts">
          <Show when={shows(props.part.id)}>
            <button class="uc-see" aria-pressed={props.seen ? 'true' : 'false'} onClick={() => props.onSee()}><Icon name="seen" size={17} /> {props.seen ? 'Put it away' : 'See it on her'}</button>
          </Show>
          <Show when={!hold()}>
            <button class="uc-counter-action" disabled={missing() > 0} onClick={() => props.onFit()}>
              <span>Fit tier {offer().next} <b>{cr(price())}</b></span>
              <Show when={missing() > 0}><small>{cr(missing())} short</small></Show>
            </button>
          </Show>
        </div>
      </Show>
    </article>
  );
}

function CraftBay(props: YardProps) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const slots = () => sheet(game()).cradles;
  const offers = createMemo(() => craftOn(props.town, game()));
  function order(move: typeof fitDrill, index: number) {
    const town = props.town;
    act(g => move(g, town, index));
  }
  function buy(kind: Game['craft'][number]['kind']) {
    const town = props.town;
    act(g => buyCraft(g, town, kind));
  }
  return (
    <>
      <div class="uc-takings">
        <span><Icon name="cradle" /> {game().craft.length} / {slots()} cradles</span>
        <div class="uc-level"><i style={{ width: game().craft.length / slots() * 100 + '%' }} /></div>
      </div>
      <For each={game().craft} keyed={craft => craft.name}>{(craft, index) => {
        const sale = createMemo(() => craftSale(game(), props.town, index()));
        const away = () => craft().away ? 'Out at ' + errandName(craft().away!) : flying(game(), index()) ? 'In flight' : undefined;
        return (
          <section class="uc-supply uc-bay" data-pick={props.pick === 'craft' && craft().kind === 'wren' && !craft().pack}>
            <header><Icon name="wren" size={26} />
              <div><h3>{craft().name}</h3><small>{craftKinds[craft().kind].name} · {away() ?? 'In port'}</small></div>
              <Show when={craft().pack}><span class="uc-sound"><Icon name="paid" /> Drill fitted</span></Show>
            </header>
            <Show when={craft().kind === 'wren' && !craft().pack}>
              <CounterOrder icon="bench" label="Fit drill pack" note="Digs two pods per trip from a claim."
                price={DRILL_PACK} purse={game().purse} off={away()} onOrder={() => order(fitDrill, index())} />
            </Show>
            <Show when={towns[props.town].yard >= 2 && game().craft.length > 1}>
              <ReturnOrder label={'Sell ' + craft().name} note="Half the list price, including the drill pack if fitted."
                price={sale().price} off={sale().hold} onConfirm={() => order(sellCraft, index())} />
            </Show>
          </section>
        );
      }}</For>
      <Show when={offers().length}>
        <h3 class="uc-notes-title">Small craft for sale</h3>
        <For each={offers()} keyed={item => item.kind}>{item =>
          <CounterOrder icon="wren" label={'Buy a ' + item().name} note={item().word} price={item().price}
            off={game().craft.length >= slots() ? 'No free cradles' : undefined} purse={game().purse}
            onOrder={() => buy(item().kind)} />
        }</For>
      </Show>
    </>
  );
}
