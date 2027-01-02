import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { aPart, askHere, askHours, eyeHold, leaveEye, parts, refuseAsk, takeAsk, takeHold, watched } from '~/lib/uncharted/fab-bench';
import { crateHold, CRATE_KIT, rigFrom, sendRig, setCrates } from '~/lib/uncharted/fab-crates';
import { askHold, askPrint, buyHold, buyPrint, FAVOUR, printList, stopStudy, studyDays, studyHold, studyPrint, type Print } from '~/lib/uncharted/fab-prints';
import { knows } from '~/lib/uncharted/fab-pieces';
import { kitWords } from '~/lib/uncharted/bases';
import { captainOf } from '~/lib/uncharted/captains';
import { Called } from '~/lib/uncharted/powers';
import { left, span } from '~/lib/uncharted/readings';
import { listed } from '~/lib/uncharted/partners';
import { towns } from '~/lib/uncharted/towns';
import { cr, daysOf, HOUR, type Did, type Game } from '~/lib/uncharted/types';
import { Portrait } from './art';
import { Sure } from './CompanyKeys';
import { Icon } from './icons';
import './company.css';
import './fab.css';

// What the bench does for others and for the company: the part a captain in
// port asks for, the drawings we have and can get, and what came off it and
// waits to be used. Nothing of it shows before there is a company.

type Props = { game: Game; run: (move: (game: Game) => Did) => void };

/** Somebody in port whose own bench is what broke. */
export function BenchAsk(props: Props) {
  const ask = createMemo(() => askHere(props.game));
  return (
    <Show when={ask()}>{(a) => {
      const part = () => parts[a().part], by = () => captainOf(a().by), hold = createMemo(() => takeHold(props.game, a())), busy = () => !!props.game.fab?.ask;
      return (
        <section class="uc-bench-ask" data-part="ask">
          <div class="uc-bench-who"><Portrait id={a().by} size={44} label={by()?.name} /><div><h4>{by()?.ship.name} needs {aPart(a().part)}</h4><small>{by()?.name}</small></div><strong>{cr(a().cr)}</strong></div>
          <p>{part().why}</p>
          <Show when={!busy()} fallback={<p class="uc-hint">On the bench, {left(a().ready! - props.game.at)} to go. They fetch it at the lock, if we are still here.</p>}>
            <div class="uc-fix-row">
              <button class="uc-go" disabled={!!hold()} onClick={() => props.run(takeAsk)}>Make it · {span(askHours(props.game, a()) * HOUR)}</button>
              <button class="uc-counter-action" data-quiet onClick={() => props.run(refuseAsk)}>Not today</button>
            </div>
            <p class="uc-hint">{hold() ?? part().metal + ' kg of our metal. They will remember who stayed up.'}</p>
          </Show>
        </section>
      );
    }}</Show>
  );
}

/** What came off the bench and is not used yet. */
function Kits(props: Props) {
  const eye = createMemo(() => eyeHold(props.game)), over = createMemo(() => watched(props.game).map((id) => towns[id].worldName));
  return (
    <>
      <Show when={props.game.fab?.kits?.eyes}>{(n) =>
        <div class="uc-fix"><button class="uc-counter-action" disabled={!!eye()} onClick={() => props.run(leaveEye)}><Icon name="radar" size={17} />Leave an eye here</button><small>{eye() ?? n() + ' aboard. It stays for good.'}</small></div>
      }</Show>
      <Show when={props.game.fab?.kits?.crates}>{(n) => <p class="uc-hint">{n() === 1 ? 'A rig in crates lies' : n() + ' rigs in crates lie'} in the hold, for a claim of ours. Set it down from the belt desk.</p>}</Show>
      <Show when={over().length}><p class="uc-hint">Our eyes hang over {listed(over())}.</p></Show>
    </>
  );
}

/** The five things we can learn to make: what each opens, and three ways to the drawings. */
export function Drawings(props: Props) {
  const [open, turn] = createSignal('');
  const study = () => props.game.fab?.study;
  const have = createMemo(() => printList.filter((p) => knows(props.game, p.id)).length);
  return (
    <Show when={props.game.company}>
      <section class="uc-supply uc-prints" data-part="drawings">
        <header><Icon name="deed" size={22} /><div><h3>Drawings</h3><small>{have() ? 'We have ' + have() + ' of ' + printList.length : 'Things we could learn to make'}</small></div></header>
        <Show when={study()}>{(s) =>
          <div class="uc-fix"><Sure label="Put it back together" ask="Nothing is learned by it." yes="Put it back" onYes={() => props.run(stopStudy)} /><small>{printList.find((p) => p.id === s().print)!.name} lies on the bench in pieces. {left(s().until - props.game.at)} to go.</small></div>
        }</Show>
        <Kits {...props} />
        <ul>
          <For each={printList}>{(p) =>
            <li data-have={knows(props.game, p.id)}>
              <button class="uc-print" aria-expanded={open() === p.id ? 'true' : 'false'} onClick={() => turn((now) => (now === p.id ? '' : p.id))}>
                <span><strong>{p.name}</strong><small>{p.opens}</small></span>
                <b>{knows(props.game, p.id) ? 'Ours' : cr(p.price)}</b><Glyph name="down" size={14} />
              </button>
              <Show when={open() === p.id}><Ways print={p} {...props} /></Show>
            </li>
          }</For>
        </ul>
      </section>
    </Show>
  );
}
const moves = { buy: buyPrint, ask: askPrint, study: studyPrint };
function Ways(props: Props & { print: Print }) {
  const p = () => props.print;
  const ways = createMemo(() => {
    const { id, of, price, part, eats } = props.print, { game } = props;
    return [
      { key: 'buy' as const, label: 'Buy them · ' + cr(price), hold: buyHold(game, id), note: Called(of) + ' sells them, out of the account.' },
      { key: 'ask' as const, label: 'Ask for them', hold: askHold(game, id), note: 'A favour of ' + Called(of).replace(/^The /, 'the ') + '. It costs ' + FAVOUR + ' of our standing.' },
      { key: 'study' as const, label: 'Take one apart · ' + daysOf(studyDays(game, id)), hold: studyHold(game, id), note: 'With ' + part + '. The bench makes nothing meanwhile' + (eats ? ', and the pods are gone.' : '.') },
    ];
  });
  const take = (key: keyof typeof moves) => { const { id } = props.print; props.run((g) => moves[key](g, id)); };
  return (
    <Show when={!knows(props.game, p().id)} fallback={<p class="uc-hint">{p().where}</p>}>
      <For each={ways()} keyed={(way) => way.key}>{(way) =>
        <div class="uc-fix"><button class="uc-counter-action" data-quiet={way().key !== 'buy'} disabled={!!way().hold} onClick={() => take(way().key)}>{way().label}</button><small>{way().hold ?? way().note}</small></div>
      }</For>
    </Show>
  );
}

/** A claim without a rig, once we can pack one into crates: set down the one aboard, or have a base send one. */
export function RigCrates(props: Props & { site: string }) {
  const from = createMemo(() => rigFrom(props.game, props.site)), aboard = () => !!props.game.fab?.kits?.crates, hold = createMemo(() => crateHold(props.game, props.site));
  return (
    <Show when={knows(props.game, 'crates')}>
      <Show when={aboard()}>
        <div class="uc-fix"><button class="uc-counter-action" disabled={!!hold()} onClick={() => { const { site } = props; props.run((g) => setCrates(g, site)); }}><Icon name="pod" size={17} />Set the crates down</button><small>{hold() ?? 'Four hours, and it stands.'}</small></div>
      </Show>
      <Show when={from()}>{(f) =>
        <div class="uc-fix"><button class="uc-counter-action" data-quiet={aboard()} disabled={!!f().hold} onClick={() => { const { site } = props; props.run((g) => sendRig(g, site)); }}><Icon name="bases" size={17} />Send a rig from {f().name} · {cr(f().cr)}</button><small>{f().hold ?? kitWords(CRATE_KIT) + ' out of its store, and it stands in ' + daysOf(f().days) + '.'}</small></div>
      }</Show>
    </Show>
  );
}
