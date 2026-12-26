import { Show, createMemo, onSettled } from 'solid-js';

import { landmarkById } from '~/data/galaxy-landmarks';
import { pastAt } from '~/data/light-past';
import { universePlaceById } from '~/data/universe-places';
import type { EngineSnapshot } from '~/engine';
import { LY_AU, PC_LY } from '~/lib/astro/constants';
import { LAST_SCATTERING_MPC, MPC_LY, lightYearsAgo } from '~/lib/astro/cosmology';
import { formatBig } from '~/lib/astro/format';

const EDGE_LY = LAST_SCATTERING_MPC * MPC_LY;
/** How long the light has been on its way matters to a tenth or so, and a steadier number is easier to read. */
const ago = (years: number) => formatBig(years, years > 1.3e10 ? 3 : 2) + ' years ago';

/** How old the light is that reaches us from the edge of the view, or from the place it is centred on. */
export function LightHorizon(props: {
  snapshot: EngineSnapshot;
  centredOn: string | null;
  /** The room taken by it and the time controls below, so names can keep clear of them. */
  onBounds: (rects: DOMRect[]) => void;
}) {
  let caption!: HTMLElement;
  onSettled(() => {
    const observer = new ResizeObserver(() => {
      const own = caption.getBoundingClientRect();
      const bar = document.querySelector('.sh-time')?.getBoundingClientRect() ?? own;
      const left = Math.min(own.left, bar.left);
      const width = Math.max(own.right, bar.right) - left;
      props.onBounds([new DOMRect(left, own.top, width, Math.max(own.bottom, bar.bottom) - own.top)]);
    });
    observer.observe(caption);
    observer.observe(document.documentElement);
    return () => {
      observer.disconnect();
      props.onBounds([]);
    };
  });
  const centre = createMemo(() => {
    const id = props.snapshot.anchored ? props.centredOn : null;
    if (!id) return null;
    const far = universePlaceById(id);
    if (far) return { name: far.name, ly: far.mpc * MPC_LY };
    const landmark = landmarkById(id);
    return landmark ? { name: landmark.name, ly: landmark.pc * PC_LY } : null;
  });
  const reach = createMemo(() => props.snapshot.viewAu / LY_AU);
  const years = createMemo(() => lightYearsAgo(Math.min(EDGE_LY, centre()?.ly ?? reach())));
  const lead = createMemo(() => {
    const place = centre();
    if (place) return `Light reaching us from ${place.name} left`;
    return reach() >= EDGE_LY ? 'The oldest light we can see left' : 'Light from the edge of this view left';
  });
  return (
    <p class="sh-horizon" ref={(el) => (caption = el)}>
      <span>
        {lead()} <strong>{ago(years())}</strong>
      </span>
      <Show when={pastAt(years())}>{(past) => <small>{past()}</small>}</Show>
    </p>
  );
}
