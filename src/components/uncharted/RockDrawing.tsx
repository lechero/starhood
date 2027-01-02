import { For, Show, createMemo } from 'solid-js';
import { baseOf } from '~/lib/uncharted/bases';
import { faceOf, groundShape } from '~/lib/uncharted/moon-look';
import { skyDate } from '~/lib/uncharted/moon-works';
import { CUT, chambers, outline, pits, rockInks, smooth, surfaceAt } from '~/lib/uncharted/rock-look';
import type { Rock } from '~/lib/uncharted/rocks';
import type { Deed, Game, RoomId } from '~/lib/uncharted/types';
import { MoonSky } from './MoonDrawing';

/** A rock from outside, as the survey saw it. */
export function RockFace(props: { rock: Rock; size?: number }) {
  // The biggest fill the frame. The smallest are still more than a dot.
  const r = () => 13 + 16 * Math.min(1, (props.rock.metres - 90) / 600);
  const ink = () => rockInks[props.rock.cls];
  return (
    <svg class="uc-rock" viewBox="0 0 64 64" width={props.size ?? 48} height={props.size ?? 48} aria-hidden="true">
      <path d={smooth(outline(props.rock, 32, 32, r(), r() * 0.78))} fill={ink().rock} stroke={ink().edge} stroke-width="1.4" />
      <For each={pits(props.rock, 32, 32, r(), r() * 0.78)}>{(pit) =>
        <circle cx={pit.x} cy={pit.y} r={pit.r} fill={ink().inside} fill-opacity=".62" stroke={ink().edge} stroke-opacity=".3" stroke-width=".7" />
      }</For>
    </svg>
  );
}

const sides = Object.keys(chambers) as Exclude<RoomId, 'shaft'>[];
/** A rock of hers cut open: the rig on top, the shaft, and the rooms off it. The ground of a moon is cut the same way, and has a sky. */
export function RockCut(props: { game: Game; deed: Deed; pick?: string }) {
  const base = createMemo(() => baseOf(props.game, props.deed)!);
  const rock = createMemo(() => faceOf(props.deed.site)!);
  const ink = () => rock().ink;
  const edge = createMemo(() => groundShape(rock().id, CUT.cx, CUT.cy, CUT.rx, CUT.ry, 34));
  const top = createMemo(() => surfaceAt(edge(), CUT.cx));
  const room = (id: RoomId) => base().rooms.find((r) => r.id === id)!;
  const rig = () => (!props.deed.outpost ? 'none' : props.deed.outpost.ready > props.game.at ? 'building' : 'stands');
  const shaft = () => room('shaft').state;
  /** How far the drill is through the room it is on. */
  const share = () => {
    const now = base().cutting;
    return now ? Math.max(0, Math.min(1, (props.game.at - now.since) / (now.ready - now.since))) : 0;
  };
  const foot = () => (shaft() === 'open' ? CUT.foot : shaft() === 'cutting' ? top() + (CUT.foot - top()) * share() : top());
  const label = () => {
    const open = base().rooms.filter((r) => r.state === 'open').map((r) => r.name.toLowerCase());
    return rock().name + ', cut open. ' + (rig() === 'none' ? 'Nothing stands on it.' : rig() === 'building' ? 'A rig is going up.' : 'A rig stands on it.') +
      (open.length ? ' Open: ' + open.join(', ') + '.' : '') + (base().cutting ? ' The drill is on the ' + base().cutting!.name.toLowerCase() + '.' : '');
  };
  return (
    <svg class="uc-cut" viewBox={'0 0 ' + CUT.w + ' ' + CUT.h} role="img" aria-label={label()}>
      <Show when={rock().moon}>{(site) => <MoonSky site={site()} jd={skyDate(props.game)} w={CUT.w} ground={top()} />}</Show>
      <path d={smooth(edge())} fill={ink().rock} stroke={ink().edge} stroke-width="1.6" />
      <path d={smooth(groundShape(rock().id, CUT.cx, CUT.cy + 1, CUT.rx - 9, CUT.ry - 8, 34))} fill={ink().inside} />
      <Show when={rock().solid} fallback={
        // Boulders with gaps between them: what a core that comes up in crumbs means.
        <For each={pits(rock(), CUT.cx, CUT.cy, CUT.rx * 1.12, CUT.ry * 1.08, 26)}>{(p) =>
          <circle cx={p.x} cy={p.y} r={p.r * 1.5} fill={ink().rock} stroke={ink().inside} stroke-width="2.2" />
        }</For>
      }>
        <rect class="uc-cut-shaft" data-state={shaft() === 'open' || shaft() === 'cutting' ? shaft() : 'free'} x={CUT.cx - 7} y={top()} width="14" height={Math.max(0, CUT.foot - top())} rx="3" />
        <Show when={foot() > top()}>
          <rect class="uc-cut-lit" x={CUT.cx - 7} y={top()} width="14" height={foot() - top()} rx="3" />
        </Show>
        <For each={sides}>{(id) => {
          const box = chambers[id];
          const left = box.x < CUT.cx;
          const state = () => room(id).state;
          const seen = () => state() === 'open' || state() === 'cutting' || !base().full;
          return (
            <Show when={seen()}>
              <g class="uc-chamber" data-state={state() === 'shut' ? 'free' : state()} data-pick={props.pick === id}>
                <path d={'M' + (left ? box.x + box.w : box.x) + ' ' + (box.y + box.h / 2) + 'H' + (left ? CUT.cx - 7 : CUT.cx + 7)} />
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="8" />
                <Show when={state() === 'cutting'}>
                  <rect class="uc-cut-lit" x={left ? box.x + box.w * (1 - share()) : box.x} y={box.y} width={box.w * share()} height={box.h} rx="8" />
                </Show>
                <text x={box.x + box.w / 2} y={box.y + box.h / 2 + 4}>{room(id).name}</text>
              </g>
            </Show>
          );
        }}</For>
      </Show>
      <g class="uc-rig" data-state={rig()} transform={'translate(' + CUT.cx + ' ' + top() + ')'}>
        <path d="M-17 3 -5-31H5L17 3M-13-8H13M-9-19H9M-13-8 9-19M13-8-9-19M0-31V2" />
        <path d="M-34 3V-9h15V3M22 3v-8h13v8" />
        <Show when={rig() === 'stands'}><circle cx="0" cy="-35" r="2.6" /></Show>
      </g>
      <text class="uc-cut-size" x="8" y="17">{rock().words}</text>
    </svg>
  );
}
