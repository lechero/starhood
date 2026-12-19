import { Show, createMemo } from 'solid-js';

import { LY_AU } from '~/lib/astro/constants';
import { formatLightRange, formatLightTime, formatNumber } from '~/lib/astro/format';
import { stellarShells } from '~/lib/astro/stellar-shells';
import type { StarMass } from '~/lib/astro/types';

const au = (radius: number) => Number(radius.toPrecision(2)).toLocaleString('en-US');
const ly = (radius: number) => (radius / LY_AU).toLocaleString('en-US', { maximumSignificantDigits: 2 });

/** Shared by the map's centre and a selected neighbour. Values are always physical radii. */
export function ShellDetails(props: {
  id: string;
  name: string;
  stars: number;
  mass: StarMass | null;
  clouds: boolean;
  wind: boolean;
  lightTime: boolean;
}) {
  const shells = createMemo(() => stellarShells(props.id, props.mass));
  const windNote = () => {
    if (shells().windReference) return 'Solar reference. No wind model in this catalogue.';
    if (props.id === 'sol') return 'Approximate distance to the heliopause.';
    if (props.id === 'au-mic') return 'Low mass-loss model. The high scenario gives 6,140 AU.';
    if (props.id === 'gj-436') return 'Preferred wind model. An alternative gives 363 AU.';
    return 'Model estimate. The wind and surrounding gas set the boundary.';
  };
  const cloudNote = () => {
    if (props.id === 'sol') return 'Estimated extent of the Sun’s comet cloud.';
    if (props.stars > 1) return 'Solar reference for a multiple system with unknown total mass.';
    const mass = props.mass;
    if (!mass) return 'Solar reference. No reliable stellar mass available.';
    const source = mass.derived ? 'from brightness and colour' : 'from the catalogue';
    return 'Hypothetical cloud scaled by the cube root of the stellar mass (' +
      formatNumber(mass.solar, 2) + ' M☉ ' + source + ').';
  };
  return (
    <Show when={props.clouds || props.wind}>
      <div class="mt-3 border-t border-line pt-3 text-[11px] leading-snug">
        <h3 class="truncate font-medium tracking-wide text-subtle uppercase">Radii · {props.name}</h3>
        <Show when={props.clouds}>
          <div class="mt-2 flex justify-between gap-2 text-sky-300">
            <span>Oort cloud</span>
            <span class="tabular">{au(shells().innerAu)}–{au(shells().outerAu)} AU</span>
          </div>
          <div class="tabular text-right text-muted">
            {props.lightTime ? formatLightRange(shells().innerAu, shells().outerAu, 2)
              : ly(shells().innerAu) + '–' + ly(shells().outerAu) + ' ly'}
          </div>
          <p class="mt-0.5 text-subtle">{cloudNote()}</p>
        </Show>
        <Show when={props.wind}>
          <div class="mt-2 flex justify-between gap-2 text-amber-300">
            <span>{props.id === 'sol' ? 'Heliosphere' : 'Astrosphere'}</span>
            <span class="tabular">{shells().windAu} AU · {props.lightTime
              ? formatLightTime(shells().windAu) : ly(shells().windAu) + ' ly'}</span>
          </div>
          <p class="mt-0.5 text-subtle">{windNote()}</p>
        </Show>
      </div>
    </Show>
  );
}
