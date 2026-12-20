import { Repeat, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { Vec3 } from '~/lib/astro/kepler';
import { subtract } from '~/lib/flight/propagator';
import { norm } from '~/lib/flight/navigation';
import { speedReading } from '~/engine/ship-speed';

function VectorRow(props: { name: string; vector: Vec3; unit: string }) {
  const component = (i: number) => {
    const value = props.vector[i] * (props.unit === 'm/s' ? 1000 : 1);
    const digits = Math.abs(value).toFixed(props.unit === 'm/s' ? 2 : 3);
    return Number(digits) === 0 ? digits : (value < 0 ? '−' : '+') + digits;
  };
  return (
    <tr>
      <th scope="row">{props.name}</th>
      <Repeat count={3}>{(i) => <td>{component(i)}</td>}</Repeat>
    </tr>
  );
}

export function VelocityDetails(props: { name: string; ship: Vec3; relative: Vec3 }) {
  let dialog!: HTMLDialogElement;
  const [open, setOpen] = createSignal(false);
  const speed = () => speedReading(norm(props.relative));
  return (
    <>
      <button
        class="sp-help"
        aria-label="Show velocity math"
        aria-haspopup="dialog"
        title="Show velocity math"
        onClick={() => {
          setOpen(true);
          dialog.showModal();
        }}
      >
        <Glyph name="info" size={16} /> <span>Show math</span>
      </button>
      <dialog
        class="sp-math"
        ref={(el) => (dialog = el)}
        aria-labelledby="sp-math-title"
        onClose={() => setOpen(false)}
      >
        <header>
          <h2 id="sp-math-title">Relative velocity</h2>
          <button aria-label="Close velocity math" onClick={() => dialog.close()}>
            <Glyph name="close" />
          </button>
        </header>
        <Show when={open()}>
          <p>
            Measure both velocities relative to the Sun at the same instant. Subtract the second row from the first
            along each axis.
          </p>
          <table>
            <caption>Ecliptic coordinates · {speed().unit}</caption>
            <thead>
              <tr>
                <th scope="col">Object</th>
                <th scope="col">X</th>
                <th scope="col">Y</th>
                <th scope="col">Z</th>
              </tr>
            </thead>
            <tbody>
              <VectorRow name="Aurora" vector={props.ship} unit={speed().unit} />
              <VectorRow name={props.name} vector={subtract(props.ship, props.relative)} unit={speed().unit} />
              <VectorRow name="Relative" vector={props.relative} unit={speed().unit} />
            </tbody>
          </table>
          <strong>
            √(X² + Y² + Z²) = {speed().value} {speed().unit}
          </strong>
          <p>
            Speed is the length of the relative vector. Two ships moving at the same speed in opposite directions pass
            each other at twice that speed.
          </p>
          <p>
            <b>Net change</b> measures how much the relative vector has changed since the trip began. Gravity and the
            reference’s own motion count, even during coast.
          </p>
          <p>
            <b>Burn Δv</b> adds the velocity increments delivered by the engines. Braking spends Δv too. Turning the bow
            with the main engines off spends none in this simulation.
          </p>
        </Show>
      </dialog>
    </>
  );
}
