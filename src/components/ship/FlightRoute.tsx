import { useLocation } from '@solidjs/router';
import { Loading, Show, createSignal, lazy, onSettled } from 'solid-js';
import { ShipDeck } from './ShipDeck';
import { desks } from './desks';
import { FleetDesks } from './later-desks';

const Commission = lazy(() => import('../living/LivingSol').then(m => ({ default: m.LivingSol })));

// The loan belongs to the career. Never start a second ShipStore, even
// briefly while loading the commission or checking a signed-in session.
export function FlightRoute(props: { admiral?: boolean }) {
  const location = useLocation();
  const [ready, setReady] = createSignal(false);
  onSettled(() => { setReady(true); });
  return (
    <Show when={new URLSearchParams(location.search).get('career') === '1'}
      fallback={<FleetDesks value={desks}><ShipDeck unified={props.admiral} admiral={props.admiral} /></FleetDesks>}>
      <Show when={ready()}>
        <Loading fallback={<main class="sh-viewer">Opening Living Sol…</main>}>
          <Commission commissioned />
        </Loading>
      </Show>
    </Show>
  );
}
