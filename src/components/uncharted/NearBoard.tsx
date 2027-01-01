import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { mooredAt } from '~/lib/uncharted/anchorages';
import { orbitName } from '~/lib/uncharted/captains';
import { convoyReminder, convoyTime, escort, inFormation, launching, withdrawConvoy } from '~/lib/uncharted/convoys';
import type { Door, StationScene } from '~/lib/uncharted/stations';
import { towns } from '~/lib/uncharted/towns';
import { cr, type TownId } from '~/lib/uncharted/types';
import { Arrival } from './art';
import { BoardHead } from './BoardHead';
import { LocalFleet, orbitOf } from './Bridge';
import { HailCard } from './Hails';
import { Icon } from './icons';
import { DockedHere } from './Lounge';
import { usePlay, type Ui } from './play';
import { CaptainBook } from './Reputation';
import { WayCard } from './WayStation';

/** Everything within reach: the port she lies at, who docks there, and the ships in the same orbit. */
export function NearBoard(props: { deck: DeckFrame; ui: Ui; station?: StationScene; where: string; ashore: (door?: Door) => void; plot: (to: TownId) => void }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const town = () => game().call?.town;
  const orbit = createMemo(() => orbitOf(props.deck));
  return (
    <>
      <BoardHead board="near" title={orbit() ? orbitName(orbit()!) + ' orbit' : 'Nearby'} sub={props.where} onClose={() => props.ui.setBoard(undefined)} />
      <div class="uc-scroll uc-near">
        <HailCard deck={props.deck} ui={props.ui} />
        <Show when={town()}>
          {(here) => (
            <article class="uc-portcard" style={{ '--ink': towns[here()].ink }}>
              <Arrival town={here()} />
              <div>
                <small>{props.station?.name ?? towns[here()].owner} · {towns[here()].worldName}</small>
                <b>{towns[here()].name}</b>
              </div>
              <button class="uc-go" onClick={() => props.ashore()}><Icon name="street" size={17} />Go ashore</button>
            </article>
          )}
        </Show>
        <Show when={mooredAt(game())}>{stop => <WayCard stop={stop()} onOpen={() => { props.ui.setWayPage(undefined); props.ui.setBoard('way'); }} />}</Show>
        <Show when={town() && props.station}>{here =>
          <DockedHere game={game()} station={here()} open={id => {
            props.ashore('lounge');
            props.ui.setGuest(id);
          }} />
        }</Show>
        <Show when={game().convoy}>{s =>
          <article class="uc-cover">
            <strong>{escort(s()).name} · {towns[s().to].name}</strong>
            <Show when={inFormation(game())} fallback={<>
              <p>Reserved · {convoyTime(game(), s().depart)} UTC · {cr(escort(s()).fee)} at departure</p>
              <p>{convoyReminder(game())}</p>
              <Show when={launching(s(), game().at) && town() === s().from}>
                <button class="uc-go" onClick={() => props.plot(s().to)}><Glyph name="route" size={17} />Plot convoy course</button>
              </Show>
              <button class="uc-go" data-quiet onClick={() => act(g => withdrawConvoy(g, s()))}><Glyph name="close" size={15} />Withdraw reservation</button>
            </>}>
              <p>{escort(s()).faction} · {escort(s()).lead} and {escort(s()).wing}. Leaving this course ends protection.</p>
            </Show>
          </article>
        }</Show>
        <LocalFleet open deck={props.deck} ui={props.ui} />
        <Show when={!orbit() && !game().convoy}>
          <p class="uc-hint">Nobody else flies this stretch. Ports and other ships show up here as soon as you reach an orbit.</p>
        </Show>
        <CaptainBook game={game()} deck={props.deck} ui={props.ui} />
      </div>
    </>
  );
}
