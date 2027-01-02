import { createMemo, createSignal } from 'solid-js';
import { deskFor, doors, fire, load, seek, showOf, tick, type BayDesk } from '~/engine/craft/bays/desk';
import { READY } from '~/engine/craft/bays/timeline';
import type { WeaponBay } from '~/engine/craft/types';

/** The bay controls of one page. A craft with other bays starts them afresh. */
export function createBayDesk(bays: () => readonly WeaponBay[], wake: () => void) {
  const [desk, set] = createSignal<BayDesk>(() => deskFor(bays()));
  const change = (next: (desk: BayDesk) => BayDesk) => {
    set(next);
    wake();
  };
  const bay = createMemo(() => bays().find(({ id }) => id === desk().bay));
  return {
    bays,
    bay,
    desk,
    show: () => (bay() ? showOf(desk()) : undefined),
    playing: () => desk().until !== undefined,
    /** The view comes up: the doors open. With less motion they are open already. */
    enter: (still: boolean) =>
      change(({ bay }) => ({ ...deskFor(bays(), bay), ...(still ? { seconds: READY } : { until: READY }) })),
    leave: () => change((d) => ({ ...d, until: undefined })),
    pick: (id: string) => change(() => ({ ...deskFor(bays(), id), until: READY })),
    load: (module: string) => change((d) => load(d, module)),
    doors: () => change(doors),
    fire: () => change(fire),
    seek: (seconds: number) => change((d) => seek(d, seconds)),
    tick: (dt: number) => change((d) => tick(d, dt)),
  };
}
export type BayDeskState = ReturnType<typeof createBayDesk>;
