import { For } from 'solid-js';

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

/** The drawn letters. `quiet` where the words already stand beside them for a screen reader. */
export function BrandName(props: { quiet?: boolean }) {
  return (
    <svg
      class="mogul-name"
      viewBox="0 0 534 60"
      fill-rule="evenodd"
      role={props.quiet ? undefined : 'img'}
      aria-label={props.quiet ? undefined : 'Void Mogul'}
      aria-hidden={props.quiet ? 'true' : undefined}
    >
      <For each={[VOID, MOGUL]}>
        {(word) => (
          <g fill={word.ink} transform={`translate(${word.from} 1) scale(${word.scale.join(' ')})`}>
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
