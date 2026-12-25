import { For, Show, createMemo, createSignal } from 'solid-js';
import { houses, sideNames, type House } from '~/data/black-ship/houses';
import { places } from '~/data/black-ship/places';
import { entryById } from '~/engine/encyclopedia';
import { covered, type Reading } from '~/lib/encyclopedia/page';
import { figures } from '../figures';

/** Who stands with whom: two sides, and the ones who wait between them. */
export function Houses(props: { reading: Reading; open: (id: string) => void }) {
  const [chosen, choose] = createSignal<House>(houses[0]);
  const ties = { head: 'Leads this side', vassal: 'Vassal', friend: 'Friend', none: 'Waits' } as const;
  return (
    <div class="ec-houses">
      <For each={['astor', 'waiting', 'draymor'] as const}>
        {(side) => (
          <section data-side={side} aria-label={sideNames[side]}>
            <h2>{sideNames[side]}</h2>
            <ul>
              <For each={houses.filter((h) => h.side === side && !covered(h.spoils, 'black-ship', props.reading))}>
                {(h) => (
                  <li data-tie={h.tie}>
                    <button aria-pressed={chosen() === h ? 'true' : 'false'} onClick={() => choose(h)}>
                      {h.name} <small>{ties[h.tie]}</small>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
      <p role="status">
        <b>House {chosen().name}.</b> {chosen().note}{' '}
        <Show when={chosen().page}>
          {(page) => <button onClick={() => props.open(page())}>Ships and people</button>}
        </Show>
      </p>
      <p class="ec-note">A solid line is a vassal, and a dashed one is a friend.</p>
    </div>
  );
}

/** What is near what. No source gives a distance, so none is drawn to scale. */
export function PlaceChart(props: { id: string; open: (id: string) => void }) {
  const place = createMemo(() => places.find((p) => p.id === props.id)!);
  return (
    <div class="ec-scene">
      <svg viewBox="0 0 1000 540" role="img" aria-label={'Chart of ' + place().name + ', not to scale.'}>
        <For each={place().sky.bodies}>
          {(b) => (
            <g>
              <circle cx={b.x} cy={b.y} r={b.r} fill={b.color} />
              {/* The night side. */}
              <path
                d={`M${b.x} ${b.y - b.r}A${b.r} ${b.r} 0 0 1 ${b.x} ${b.y + b.r}A${b.r * 0.55} ${b.r} 0 0 0 ${b.x} ${b.y - b.r}Z`}
                fill="#050d19"
                fill-opacity={b.r > 12 && !/star|sun|dwarf/i.test(b.label) ? 0.45 : 0}
              />
              <Show when={b.ring}>
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={b.r + 7}
                  fill="none"
                  stroke="#b7a9ff"
                  stroke-opacity=".6"
                  stroke-width="3"
                />
              </Show>
              <text x={b.x} y={b.y + b.r + 28} text-anchor="middle">
                {b.label}
              </text>
            </g>
          )}
        </For>
        <For each={place().sky.marks}>
          {(m) => (
            <g class="ec-pin">
              <path d={`M${m.x} ${m.y - 9}L${m.x + 9} ${m.y}L${m.x} ${m.y + 9}L${m.x - 9} ${m.y}Z`} />
              <text x={m.x} y={m.y - 18} text-anchor="middle">
                {m.label}
              </text>
            </g>
          )}
        </For>
      </svg>
      <div class="ec-views">
        <For each={place().sky.marks.filter((m) => m.to && entryById(m.to))}>
          {(m) => <button onClick={() => props.open(m.to!)}>{m.label}</button>}
        </For>
      </div>
      <p class="ec-note">What is near what. No source gives distances, so the chart shows none.</p>
    </div>
  );
}

/** A running bird from the side, in units of a hundredth of her height. */
const bird =
  'M8-94C2-99-7-97-9-90-10-84-8-78-9-70-11-62-20-60-30-58-44-55-58-60-72-68-62-54-50-46-38-42-30-36-20-33-9-35 3-38 8-48 7-58 5-68 1-76 3-83 6-84 9-85 12-86L27-86 13-92C12-93 10-94 8-94Z' +
  'M-14-38-8-24-16-12-10-2 4-1 4 0-14 0-21-12-13-24-22-38Z M-4-37 6-26 1-13 9-2 21-1 21 0 5 0-4-13 0-25-11-37Z';
const crest =
  'M-5-95C-14-104-22-101-27-96-20-97-15-94-9-89ZM-30-58C-52-52-70-58-88-78-80-54-60-42-36-43ZM-26-56C-46-66-62-80-70-96-72-72-52-54-30-50Z';
/** Seen from above, much larger than life. */
const bug =
  'M-20 0A20 12 0 1 0 20 0 20 12 0 1 0-20 0ZM20-5A8 7 0 1 1 20 5ZM-12-11-18-22M0-12-2-24M11-10 15-21M-12 11-18 22M0 12-2 24M11 10 15 21M27-3 36-10M27 3 36 10';
export function Animals() {
  return (
    <div class="ec-scene">
      <svg
        viewBox="0 0 640 336"
        role="img"
        aria-label="A clix’al of three meters beside a human of 1.8 meters, and a lacoa bug seen through a lens."
      >
        <path class="ec-floor" d="M20 310H620" />
        <g transform="translate(250 310) scale(2.8)">
          <path d={bird} fill="#7a6d4f" />
          <path d={crest} fill="#5fbf5a" />
          <circle cx="4" cy="-90" r="1.4" fill="#0b0f14" />
        </g>
        <g transform="translate(400 310) scale(1.68)">
          <path d={figures['tbs-human']!.path} fill="#5d7488" />
        </g>
        <g transform="translate(540 180)">
          <circle r="58" fill="#0d2134" stroke="#98c9ef" stroke-opacity=".5" stroke-width="2" />
          <path d={bug} fill="#a8703a" stroke="#a8703a" stroke-width="2.4" stroke-linecap="round" />
          <path d="M42 42 78 78" stroke="#98c9ef" stroke-opacity=".5" stroke-width="7" stroke-linecap="round" />
        </g>
        <text x="190" y="330" text-anchor="middle">
          Clix’al, 3 m
        </text>
        <text x="400" y="330" text-anchor="middle">
          Human
        </text>
        <text x="540" y="110" text-anchor="middle">
          Lacoa, enlarged
        </text>
      </svg>
      <p class="ec-note">
        The book gives the height, the temper and the green feathers. The rest of the drawing is ours.
      </p>
    </div>
  );
}
