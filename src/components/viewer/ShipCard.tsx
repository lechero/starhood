import { onSettled } from 'solid-js';
import { registry, isWarship } from '~/lib/flight/registry';
import type { VisibleDesign } from '~/lib/flight/ship-model';
import { Portrait } from '../economy/Portrait';
import { ShipSpecs } from '../economy/ShipSpecs';
import { Glyph } from '../ui/icons';
import '../economy/economy.css';

export function ShipCard(props: {
  name: string;
  design: VisibleDesign;
  operator?: string;
  colour: string;
  fuel: number;
  close: () => void;
}) {
  let dialog!: HTMLDialogElement;
  const spec = () => registry[props.design.hull];
  const fit = () => {
    const { hull, battery, module } = props.design;
    return isWarship(hull) && battery && module ? { hull, battery, module } : undefined;
  };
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
          operator={props.operator ?? (fit() ? props.design.module + ' · ' + props.design.battery : spec().operator)}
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
        <ShipSpecs hull={props.design.hull} fit={fit()} load={props.design.load ?? 0} fuel={props.fuel} />
      </div>
      <button type="button" class="card-dismiss" aria-label="Close ship card" onClick={() => props.close()}>
        <Glyph name="close" />
      </button>
    </dialog>
  );
}
