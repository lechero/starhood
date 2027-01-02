import { For, Show, createMemo, createSignal, type Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import type { Site } from '~/lib/uncharted/claims';
import { moonSite } from '~/lib/uncharted/moon-sites';
import { moons } from '~/lib/uncharted/moons';
import { placeName, towns } from '~/lib/uncharted/towns';
import { goodsNames } from '~/lib/uncharted/goods';
import { aimDriver, CATCHER, driverWords } from '~/lib/uncharted/mass-driver';
import { groundFacts, MACHINE_HANDS, machinesFor, nightAt, skyDate } from '~/lib/uncharted/moon-works';
import { balance } from '~/lib/uncharted/bays';
import { many } from '~/lib/uncharted/ship-desks';
import { cr, daysOf, type Deed, type Did, type Game, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './moons.css';

/** The ground office the captain has been in since the page was opened: Pip has nothing more to say of it. */
export const [groundRead, setGroundRead] = createSignal<TownId>();

type Props = { game: Game; deed: Deed };
const days = (n: number) => daysOf(Math.max(1, Math.round(n)));

/** What the moon itself does to light and hands today. Nothing on any other ground. */
export function MoonVitals(props: Props) {
  const sky = createMemo(() => nightAt(props.deed.site, skyDate(props.game)));
  const fields = () => props.deed.gallery?.bays.some((bay) => bay.id === 'sun' && bay.ready !== undefined && bay.ready <= props.game.at);
  const hands = createMemo(() => { const b = balance(props.deed, props.game.at); return { lack: machinesFor(props.deed.site, b.hands - b.people), ...b.machines }; });
  return (
    <>
      <Show when={fields() && sky()}>{(now) => <p>{now().night ? 'It is night here for another ' + days(now().days) + ', and the mirrors stand idle.' : 'The Sun is up for another ' + days(now().days) + '.'}</p>}</Show>
      <Show when={hands().lack}><p>{hands().pods ? many(hands().pods, 'pod') + ' of work drones ' + (hands().pods > 1 ? 'do' : 'does') + ' the work of ' + hands().hands + ' people.' : 'People may not stay out here for long. A pod of work drones in store does the work of ' + MACHINE_HANDS + '.'}</p></Show>
    </>
  );
}

/** A mass driver: what it threw, what the port gives for it now, and where it is aimed. */
export function Driver(props: Props & { run: (move: (game: Game) => Did) => void }) {
  const view = createMemo(() => driverWords(props.game, props.deed));
  return (
    <Show when={view()}>{(now) =>
      <section class="uc-co-part uc-driver">
        <h4>Mass driver <span>{now().most < 1 ? 'No power to throw with' : many(Math.floor(now().most), 'pod') + ' a day at most'}</span></h4>
        <p>{now().ships ? 'It puts the ore into orbit for our own ships. They load in half the time, and lift nothing.'
          : (now().threw?.pods ? 'Yesterday it threw ' + many(now().threw!.pods, 'pod') + ', for ' + cr(now().threw!.cr) + '.' : 'It threw nothing yesterday.') +
            ' ' + (now().buys ? now().town + ' gives ' : now().town + ' has no use for it. Passing haulers give ') + cr(now().now) + ' for a pod of ' + goodsNames[now().ore].toLowerCase() + ' today' + (now().low ? ', and less with every one that comes in' : '') + '. The port keeps ' + Math.round(CATCHER * 100) + '% for catching them, and that is taken off.' + (now().ours ? ' A hold full stays here for our next ship.' : '')}</p>
        <div class="uc-driver-aim" role="group" aria-label="Where it is aimed">
          <button class="uc-co-chip" aria-pressed={now().ships ? 'false' : 'true'} onClick={() => { const { site } = props.deed; props.run((game) => aimDriver(game, site, 'port')); }}><Icon name="exchange" size={15} />Sell at {now().town}</button>
          <button class="uc-co-chip" aria-pressed={now().ships ? 'true' : 'false'} onClick={() => { const { site } = props.deed; props.run((game) => aimDriver(game, site, 'ships')); }}><Icon name="lines" size={15} />For our ships</button>
        </div>
      </section>
    }</Show>
  );
}

/** What is true of a piece of ground before one buys it, with what it costs or saves. Nothing in the belt. */
export function GroundFacts(props: { site: string }) {
  const facts = createMemo(() => groundFacts(props.site));
  return (
    <Show when={facts().length}>
      <dl class="uc-ground-facts">
        <For each={facts()}>{(fact) => <div><dt>{fact.name}</dt><dd><b>{fact.value}</b><small>{fact.note}</small></dd></div>}</For>
      </dl>
    </Show>
  );
}
/** The papers of a ground office, moon by moon, each under what one should know of it. In the belt they are one shelf. */
export function MoonGroups(props: { sites: Site[]; on: boolean; children: (some: Accessor<Site[]>) => JSX.Element }) {
  const ids = createMemo(() => [...new Set(props.sites.flatMap((site) => moonSite(site.id)?.moon ?? []))]);
  return (
    <Show when={props.on && ids().length} fallback={props.children(() => props.sites)}>
      <For each={ids()}>{(id) => {
        const some = createMemo(() => props.sites.filter((site) => moonSite(site.id)?.moon === id));
        return (
          <section class="uc-moon-group" aria-label={moons[id].name}>
            <header><h3>{moons[id].name}</h3><p>{moons[id].good} {moons[id].bad}</p></header>
            {props.children(some)}
          </section>
        );
      }}</For>
    </Show>
  );
}
/** From the street to the ground office, which has no lot of its own there. */
export function GroundDoor(props: { town: TownId; enter: () => void }) {
  return (
    <button class="uc-owner-door" data-place="claims" aria-keyshortcuts="6" onClick={() => props.enter()} style={{ '--charter': '#d3a2ff' }}>
      <Icon name="claims" size={30} />
      <span><small>Ground on the moons here</small><strong>{placeName(towns[props.town], 'claims')}</strong></span>
      <kbd>6</kbd>
      <Glyph name="right" size={18} />
    </button>
  );
}
