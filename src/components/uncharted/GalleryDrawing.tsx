import { For, Repeat, Show, createMemo } from 'solid-js';
import { bays, levelOf } from '~/lib/uncharted/bays';
import { baseView, bayState, bayWord, cutShare, growing } from '~/lib/uncharted/company-views';
import { bayMarks, crown, CUTAWAY, groundAt, hallOf, landings, placed } from '~/lib/uncharted/gallery-look';
import { groundShape, type Face } from '~/lib/uncharted/moon-look';
import { skyDate } from '~/lib/uncharted/moon-works';
import { oreInk, pits, smooth } from '~/lib/uncharted/rock-look';
import { cutting, hasRoom, rooms } from '~/lib/uncharted/rooms';
import type { Deed, Game, RoomId } from '~/lib/uncharted/types';
import { MoonSky } from './MoonDrawing';

const { w, h, cx, shaft, foot, hall, hallTall } = CUTAWAY;
const sides = Object.keys(landings) as Exclude<RoomId, 'shaft'>[];

/** A base cut open. What runs glows, what is being cut is hatched and fills up, what waits for parts is an outline. */
export function GalleryCut(props: { game: Game; deed: Deed; rock: Face }) {
  const ink = () => props.rock.ink;
  const view = createMemo(() => baseView(props.game, props.deed));
  const ground = createMemo(() => (props.rock.moon ? groundShape(props.rock.id, cx, 150, 0, 86) : crown(props.rock)));
  const top = createMemo(() => groundAt(ground(), cx));
  const open = () => hasRoom(props.deed, 'shaft');
  const layout = createMemo(() => placed(props.deed.gallery?.bays ?? [], view().of, ground()));
  const tunnel = createMemo(() => hallOf(layout().inside));
  const rig = () => (!props.deed.outpost ? 'none' : props.deed.outpost.ready > props.game.at ? 'building' : 'stands');
  const room = (id: RoomId) => (hasRoom(props.deed, id) ? 'open' : cutting(props.deed)?.id === id ? 'cutting' : undefined);
  /** Specks of what the rock is made of, more of them further down. */
  const ore = createMemo(() => (view().ore ? pits(props.rock, cx, h - 34, 176, 62, 22) : []));
  const label = () => view().name + ', cut open. ' + (view().people ? view().people + ' people live in it. ' : '') +
    ((props.deed.gallery?.bays ?? []).map((bay) => bays[bay.id].name + ': ' + bayWord(props.deed, bay, props.game.at).toLowerCase()).join('. ') || (open() ? 'No bays yet' : 'No shaft yet')) + '.';
  return (
    <svg class="uc-cut uc-co-cut" viewBox={'0 0 ' + w + ' ' + h} role="img" aria-label={label()} data-dark={view().lightWant > view().light}>
      <defs>
        <pattern id="uc-co-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" /></pattern>
      </defs>
      <Show when={props.rock.moon}>{(site) => <MoonSky site={site()} jd={skyDate(props.game)} w={w} ground={top()} key="-in" />}</Show>
      <path d={smooth(ground())} fill={ink().inside} stroke={ink().edge} stroke-width="1.8" />
      <g fill={oreInk(view().ore ?? 'basalt')} fill-opacity=".34"><For each={ore()}>{(p) => <circle cx={p.x} cy={p.y} r={Math.max(1.2, p.r / 4)} />}</For></g>
      <Show when={open() && tunnel()}>{(way) => <rect class="uc-co-hall" x={way().from} y={hall} width={way().to - way().from} height={hallTall} rx="3" />}</Show>
      <rect class="uc-co-hall" data-state={open() ? 'open' : 'free'} x={cx - shaft} y={top()} width={2 * shaft} height={foot - top()} rx="3" />
      <For each={sides}>{(id) =>
        <Show when={room(id)}>{(state) =>
          <g class="uc-co-room" data-state={state()}>
            <rect x={landings[id].x} y={landings[id].y} width={landings[id].w} height={landings[id].h} rx="5" />
            <text x={landings[id].x + landings[id].w / 2} y={landings[id].y + 11}>{rooms[id].name}</text>
          </g>
        }</Show>
      }</For>
      <For each={layout().inside} keyed={false}>{(spot) => {
        const state = () => (spot().bay ? bayState(spot().bay!, props.game.at) : 'free');
        const share = () => (spot().bay ? cutShare(spot().bay!, props.game.at) : 0);
        const level = () => (spot().bay ? levelOf(spot().bay!, props.game.at) : 0);
        const grows = () => !!spot().bay && growing(spot().bay!, props.game.at);
        return (
          <g class="uc-co-bay" data-state={state()} data-slow={state() === 'open' && (spot().bay!.ran ?? 1) < 0.5} transform={`translate(${spot().x} ${spot().y})`}>
            <path d={spot().up ? `M${spot().w / 2 - 6} ${spot().h}v4h12v-4` : `M${spot().w / 2 - 6} 0v-4h12v4`} />
            <rect width={spot().w} height={spot().h} rx="8" />
            <Show when={state() === 'open'}><rect class="uc-co-glow" width={spot().w} height={spot().h} rx="8" /></Show>
            <Show when={state() === 'cutting'}>
              <rect class="uc-co-hatched" width={spot().w} height={spot().h} rx="8" />
              <rect class="uc-co-done" width={spot().w * share()} height={spot().h} rx="8" />
            </Show>
            <Show when={spot().id}>{(id) => <>
              <path class="uc-co-mark" d={bayMarks[id()]} transform={`translate(${spot().w / 2} 12)`} />
              <Repeat count={level() + (grows() ? 1 : 0)}>{(n) => <circle class="uc-co-size" data-grows={n >= level()} cx={spot().w - 7 - 7 * n} cy="7" r="2.3" />}</Repeat>
              <text data-long={bays[id()].name.length > 12} x={spot().w / 2} y={spot().h - 5}>{bays[id()].name}</text>
            </>}</Show>
          </g>
        );
      }}</For>
      <For each={layout().outside} keyed={false}>{(spot) =>
        <path class="uc-co-sun" data-state={bayState(spot().bay, props.game.at)} d={bayMarks.sun} transform={`translate(${spot().x} ${spot().y - 2})`} />
      }</For>
      <g class="uc-rig" data-state={rig()} transform={'translate(' + cx + ' ' + top() + ')'}>
        <path d="M-17 3 -5-31H5L17 3M-13-8H13M-9-19H9M-13-8 9-19M13-8-9-19M0-31V2" />
        <path d="M-34 3V-9h15V3M22 3v-8h13v8" />
        <Show when={rig() === 'stands'}><circle cx="0" cy="-35" r="2.6" /></Show>
      </g>
      <text class="uc-cut-size" x="9" y="18">{props.rock.words}</text>
      <text class="uc-cut-size" x={w - 9} y="18" style={{ 'text-anchor': 'end' }}>{view().taken + ' of ' + view().of + ' bays'}</text>
    </svg>
  );
}
