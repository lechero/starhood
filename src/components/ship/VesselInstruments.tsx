import { Show, createMemo, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import type { DeckStatus } from '~/engine/ship-ports';
import { vesselFlight } from '~/engine/vessel-flight';
import { compassDegrees, speedReading, velocityAngles } from '~/engine/ship-speed';

export function VesselInstruments(props: {
  status: DeckStatus;
  contact?: {
    name: string;
    /** Nobody knows what is in a stranger's tanks. */
    dv?: number;
    load: number;
    track?: Pick<ReturnType<typeof vesselFlight>, 'velocity' | 'speed' | 'frame'>;
  };
  admiral?: boolean;
  tracks: boolean;
  toggle: () => void;
  velocity: () => void;
  deltaV: () => void;
  course: () => void;
  range: string;
  docking: boolean;
}) {
  const flight = createMemo(() => {
    const contact = props.contact;
    if (!contact?.track) return vesselFlight(props.status);
    const { track } = velocityAngles(contact.track.velocity);
    return {
      ...contact.track,
      bearing: track === null ? null : compassDegrees(track),
      tank: (contact.dv ?? 0) / 1000,
      used: 0,
      left: 0,
    };
  });
  const speed = createMemo(() => speedReading(flight().speed));
  const leg = () => (props.contact ? null : props.status.course);
  return (
    <div class="vs-data" role="group" aria-label="Flight instruments">
      <button
        class="vs-tracks"
        aria-label="Flight tracks"
        aria-pressed={props.tracks ? 'true' : 'false'}
        onClick={() => props.toggle()}
        title="Show the velocity track, plotted course and active battle tracks"
      >
        <Glyph name="route" size={16} /> Tracks
      </button>
      <button
        onClick={() => props.velocity()}
        title={'Track relative to ' + flight().frame + ' · Bearing clockwise from ecliptic +Y'}
      >
        <small>{flight().frame} track</small>
        <span>
          {flight().bearing === null ? '—' : String(flight().bearing).padStart(3, '0') + '°'}{' '}
          <em>
            {speed().value} {speed().unit}
          </em>
        </span>
      </button>
      <button
        onClick={() => props.deltaV()}
        title={
          props.contact
            ? props.contact.name + (props.contact.dv === undefined ? ' · Δv not known' : ' · ' + Math.round(props.contact.dv) + ' m/s remaining')
            : 'Engine Δv used ' + flight().used.toFixed(2) + ' km/s · Available ' + flight().tank.toFixed(2) + ' km/s'
        }
      >
        <small>{props.contact ? props.contact.name + ' Δv' : leg() ? 'Trip Δv left' : 'Tank Δv'}</small>
        <span>
          {props.contact
            ? props.contact.dv === undefined
              ? '—'
              : Math.round(props.contact.dv)
            : (leg() ? flight().left : flight().tank).toFixed(props.status.freeFlight ? 3 : 2)}{' '}
          <em>{props.contact ? 'm/s' : 'km/s'}</em>
        </span>
        <Show when={leg()}>
          {(c) => <i style={{ width: 100 * Math.min(1, flight().left / Math.max(0.000001, c().deltaV)) + '%' }} />}
        </Show>
      </button>
      <button
        onClick={() => props.course()}
        disabled={!leg()}
        title={props.docking ? 'Inspect arrival docking' : 'Fit course in Navigation'}
      >
        <small>
          {props.contact
            ? 'Thrust'
            : props.admiral && leg()
              ? props.docking
                ? 'Arrival dock'
                : 'Fit course'
              : (props.status.destination?.port.name ?? 'Range')}
        </small>
        <span>{props.contact ? props.contact.load.toFixed(2) + ' g' : leg() ? props.range : '—'}</span>
      </button>
    </div>
  );
}

export function VelocityPanel(props: { children: JSX.Element; close: () => void }) {
  let panel!: HTMLDialogElement;
  onSettled(() => {
    panel.showModal();
    return () => panel.close();
  });
  return (
    <dialog class="vs-velocity" ref={panel} onClose={() => props.close()} aria-label="Velocity instruments">
      <header>
        <Glyph name="trends" size={17} /> Flight instruments
        <button aria-label="Close instruments" onClick={() => panel.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <div>{props.children}</div>
    </dialog>
  );
}
