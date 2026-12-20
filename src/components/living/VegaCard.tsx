import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DRIVE_SETTINGS } from '~/lib/flight/controls';
import { VEGA, VEGA_TANK_KG, type NearbyShip, type VegaLoan } from '~/lib/world/bridge';
import { NEAR_KM } from '~/lib/world/watch';
import { formatDays } from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { NAVY } from '~/lib/world/service';
import { cannotLaunch, vegaArrives, type VegaCommand } from '~/lib/world/vega';
import type { Career } from '~/lib/world/career';

/** /ship, where Vega is flown burn by burn. */
export const SHIP_PAGE = '/ship';

const tonnes = (kg: number) => (kg / 1000).toFixed(1);
/** How far, in words: alongside at one port, thousands of km nearby, millions further out. */
const howFar = (km: number) =>
  km < 1000
    ? 'alongside'
    : km < 1e6
      ? `${Math.round(km / 1000).toLocaleString('en-US')} thousand km`
      : `${(km / 1e6).toFixed(km < 1e7 ? 1 : 0)} million km`;
/** How Vega knows a contact, in words: never colour alone. */
const heard = (s: NearbyShip) => (s.seen === 'Transponder' ? 'transponder' : `${s.seen.toLowerCase()} contact`);
const whither = (s: NearbyShip) =>
  s.bound ? ` · bound for ${PORTS[s.bound.to].name}` : s.docked ? ` · at ${PORTS[s.docked].name}` : '';
/** The nearest few are listed; /ship's Tactical shows them all. */
const NEAR_LISTED = 6;

/** The frigate a navy lends its officer: where she is, and where to send her. */
export function VegaSection(props: {
  career: Career;
  loan: VegaLoan;
  jd: number;
  busy: string;
  onCommand: (command: VegaCommand) => void;
  /** The ships near her, nearest first, as /ship's Tactical lists them. */
  near: NearbyShip[];
  /** Pick a contact on the map. */
  onPick: (id: string) => void;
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
      <p class="lv-kicker">Near {VEGA}</p>
      <Show
        when={props.near.length}
        fallback={<p class="lv-note">No ship within {NEAR_KM / 1e6} million km that she can see.</p>}
      >
        <ul class="lv-near" aria-label={`Ships near ${VEGA}`}>
          <For each={props.near.slice(0, NEAR_LISTED)} keyed={(s) => s.id}>
            {(s) => (
              <li>
                <button type="button" class="lv-near-row" onClick={() => props.onPick(s().id)}>
                  <strong>{s().name}</strong>
                  <small>
                    {howFar(s().distanceKm)} · {heard(s())}
                    {whither(s())}
                  </small>
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <a class="lv-button" href={SHIP_PAGE}>
        Fly her on /ship
      </a>
    </div>
  );
}
