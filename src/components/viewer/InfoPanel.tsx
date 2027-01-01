import { For, Show, createMemo } from 'solid-js';

import { AU_KM, PC_AU } from '~/lib/astro/constants';
import { formatAngle, formatDistance, formatLightTime, formatMass, formatNumber, formatParsecs, formatPeriod } from '~/lib/astro/format';
import { inclination, orbitBasis, orbitNormal, spinAxis } from '~/lib/astro/frames';
import { planetMap } from '~/lib/astro/planet-map';
import { elementsAt, periodDays } from '~/lib/astro/kepler';
import type { Body, StarSystem } from '~/lib/astro/types';

import { TargetFacts } from './TargetFacts';

const KIND: Record<Body['kind'], string> = {
  star: 'Star',
  planet: 'Planet',
  'dwarf-planet': 'Dwarf planet',
  moon: 'Moon',
  comet: 'Comet',
  lagrange: 'Lagrange point',
};

/** Facts about the body in focus, with a plain statement of what is measured and what is not. */
export function InfoPanel(props: {
  system: StarSystem;
  focusId: string;
  lightTime: boolean;
  jd?: number;
  parentAu?: number;
  /** The body this one is measured to, and whether the next pick chooses it. */
  aimId: string | null;
  aiming: boolean;
  onAiming: (on: boolean) => void;
  onClearAim: () => void;
  onSwapAim: () => void;
}) {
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
      const el = elementsAt(o, props.jd ?? o.epochJd);
      out.push(['Semi-major axis', formatDistance(el.a, props.lightTime)]);
      out.push(['Period', formatPeriod(periodDays(o))]);
      out.push(['Eccentricity', formatNumber(el.e)]);
      if (props.system.id === 'sol') {
        const host = parent();
        const axis = spinAxis(host?.poleRaDec, host?.rotationHours);
        const normal = orbitNormal(el, orbitBasis(o.plane, axis));
        out.push(['Orbit to ecliptic', formatAngle(inclination(normal, [0, 0, 1]))]);
        if (b.kind === 'moon' && host?.poleRaDec) {
          out.push([`To ${host.name}’s equator`, formatAngle(inclination(normal, axis))]);
        }
        if (b.kind !== 'moon' && b.poleRaDec) {
          out.push(['Axial tilt', formatAngle(inclination(normal, spinAxis(b.poleRaDec, b.rotationHours)))]);
        }
      } else if (!b.estimated?.includes('orbital plane')) {
        out.push(['Inclination', formatAngle(o.i)]);
      }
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
    const estimated = b.estimated?.length ? `Estimates include ${b.estimated.join(', ')}.` : '';
    const phase = b.orbit?.quality === 'phase-illustrative' ? 'Position along the orbit is illustrative.' : '';
    return [estimated, phase].filter(Boolean).join(' ');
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
            <For each={rows()} keyed={(row) => row[0]}>
              {(row) => (
                <>
                  <dt class="text-subtle">{row()[0]}</dt>
                  <dd class="tabular text-right text-fg">{row()[1]}</dd>
                </>
              )}
            </For>
          </dl>

          <TargetFacts
            system={props.system}
            from={b()}
            aimId={props.aimId}
            aiming={props.aiming}
            jd={props.jd}
            lightTime={props.lightTime}
            onAiming={props.onAiming}
            onClear={props.onClearAim}
            onSwap={props.onSwapAim}
          />

          <Show when={b().note}>
            <p class="mt-2.5 text-[11px] leading-snug text-muted">{b().note}</p>
          </Show>
          <Show when={b().parentId === null && props.system.note}>
            <p class="mt-2.5 text-[11px] leading-snug text-muted">{props.system.note}</p>
          </Show>
          <Show when={caveat()}>
            <p class="mt-2.5 border-l-2 border-warn/60 pl-2 text-[11px] leading-snug text-muted">{caveat()}</p>
          </Show>
          <p class="mt-2.5 text-[10px] text-subtle">{b().orbit?.source ?? props.system.source.name}</p>
          <Show when={props.system.id === 'sol' && b().id === 'earth'}>
            <a class="text-[11px] text-accent" href="https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/"
              target="_blank" rel="noreferrer">Blue Marble · Reto Stöckli, NASA/GSFC</a>
          </Show>
          <Show when={props.system.id === 'sol' && b().id !== 'earth' && planetMap(b().id)}>
            <a class="text-[11px] text-accent" href="/worlds/credits.txt" target="_blank" rel="noreferrer">Map credits ↗</a>
          </Show>
        </section>
      )}
    </Show>
  );
}
