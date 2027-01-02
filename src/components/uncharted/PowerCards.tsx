import { For, Show, createMemo } from 'solid-js';
import { owners, type OwnerId } from '~/lib/uncharted/owners';
import { freightOf } from '~/lib/uncharted/port-kit';
import { envoyPicture, movesSay, powerSheet, powerView } from '~/lib/uncharted/powers-views';
import type { Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { Seal } from './Seal';
import './company.css';
import './powers.css';

/** The head of somebody who speaks for a power or runs a house, on the colour of their flag. */
export function EnvoyHead(props: { id: string; ink: string; size?: number }) {
  return <i class="uc-envoy-head" style={{ '--flag': props.ink, '--size': (props.size ?? 54) + 'px' }}><img src={envoyPicture(props.id, true)} alt="" width="200" height="200" loading="lazy" /></i>;
}
/** The whole of them before their flag, and what they have to say. */
export function EnvoyBand(props: { id: string; name: string; role: string; ink: string; says: string; seal?: OwnerId }) {
  return (
    <div class="uc-envoy" style={{ '--flag': props.ink }}>
      <Show when={props.seal}>{(id) => <Seal owner={owners[id()]} />}</Show>
      <img src={envoyPicture(props.id)} alt={props.name + ', ' + props.role.toLowerCase()} loading="lazy" />
      <div><strong>{props.name}</strong><small>{props.role}</small><p>“{props.says}”</p></div>
    </div>
  );
}

/** Who a power is: what anybody can read, from the first day on. */
export function PowerFacts(props: { id: OwnerId }) {
  const sheet = createMemo(() => powerSheet(props.id));
  return (
    <>
      <p class="uc-power-is">{sheet().is}</p>
      <dl class="uc-co-facts uc-power-facts">
        <div><dt>Lives on</dt><dd>{sheet().livesOn}</dd></div>
        <div><dt>Where</dt><dd>{sheet().where}</dd></div>
        <div data-wide><dt>Short of</dt><dd><ul><For each={sheet().short}>{(row) => <li><img src={freightOf(row.goods).small} alt="" />{row.name}</li>}</For></ul></dd></div>
        <div><dt>Gets on with</dt><dd>{sheet().friends}</dd></div>
        <Show when={sheet().foe}>{(foe) => <div><dt>Does not get on with</dt><dd>{foe()}</dd></div>}</Show>
        <Show when={sheet().ground}>{(ground) => <div data-wide><dt>Calls its own</dt><dd>{ground()}</dd></div>}</Show>
      </dl>
    </>
  );
}

/** What it thinks of our company, why, and what that is worth. */
export function PowerStanding(props: { id: OwnerId; game: Game }) {
  const view = createMemo(() => powerView(props.game, props.id));
  const ink = () => owners[props.id].ink;
  return (
    <section class="uc-power-standing" style={{ '--flag': ink() }}>
      <div class="uc-power-scale" role="meter" aria-label="What it thinks of us" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={view().value} aria-valuetext={view().tier + ', ' + view().value}>
        <p><b>{view().tier}</b><span>{view().next}</span></p>
        <div><i data-sign={view().value < 0 ? 'out' : 'in'} style={{ left: Math.min(50, 50 + view().value / 2) + '%', width: Math.abs(view().value) / 2 + '%' }} /><u style={{ left: '62.5%' }} /><u style={{ left: '80%' }} /></div>
      </div>
      <Show when={view().cold}>{(cold) => <p data-warn>{cold()}</p>}</Show>
      <ul class="uc-power-gives" aria-label="What it does for a company it likes">
        <For each={view().gives} keyed={false}>{(row) =>
          <li data-on={row().on}><i aria-hidden="true">{row().on ? '✓' : row().at}</i><span>{row().say}<small>{row().on ? 'Ours' : row().at === 25 ? 'When it trusts us' : 'For a partner'}</small></span></li>
        }</For>
      </ul>
      <Show when={view().why.length} fallback={<p class="uc-hint">{movesSay(props.id)}</p>}>
        <ol class="uc-power-why" aria-label="Why">
          <For each={view().why} keyed={false}>{(row) => <li><b data-sign={row().sign}>{row().by}</b><span>{row().text}</span><small>{row().when}</small></li>}</For>
        </ol>
        <p class="uc-hint">{movesSay(props.id)}</p>
      </Show>
    </section>
  );
}

/** A word about what two of them are quarrelling over. */
export function QuarrelNote(props: { text: string }) {
  return <p class="uc-quarrel"><Icon name="powers" size={20} /><span>{props.text}</span></p>;
}
