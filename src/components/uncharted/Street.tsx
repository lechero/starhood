import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import {
  dressOf, figureCanvas, figureOf, frames, groundOf, postCanvas, postOf, solidOn, standing, type Framing, type KitFile,
} from '~/lib/uncharted/port-kit';
import { decorations } from '~/lib/uncharted/street';
import { keepers, placeName, towns } from '~/lib/uncharted/towns';
import type { Game, PlaceId, TownId } from '~/lib/uncharted/types';
import { placeLines } from '~/lib/uncharted/words';
import './street.css';

const percent = (n: number) => n + '%';
const viewport = () => ({ w: window.innerWidth, h: window.innerHeight });

/** The ink, the name and the keeper are children of the same real button.
 * Their common origin is the centre of its threshold. */
export function Street(props: {
  panel: boolean;
  town: TownId;
  game: Game;
  berth: string;
  waits: (place: PlaceId) => boolean;
  enter: (place: PlaceId) => void;
  failed: () => void;
}) {
  const [screen, setScreen] = createSignal(viewport());
  let street!: HTMLElement;
  const [available, setAvailable] = createSignal(viewport());
  const size = () => props.panel ? available() : screen();
  onSettled(() => {
    const resize = () => setScreen(viewport());
    const observer = new ResizeObserver(([{ contentRect }]) => setAvailable({ w: contentRect.width, h: contentRect.height }));
    observer.observe(street);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  });
  const framing = createMemo<Framing>(() => size().w >= size().h ? 'wide' : 'tall');
  const frame = () => frames[framing()];
  const src = (asset: KitFile) => Math.min(size().w, size().h) <= 540 || Math.max(size().w, size().h) <= 960 ? asset.small : asset.file;
  const posts = createMemo(() => standing(props.town, framing()));
  const propsOnStreet = createMemo(() => decorations(props.town, framing(), props.game, props.berth));
  const personHeight = postCanvas.adult * figureCanvas.height / (figureCanvas.height - 2 * figureCanvas.clear);
  // Cover the street until cropping would cost a name or a doorway.
  const scale = createMemo(() => {
    const { w } = size();
    const h = available().h;
    const { width, height, safe } = frame();
    return Math.min(Math.max(w / width, h / height), w * 100 / ((safe[2] - safe[0]) * width), (h - 2 * (h < 580 ? 35 : 46)) * 100 / ((safe[3] - safe[1]) * height));
  });
  return (
    <nav ref={street} class="uc-street" aria-label="Places" data-frame={framing()}>
      <div class="uc-scene" style={{ width: frame().width * scale() + 'px', height: frame().height * scale() + 'px' }}>
        <img class="uc-ground" src={src(groundOf(props.town, framing()))} alt="" onError={() => props.failed()} />
        <For each={propsOnStreet()} keyed={false}>
          {(detail) => (
            <img class="uc-prop" alt="" src={src(detail().asset)} onError={() => props.failed()}
              style={{ left: percent(detail().x), top: percent(detail().y), width: percent(detail().width) }} />
          )}
        </For>
        <For each={posts()}>
          {(post, i) => {
            const town = () => towns[props.town];
            const name = () => placeName(town(), post.place);
            const keeper = () => keepers[town().keepers[post.place] ?? 'agent'];
            const top = () => solidOn(frame(), post)[1];
            const height = () => post.y + frame().plate - top();
            return (
              <button class="uc-post" data-place={post.place} aria-keyshortcuts={String(i() + 1)}
                title={keeper().name + ' · ' + placeLines[post.place]}
                aria-label={name() + ' · ' + keeper().name + (props.waits(post.place) ? ' · Something waits here' : '')}
                onClick={() => props.enter(post.place)}
                style={{ left: percent(post.x), top: percent(top()), width: percent(frame().post * post.size), height: percent(height()) }}>
                <span class="uc-plate" style={{ height: percent(100 * frame().plate / height()) }}>
                  <span class="uc-threshold">
                    <img alt="" class="uc-building" src={src(postOf(dressOf[props.town], post.place))} onError={() => props.failed()}
                      style={{ bottom: percent(100 * postCanvas.ground / postCanvas.side - 100) }} />
                    <Show when={post.keeper}>
                      {(id) => (
                        <img alt="" class="uc-standing" src={src(figureOf(id()))} onError={() => props.failed()}
                          style={{ height: percent(100 * personHeight / postCanvas.side), left: percent(100 * (postCanvas.door + postCanvas.keeper) / postCanvas.side),
                            transform: 'translate(-50%, ' + percent(100 * figureCanvas.clear / figureCanvas.height) + ')' }} />
                      )}
                    </Show>
                  </span>
                  <span class="uc-name"><kbd>{i() + 1}</kbd><span>{name()}</span>
                    <Show when={props.waits(post.place)}><i class="uc-mark" title="Something waits here" /></Show>
                  </span>
                </span>
              </button>
            );
          }}
        </For>
      </div>
    </nav>
  );
}
