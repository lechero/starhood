import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DRIVE_SETTINGS } from '~/lib/flight/controls';
import { VEGA, VEGA_TANK_KG, type VegaLoan } from '~/lib/world/bridge';
import { formatDays } from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { NAVY } from '~/lib/world/service';
import { cannotLaunch, vegaArrives, type VegaCommand } from '~/lib/world/vega';
import type { Career } from '~/lib/world/career';

/** /ship, where Vega is flown burn by burn. */
export const SHIP_PAGE = '/ship';

const tonnes = (kg: number) => (kg / 1000).toFixed(1);

/** The frigate a navy lends its officer: where she is, and where to send her. */
export function VegaSection(props: {
  career: Career;
  loan: VegaLoan;
  jd: number;
  busy: string;
  onCommand: (command: VegaCommand) => void;
}) {
  const berth = () => props.loan.dockedAt;
  const [to, setTo] = createSignal<PortId | null>(null);
  const [drive, setDrive] = createSignal<number>(1);
  const [coast, setCoast] = createSignal(false);
  const target = () => {
    const chosen = to();
    return chosen && chosen !== berth() ? chosen : PORT_IDS.find((p) => p !== berth())!;
  };
  const why = () => cannotLaunch(props.career, target(), drive());
  const left = () => {
    const arrives = vegaArrives(props.loan);
    return arrives === null ? null : Math.max(0, arrives - props.jd);
  };
  return (
    <div class="lv-vega" aria-label={VEGA}>
      <p class="lv-fit-ship">
        <strong>
          <Glyph name="rocket" size={14} /> {VEGA}
        </strong>
        <span>Frigate on loan from the {NAVY[props.loan.navy].force}</span>
      </p>
      <Show
        when={berth()}
        fallback={
          <p class="lv-note">
            Bound for {PORTS[props.loan.trip!.to].name}
            {left()! > 0 ? `, arriving in ${formatDays(left()!)}` : ', arriving'} with{' '}
            {tonnes(props.loan.arrivalFuelKg ?? 0)} t of fuel.
          </p>
        }
      >
        {(at) => (
          <>
            <p class="lv-note">
              Berthed at {PORTS[at()].name} with {tonnes(props.loan.fuelKg)} of {tonnes(VEGA_TANK_KG)} t of fuel.
            </p>
            <select
              aria-label="Vega's destination"
              class="lv-route-select"
              value={target()}
              onChange={(e) => setTo(e.currentTarget.value as PortId)}
            >
              <For each={PORT_IDS.filter((p) => p !== at())}>
                {(p) => (
                  <option value={p}>
                    {PORTS[p].name} · {PORTS[p].bodyId}
                  </option>
                )}
              </For>
            </select>
            <div class="lv-drive">
              <For each={DRIVE_SETTINGS}>
                {(n) => (
                  <button type="button" aria-pressed={drive() === n ? 'true' : 'false'} onClick={() => setDrive(n)}>
                    {n} G
                  </button>
                )}
              </For>
              <button type="button" aria-pressed={coast() ? 'true' : 'false'} onClick={() => setCoast(!coast())}>
                Long coast
              </button>
            </div>
            <div class="lv-vega-actions">
              <button
                type="button"
                class="lv-button lv-primary"
                disabled={!!why() || !!props.busy}
                title={why() || undefined}
                onClick={() =>
                  props.onCommand({ kind: 'vega', action: 'fly', to: target(), drive: drive(), longCoast: coast() })
                }
              >
                <Glyph name="rocket" size={16} /> Set out for {PORTS[target()].name}
              </button>
              <Show when={props.loan.fuelKg < VEGA_TANK_KG}>
                <button
                  type="button"
                  class="lv-button"
                  disabled={!!props.busy}
                  onClick={() => props.onCommand({ kind: 'vega', action: 'refuel' })}
                >
                  Refuel
                </button>
              </Show>
            </div>
          </>
        )}
      </Show>
      <a class="lv-button" href={SHIP_PAGE}>
        Fly her on /ship
      </a>
    </div>
  );
}
