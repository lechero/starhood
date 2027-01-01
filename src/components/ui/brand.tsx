import { For, createUniqueId } from 'solid-js';

import { MOGUL, ORBITS, STAR, VOID } from '~/components/home/logo';

// The brand as it stands over a game: small, still, and drawn from the same
// pieces as the title screen. Its looks are in the sheet of the page that
// wears it (src/components/uncharted/brand.css).

const turned = `translate(${ORBITS.middle.join(' ')}) rotate(${ORBITS.tilt})`;

/** The Δv star. Its two worlds have a twin on top of it, seen while they pass in front. */
export function BrandStar() {
  return (
    <svg class="mogul-star" viewBox="-42 -9 244 172" fill="none" aria-hidden="true">
      <g transform={turned}>
        <ellipse rx={ORBITS.outer.rx} ry={ORBITS.outer.ry} stroke={ORBITS.outer.ink} stroke-width="2.6" />
        <ellipse rx={ORBITS.inner.rx} ry={ORBITS.inner.ry} stroke={ORBITS.inner.ink} stroke-width="1.4" opacity=".55" />
        <circle class="mogul-world" r="6.2" fill={ORBITS.outer.ink} />
        <circle class="mogul-world mogul-inner" r="5" fill={ORBITS.inner.ink} />
      </g>
      <For each={Object.values(STAR)}>{(shard) => <path fill={shard.ink} d={shard.d} />}</For>
      <g transform={turned}>
        <circle class="mogul-world mogul-near" r="6.2" fill={ORBITS.outer.ink} />
        <circle class="mogul-world mogul-inner mogul-near" r="5" fill={ORBITS.inner.ink} />
      </g>
    </svg>
  );
}

/** The metal a word is cast in. Every letter of it has the same sky and the same horizon. */
export function Plate(props: { id: string; of: typeof VOID | typeof MOGUL }) {
  return (
    <linearGradient id={props.id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="66">
      <For each={props.of.plate}>{([at, ink]) => <stop offset={at} stop-color={ink} />}</For>
    </linearGradient>
  );
}

/** The drawn letters, in silver and gold. */
export function BrandName() {
  const id = createUniqueId();
  return (
    <svg class="mogul-name" viewBox="0 0 534 60" fill-rule="evenodd" role="img" aria-label="Void Mogul">
      <defs>
        <Plate id={id + 'silver'} of={VOID} />
        <Plate id={id + 'gold'} of={MOGUL} />
      </defs>
      <For each={[VOID, MOGUL]}>
        {(word) => (
          <g fill={`url(#${id}${word === VOID ? 'silver' : 'gold'}) ${word.ink}`} transform={`translate(${word.from} 1) scale(${word.scale.join(' ')})`}>
            <For each={word.letters}>{([x, d]) => <path transform={`translate(${x})`} d={d} />}</For>
          </g>
        )}
      </For>
    </svg>
  );
}

/** Star and letters together, for the way into the game. */
export function BrandLockup() {
  return (
    <span class="mogul-lockup">
      <BrandStar />
      <BrandName />
    </span>
  );
}
