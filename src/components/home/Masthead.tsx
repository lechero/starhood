import { For } from 'solid-js';

import { Plate } from '../ui/brand';
import { MOGUL, ORBITS, STAR, VOID } from './logo';

function Letters(props: { of: typeof VOID | typeof MOGUL; plate: string; first: number }) {
  return (
    <g
      fill={`url(#${props.plate}) ${props.of.ink}`}
      fill-rule="evenodd"
      transform={`translate(${props.of.from} 1) scale(${props.of.scale.join(' ')})`}
    >
      <For each={props.of.letters}>
        {([x, d], i) => (
          <g transform={`translate(${x})`}>
            <path class="vm-letter" style={{ '--n': `${props.first + i()}` }} d={d} />
          </g>
        )}
      </For>
    </g>
  );
}

/** The star with its two worlds. Each has a twin on top of the star, seen while it passes in front. */
export function Star(props: { id: string }) {
  return (
    <svg class="vm-star" viewBox="-42 -9 244 172" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={props.id}>
          <stop offset="0" stop-color="#FFF6E0" />
          <stop offset=".25" stop-color="#FFBE5C" stop-opacity=".55" />
          <stop offset="1" stop-color="#FFBE5C" stop-opacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(80 77) rotate(-22)">
        <ellipse
          class="vm-ring"
          pathLength="1"
          rx={ORBITS.outer.rx}
          ry={ORBITS.outer.ry}
          stroke={ORBITS.outer.ink}
          stroke-width="1.65"
          opacity="0.92"
        />
        <ellipse
          class="vm-ring vm-inner"
          pathLength="1"
          rx={ORBITS.inner.rx}
          ry={ORBITS.inner.ry}
          stroke={ORBITS.inner.ink}
          stroke-width="1"
          opacity="0.6"
        />
        <circle class="vm-world" r="4.7" fill="#FFBE5C" />
        <circle class="vm-world vm-inner" r="3.8" fill="#F5E9CE" />
      </g>
      <circle class="vm-flash" cx="80" cy="77" r="84" fill={`url(#${props.id})`} />
      <path class="vm-shard vm-top" fill={STAR.top.ink} d={STAR.top.d} />
      <path class="vm-shard vm-left" fill={STAR.left.ink} d={STAR.left.d} />
      <path class="vm-shard vm-right" fill={STAR.right.ink} d={STAR.right.d} />
      <path class="vm-shard vm-low" fill={STAR.low.ink} d={STAR.low.d} />
      <path class="vm-shard vm-mid" fill={STAR.mid.ink} d={STAR.mid.d} />
      <g transform="translate(80 77) rotate(-22)">
        <circle class="vm-world vm-near" r="4.7" fill="#FFBE5C" />
        <circle class="vm-world vm-inner vm-near" r="3.8" fill="#F5E9CE" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <h1>
      <svg viewBox="0 0 534 60" role="img" aria-label="Void Mogul">
        <defs>
          <Plate id="vm-silver" of={VOID} />
          <Plate id="vm-gold" of={MOGUL} />
        </defs>
        <Letters of={VOID} plate="vm-silver" first={0} />
        <Letters of={MOGUL} plate="vm-gold" first={4} />
      </svg>
      <span class="vm-sheen" aria-hidden="true" />
    </h1>
  );
}
