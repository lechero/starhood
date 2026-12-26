import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DRIVE_SETTINGS } from '~/lib/flight/controls';
import { LENT_HULL, LENT_NAME, LENT_REGISTRY, LENT_TANK_KG, type NearbyShip, type ShipLoan } from '~/lib/world/bridge';
import { NEAR_KM } from '~/lib/world/watch';
import { formatDays } from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { NAVY } from '~/lib/world/service';
import { cannotLaunch, lentArrives, type LentCommand } from '~/lib/world/lent-ship';
import { ownShipWaits } from '~/lib/world/aboard';
import type { Career } from '~/lib/world/career';

const tonnes = (kg: number) => (kg / 1000).toFixed(1);
/** How far, in words: alongside at one port, thousands of km nearby, millions further out. */
const howFar = (km: number) =>
  km < 1000
    ? 'alongside'
    : km < 1e6
      ? `${Math.round(km / 1000).toLocaleString('en-US')} thousand km`
      : `${(km / 1e6).toFixed(km < 1e7 ? 1 : 0)} million km`;
/** How the lent ship knows a contact, in words: never colour alone. */
const heard = (s: NearbyShip) => (s.seen === 'Transponder' ? 'transponder' : `${s.seen.toLowerCase()} contact`);
const whither = (s: NearbyShip) =>
  s.bound ? ` · bound for ${PORTS[s.bound.to].name}` : s.docked ? ` · at ${PORTS[s.docked].name}` : '';
/** The nearest few are listed; /ship's Tactical shows them all. */
const NEAR_LISTED = 6;

/** The ship a navy lends its officer, which they sail: where she is, and where to send her. */
export function LentSection(props: {
  career: Career;
  onBridge?: () => void;
  loan: ShipLoan;
  jd: number;
  busy: string;
  /** A port a job asked her to be plotted for. */
  plotted?: PortId | null;
  onCommand: (command: LentCommand) => void;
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
    const chosen = to() ?? props.plotted ?? null;
    return chosen && chosen !== berth() ? chosen : PORT_IDS.find((p) => p !== berth())!;
  };
  const why = () => cannotLaunch(props.career, target(), drive());
  const left = () => {
    const arrives = lentArrives(props.loan);
    return arrives === null ? null : Math.max(0, arrives - props.jd);
  };
  return (
    <div class="lv-lent" aria-label={LENT_NAME}>
      <p class="lv-fit-ship">
        <strong>
          <Glyph name="rocket" size={14} /> {LENT_NAME}
        </strong>
        <span>
          {LENT_HULL} {LENT_REGISTRY} on loan from the {NAVY[props.loan.navy].force}
        </span>
      </p>
      <p class="lv-note">You sail her, and the jobs you take ride in her. {ownShipWaits(props.career)}</p>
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
              Berthed at {PORTS[at()].name} with {tonnes(props.loan.fuelKg)} of {tonnes(LENT_TANK_KG)} t of fuel.
            </p>
            <select
              aria-label={`${LENT_NAME}'s destination`}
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
            <div class="lv-lent-actions">
              <button
                type="button"
                class="lv-button lv-primary"
                disabled={!!why() || !!props.busy}
                title={why() || undefined}
                onClick={() =>
                  props.onCommand({ kind: 'lent', action: 'fly', to: target(), drive: drive(), longCoast: coast() })
                }
              >
                <Glyph name="rocket" size={16} /> Set out for {PORTS[target()].name}
              </button>
              <Show when={props.loan.fuelKg < LENT_TANK_KG}>
                <button
                  type="button"
                  class="lv-button"
                  disabled={!!props.busy}
                  onClick={() => props.onCommand({ kind: 'lent', action: 'refuel' })}
                >
                  Refuel
                </button>
              </Show>
            </div>
          </>
        )}
      </Show>
      <p class="lv-kicker">Near {LENT_NAME}</p>
      <Show
        when={props.near.length}
        fallback={<p class="lv-note">No ship within {NEAR_KM / 1e6} million km that she can see.</p>}
      >
        <ul class="lv-near" aria-label={`Ships near ${LENT_NAME}`}>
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
      <Show when={props.onBridge}>
        <p class="lv-note">Admiral uses this career, balance and Sol clock for your commission.</p>
        <button type="button" class="lv-button" disabled={!!props.busy} onClick={() => props.onBridge!()}>
          Open {LENT_NAME} in Admiral →
        </button>
      </Show>
    </div>
  );
}
