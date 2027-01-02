import { For, Show, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { useModal } from '~/components/ship/BattleCommand';
import { BattleClock, NextEvent, type createBattleControls } from '~/components/ship/VesselBattle';
import { CallLine } from './CallLine';
import { CameraWindow } from './CameraWindow';
import { Debrief } from './Debrief';
import { DeckRail } from './DeckRail';
import { FlightRail } from './FlightRail';
import { Lesson } from './Lesson';
import { PlotStage } from './PlotStage';
import { TrackCard } from './TrackCard';
import { createDesk } from './desk';

type Controls = ReturnType<typeof createBattleControls>;
const tabs = ['Flights', 'Contacts', 'Deck'] as const;

/** Combat air control: the battle as the air wing flies it. The plot fills
 * the screen and the panels lie on it. On a phone one panel is open at a
 * time, under the plot. */
export function CacView(props: {
  controls: Controls;
  projection: (mode: 'Fleet' | 'Grid' | 'Circular' | 'Fighters', pilot?: { id: number; km: number }) => void;
  close: () => void;
}) {
  const modal = useModal(() => props.close());
  const desk = createDesk(
    () => props.controls,
    (id) => props.projection('Fleet', { id, km: 4 }),
  );
  const [tab, setTab] = createSignal<(typeof tabs)[number]>('Flights');
  // New contacts are called on the radio here, and no longer stop the clock.
  onSettled(() => {
    props.controls.setAirDesk(true);
    return () => {
      props.controls.setAirDesk(false);
    };
  });
  return (
    <dialog ref={modal} class="bc cac" aria-label="Combat air control" data-tab={tab()} onCancel={() => props.close()}>
      <header>
        <div class="bc-brand">
          <Glyph name="radar" size={23} />
          <div>
            <small>Air wing · Lt. Park</small>
            <strong>Combat air control</strong>
          </div>
        </div>
        <nav aria-label="Battle projection">
          <button onClick={() => props.projection('Fleet')}>Fleet</button>
          <button onClick={() => props.projection('Circular')}>Circular</button>
          <Show when={!props.controls.hud().intercept}>
            <button onClick={() => props.projection('Grid')}>Grid</button>
          </Show>
        </nav>
        <BattleClock controls={props.controls} />
        <NextEvent controls={props.controls} />
        <button aria-label="Return to battle" onClick={() => props.close()}>
          <Glyph name="close" size={18} />
        </button>
      </header>
      <div class="cac-stage">
        <div class="cac-air">
          <PlotStage desk={desk} />
          <CallLine desk={desk} />
          <Lesson desk={desk} />
        </div>
        <div class="cac-side" data-side="ours">
          <FlightRail desk={desk} />
        </div>
        <div class="cac-side" data-side="theirs">
          <TrackCard desk={desk} />
        </div>
        <CameraWindow desk={desk} />
        <Debrief desk={desk} close={() => props.close()} />
      </div>
      <nav class="cac-tabs" aria-label="Panels">
        <For each={tabs}>
          {(name) => (
            <button aria-pressed={tab() === name ? 'true' : 'false'} onClick={() => setTab(name)}>
              {name}
            </button>
          )}
        </For>
      </nav>
      <footer>
        <DeckRail desk={desk} />
      </footer>
    </dialog>
  );
}
