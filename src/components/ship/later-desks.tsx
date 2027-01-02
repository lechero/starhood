import { Dynamic } from '@solidjs/web';
import { Show, createContext, createSignal, onSettled } from 'solid-js';
import type { Desks } from './desks';
import './later-desks.css';

let arrived: Desks | undefined;
const load = () => import('./desks').then(({ desks }) => (arrived = desks));

/**
 * A board that is fetched when it is first opened. It waits and fails by itself: an import that is read
 * in the page would hold back the tap that opened it, and one that failed would stop the whole deck.
 */
function later<Name extends keyof Desks>(name: Name) {
  return ((props: { close?: () => void }) => {
    const [desks, setDesks] = createSignal(arrived);
    const [lost, setLost] = createSignal(false);
    const fetch = () => {
      setLost(false);
      load().then(
        (all) => void setDesks(() => all),
        () => void setLost(true),
      );
    };
    onSettled(() => {
      if (!arrived) fetch();
    });
    return (
      <Show
        when={desks()}
        fallback={
          <div class="sd-late-desk" role="status" data-waiting={lost() ? undefined : ''}>
            {lost() ? 'This board did not arrive. Check your connection.' : 'One moment…'}
            <Show when={lost()}>
              <span>
                <button onClick={fetch}>Try again</button>
                <Show when={props.close}>
                  <button onClick={() => props.close?.()}>Close</button>
                </Show>
              </span>
            </Show>
          </div>
        }
      >
        <Dynamic component={desks()![name] as (props: object) => never} {...props} />
      </Show>
    );
  }) as unknown as Desks[Name];
}

/** The boards of a fleet, each fetched when it is first opened. */
export const laterDesks: Desks = {
  VesselCommand: later('VesselCommand'),
  BattleBridge: later('BattleBridge'),
  AdmiralOrders: later('AdmiralOrders'),
  BattleScope: later('BattleScope'),
  FighterOrders: later('FighterOrders'),
  CacView: later('CacView'),
  BattleMap: later('BattleMap'),
  SpaceOperations: later('SpaceOperations'),
  StationInspector: later('StationInspector'),
  TradeExchange: later('TradeExchange'),
  FlightOperations: later('FlightOperations'),
  WeaponsDrill: later('WeaponsDrill'),
  ShieldDrill: later('ShieldDrill'),
  SystemsConsole: later('SystemsConsole'),
  InteriorExplorer: later('InteriorExplorer'),
  OutpostExplorer: later('OutpostExplorer'),
  ContractBoard: later('ContractBoard'),
  AdmiralLocal: later('AdmiralLocal'),
  ThreatBoard: later('ThreatBoard'),
  OperationsBoard: later('OperationsBoard'),
  DamageControl: later('DamageControl'),
};

/** The boards a deck opens. A page that brings them along puts them here. */
export const FleetDesks = createContext<Desks>(laterDesks);

/** Fetches them once the page has nothing else to do, so that the first one opens at once. */
export function fetchDesks() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  const wait = setTimeout(() => void load().catch(() => {}), 8000);
  return () => clearTimeout(wait);
}
