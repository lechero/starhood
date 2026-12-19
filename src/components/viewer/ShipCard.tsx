import { onSettled } from 'solid-js';
import { registry } from '~/lib/flight/registry';
import type { Design } from '~/lib/flight/shipyard';
import { Portrait } from '../economy/Portrait';
import { ShipSpecs } from '../economy/ShipSpecs';
import { Glyph } from '../ui/icons';
import '../economy/economy.css';

export function ShipCard(props: { name: string; design: Design; colour: string; fuel: number; close: () => void }) {
  let dialog!: HTMLDialogElement;
  const spec = () => registry[props.design.hull];
  onSettled(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  return (
    <dialog
      ref={(el) => (dialog = el)}
      aria-label="Ship information card"
      class="ship-card-dialog"
      onCancel={() => props.close()}
    >
      <section class="vessel-feature">
        <Portrait
          title={props.name}
          operator={props.design.module + ' · ' + props.design.battery}
          design={props.design}
          tint={props.colour}
        />
        <div class="ship-bio" style={{ '--paint': props.colour }}>
          <div>
            <span class="economy-overline">
              {props.design.hull} · {spec().assignment}
            </span>
            <p>{spec().description}</p>
          </div>
        </div>
      </section>
      <div class="ship-data">
        <ShipSpecs hull={props.design.hull} fit={props.design} load={0} fuel={props.fuel} />
      </div>
      <button type="button" class="card-dismiss" aria-label="Close ship card" onClick={() => props.close()}>
        <Glyph name="close" />
      </button>
    </dialog>
  );
}
