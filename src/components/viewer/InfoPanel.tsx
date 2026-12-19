import { For, Show, createMemo } from 'solid-js';

import { AU_KM, PC_AU } from '~/lib/astro/constants';
import { formatAngle, formatDistance, formatLightTime, formatMass, formatNumber, formatParsecs, formatPeriod } from '~/lib/astro/format';
import type { Body, StarSystem } from '~/lib/astro/types';

const KIND: Record<Body['kind'], string> = {
  star: 'Star',
  planet: 'Planet',
  'dwarf-planet': 'Dwarf planet',
  moon: 'Moon',
  comet: 'Comet',
};

/** Facts about the body in focus, with a plain statement of what is measured and what is not. */
export function InfoPanel(props: { system: StarSystem; focusId: string; lightTime: boolean; parentAu?: number }) {
  const body = createMemo(() => props.system.bodies.find((b) => b.id === props.focusId));
  const parent = createMemo(() => props.system.bodies.find((b) => b.id === body()?.parentId));

  const rows = createMemo(() => {
    const b = body();
    if (!b) return [];
    const out: [string, string][] = [];
    out.push(['Radius', props.lightTime ? formatLightTime(b.radiusKm / AU_KM) : `${formatNumber(b.radiusKm)} km`]);
    if (b.massKg) out.push(['Mass', formatMass(b.massKg)]);
    if (b.spectralType) out.push(['Spectral type', b.spectralType]);
    if (b.tempK) out.push([b.kind === 'star' ? 'Temperature' : 'Mean temperature', `${formatNumber(b.tempK)} K`]);
    const o = b.orbit;
    if (o) {
      out.push(['Semi-major axis', formatDistance(o.a, props.lightTime)]);
      out.push(['Period', formatPeriod(360 / o.n)]);
      out.push(['Eccentricity', formatNumber(o.e)]);
      out.push([
        'Inclination',
        `${formatAngle(o.i)} ${o.plane === 'parent-equator' ? `to ${parent()?.name ?? 'parent'}’s equator` : ''}`.trim(),
      ]);
    }
    if (b.rotationHours) {
      out.push(['Rotation', `${formatPeriod(Math.abs(b.rotationHours) / 24)}${b.rotationHours < 0 ? ' retrograde' : ''}`]);
    }
    if (b.parentId === null && props.system.distancePc) {
      const pc = props.system.distancePc;
      out.push(['From Sol', props.lightTime ? formatLightTime(pc * PC_AU) : formatParsecs(pc)]);
    }
    if (b.discovery?.year) {
      out.push(['Discovered', [b.discovery.year, b.discovery.method].filter(Boolean).join(' · ')]);
    }
    return out;
  });

  const caveat = createMemo(() => {
    const b = body();
    if (!b) return '';
    if (b.estimated?.length) return `Estimated, not measured: ${b.estimated.join(', ')}.`;
    if (b.orbit?.quality === 'phase-illustrative') {
      return 'Orbit size, shape, period and plane are real. Where it is along the orbit right now is illustrative.';
    }
    return '';
  });

  return (
    <Show when={body()}>
      {(b) => (
        <section class="panel pointer-events-auto w-60 p-3" aria-label="Selected body">
          <header class="flex items-baseline justify-between gap-2">
            <h2 class="truncate text-base font-semibold tracking-tight">{b().name}</h2>
            <span class="flex-none text-[11px] text-subtle">{KIND[b().kind]}</span>
          </header>
          <Show when={parent()}>{(p) => <p class="text-[11px] text-subtle">Orbits {p().name}</p>}</Show>

          <dl class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <Show when={props.lightTime && props.parentAu}>
              {(au) => (
                <>
                  <dt class="text-accent">From {parent()?.name}</dt>
                  <dd class="tabular text-right text-accent">{formatLightTime(au())}</dd>
                </>
              )}
            </Show>
            <For each={rows()}>
              {(row) => (
                <>
                  <dt class="text-subtle">{row[0]}</dt>
                  <dd class="tabular text-right text-fg">{row[1]}</dd>
                </>
              )}
            </For>
          </dl>

          <Show when={b().note}>
            <p class="mt-2.5 text-[11px] leading-snug text-muted">{b().note}</p>
          </Show>
          <Show when={b().parentId === null && props.system.note}>
            <p class="mt-2.5 text-[11px] leading-snug text-muted">{props.system.note}</p>
          </Show>
          <Show when={caveat()}>
            <p class="mt-2.5 border-l-2 border-warn/60 pl-2 text-[11px] leading-snug text-muted">{caveat()}</p>
          </Show>
          <p class="mt-2.5 text-[10px] text-subtle">{props.system.source.name}</p>
          <Show when={props.system.id === 'sol' && b().id === 'earth'}>
            <a class="text-[11px] text-accent" href="https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/"
              target="_blank" rel="noreferrer">Blue Marble · Reto Stöckli, NASA/GSFC</a>
          </Show>
        </section>
      )}
    </Show>
  );
}
