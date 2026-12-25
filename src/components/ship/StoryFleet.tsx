import { createMemo, createSignal, For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { formationIds, formations, stationNames, stations, type FormationId } from '~/lib/story/formations';
import { skillNames, skills } from '~/lib/story/postings';
import type { ForceId } from '~/lib/story/script';
import { span, type Duty, type StoryView } from '~/lib/story/story';
import type { StoryDoes } from './StoryBoard';
import './story-fleet.css';

type Fleet = StoryView['fleet'];
type Ship = Fleet['ships'][number];

// The plot looks down on Aurora with her bow at the top. Each formation fills
// it, so the ring says how large the shape is.
const WIDE = 320;
const HIGH = 204;
const scaleOf = (id: FormationId) => {
  const posts = Object.values(formations[id].posts);
  const most = (axis: 0 | 1) => Math.max(...posts.map((post) => Math.abs(post[axis])));
  return Math.min(72 / most(0), 118 / most(1));
};
const placeOf = (id: FormationId, station: (typeof stations)[number]) => {
  const [fore, port] = formations[id].posts[station];
  const k = scaleOf(id);
  return { left: 50 - (100 * port * k) / WIDE + '%', top: 50 - (100 * fore * k) / HIGH + '%' };
};
const RING_KM = 5;
const size: Record<ForceId, number> = { shackleton: 28, 'takaran-picket': 25, tranquility: 22, clavius: 17 };

export function Pips(props: { of: number; word: string }) {
  return (
    <span class="sf-pips" role="img" aria-label={props.word + ' ' + props.of + ' of 3'}>
      <small>{props.word}</small>
      <For each={[1, 2, 3]}>{(n) => <i data-on={n <= props.of} />}</For>
    </span>
  );
}

function HullMark(props: { size: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M0-11 4.8 3.2 4 10H-4l-.8-6.8z" />
    </svg>
  );
}

function FormationPlot(props: { fleet: Fleet; picked?: ForceId; pick: (id?: ForceId) => void; does: StoryDoes }) {
  const at = (station: (typeof stations)[number]) => props.fleet.ships.find((ship) => ship.station === station);
  const ringRadius = () => RING_KM * 1000 * scaleOf(props.fleet.formation);
  function press(station: (typeof stations)[number]) {
    const { picked } = props;
    const there = at(station);
    if (!picked || there?.id === picked) return props.pick(there?.id === picked ? undefined : there?.id);
    props.does.order({ kind: 'station', ship: picked, station });
    props.pick();
  }
  const moving = () => props.fleet.ships.find((ship) => ship.id === props.picked && ship.station);
  return (
    <figure class="sf-plot" data-formation={props.fleet.formation} data-picking={!!moving()}>
      <div class="sf-field">
        <svg viewBox={'0 0 ' + WIDE + ' ' + HIGH} aria-hidden="true">
          <line x1={WIDE / 2} y1="0" x2={WIDE / 2} y2={HIGH} />
          <line x1="0" y1={HIGH / 2} x2={WIDE} y2={HIGH / 2} />
          <circle cx={WIDE / 2} cy={HIGH / 2} r={ringRadius()} />
          <text x={WIDE / 2 + ringRadius() * 0.72 + 3} y={HIGH / 2 - ringRadius() * 0.72 - 2}>
            {RING_KM} km
          </text>
        </svg>
        <span class="sf-flag" style={{ left: '50%', top: '50%' }}>
          <HullMark size={24} />
          <b>Aurora</b>
        </span>
        <For each={stations}>
          {(station) => (
            <button
              class="sf-station"
              style={placeOf(props.fleet.formation, station)}
              data-empty={!at(station)}
              data-away={!!at(station) && at(station)!.duty?.kind !== 'form'}
              data-coming={at(station)?.duty?.kind === 'form' && at(station)?.left !== undefined}
              data-hurt={at(station) && !at(station)!.fit}
              aria-pressed={!!at(station) && at(station)!.id === props.picked ? 'true' : 'false'}
              disabled={!at(station) && !moving()}
              title={stationNames[station].name + '. ' + stationNames[station].note}
              onClick={() => press(station)}
            >
              <Show when={at(station)} fallback={<i class="sf-gap" />}>
                {(ship) => <HullMark size={size[ship().id]} />}
              </Show>
              <span>
                <b>{at(station)?.name ?? stationNames[station].name}</b>
                <Show when={at(station)}>{(ship) => <small>{noteOf(ship(), stationNames[station].name)}</small>}</Show>
              </span>
            </button>
          )}
        </For>
      </div>
      <figcaption>
        <Show
          when={moving()}
          fallback={
            props.fleet.ships.some((ship) => ship.station)
              ? 'Pick a ship to give her a station.'
              : 'No ship has joined yet.'
          }
        >
          {(ship) => <>Pick a station for {ship().name}. A ship already there takes hers.</>}
        </Show>
      </figcaption>
    </figure>
  );
}
const noteOf = (ship: Ship, station: string) =>
  ship.duty?.kind !== 'form'
    ? ship.duty?.kind === 'away'
      ? 'Away'
      : ship.duty?.kind === 'guard'
        ? 'On guard'
        : 'On patrol'
    : ship.left !== undefined
      ? span(ship.left)
      : station;

function ShipCard(props: {
  ship: Ship;
  claims: StoryView['claims'];
  picked: boolean;
  pick: (id?: ForceId) => void;
  does: StoryDoes;
}) {
  const ship = () => props.ship;
  const joined = () => ship().state === 'joined';
  const duties = createMemo((): { word: string; duty: Duty; hold?: string; on: boolean }[] => [
    { word: 'With Aurora', duty: { kind: 'form' }, hold: ship().recall, on: ship().duty?.kind === 'form' },
    { word: 'Patrol', duty: { kind: 'patrol' }, hold: ship().patrol, on: ship().duty?.kind === 'patrol' },
    ...props.claims.map((claim) => {
      const duty = ship().duty;
      return {
        word: 'Guard ' + claim.name.split(' ')[0],
        duty: { kind: 'guard' as const, claim: claim.id },
        hold: ship().guard[claim.id],
        on: duty?.kind === 'guard' && duty.claim === claim.id,
      };
    }),
  ]);
  return (
    <li data-state={ship().state} data-picked={props.picked}>
      <div class="sf-who">
        <Show
          when={joined()}
          fallback={
            <span class="sf-name">
              <b>{ship().name}</b>
              <small>{ship().kind}</small>
            </span>
          }
        >
          <button
            class="sf-name"
            aria-expanded={props.picked ? 'true' : 'false'}
            onClick={() => props.pick(props.picked ? undefined : ship().id)}
          >
            <b>{ship().name}</b>
            <small>{ship().kind}</small>
          </button>
        </Show>
        <Show
          when={ship().state === 'lunar'}
          fallback={
            <em>
              {ship().where}
              {ship().left === undefined ? '' : ' · ' + span(ship().left!)}
            </em>
          }
        >
          <button
            class="sf-act"
            disabled={!!ship().signal}
            title={ship().signal ?? 'Bring her under your command'}
            onClick={() => props.does.order({ kind: 'signal', ship: ship().id })}
          >
            <Glyph name="signal" size={13} /> Signal
          </button>
        </Show>
      </div>
      <div class="sf-rate">
        <For each={skills}>{(skill) => <Pips of={ship().skills[skill]} word={skillNames[skill]} />}</For>
      </div>
      <Show when={!joined()}>
        <p>{ship().note}</p>
      </Show>
      <Show when={joined()}>
        <span class="sb-meter" data-low={!ship().fit}>
          <i>
            <u style={{ width: ship().hull + '%' }} />
          </i>
          <code>
            Hull {ship().hull}%
            {ship().hull < 100 && ship().duty?.kind !== 'away' ? ' · +' + ship().mends + ' an hour' : ''}
          </code>
        </span>
        <Show when={!ship().fit}>
          <p>Too badly hurt to fight. She stands off until she is mended.</p>
        </Show>
      </Show>
      <Show when={joined() && props.picked}>
        <p>{ship().note}</p>
        <div class="sf-duties" role="group" aria-label={'Orders for ' + ship().name}>
          <For each={duties()} keyed={false}>
            {(item) => (
              <button
                aria-pressed={item().on ? 'true' : 'false'}
                disabled={!item().on && !!item().hold}
                title={item().on ? undefined : item().hold}
                onClick={() => !item().on && props.does.order({ kind: 'duty', ship: ship().id, duty: item().duty })}
              >
                {item().word}
              </button>
            )}
          </For>
          <Show when={!ship().release}>
            <button onClick={() => props.does.order({ kind: 'release', ship: ship().id })}>Release to the Moon</button>
          </Show>
        </div>
        <Show when={ship().duty?.kind === 'form' && ship().patrol}>
          {(hold) => <p class="sb-fine">{hold()} to detach her.</p>}
        </Show>
      </Show>
    </li>
  );
}

// The ships under command first, and those still at the Moon after them.
const byJoined = (a: Ship, b: Ship) => Number(a.state === 'lunar') - Number(b.state === 'lunar');

/** The Task force page of the story: the shape the force sails in, and each ship in it. */
export function StoryFleet(props: { view: StoryView; does: StoryDoes }) {
  const [chosen, setChosen] = createSignal<ForceId>();
  // A ship that has gone back to the Moon is let go of.
  const picked = () => props.view.fleet.ships.find((ship) => ship.id === chosen() && ship.state === 'joined')?.id;
  const formation = () => formations[props.view.fleet.formation];
  // While there are ships to choose at the Moon, they come first.
  const choosing = () => props.view.fleet.ships.some((ship) => ship.state === 'lunar' && !ship.signal);
  const Ships = () => (
    <section class="sb-part">
      <h3>
        Ships
        <code>
          {props.view.fleet.room
            ? props.view.fleet.room + (props.view.fleet.room === 1 ? ' place open' : ' places open')
            : 'Force complete'}
        </code>
      </h3>
      <ul class="sf-ships">
        <For each={[...props.view.fleet.ships].sort(byJoined)} keyed={(ship) => ship.id}>
          {(ship) => (
            <ShipCard
              ship={ship()}
              claims={props.view.claims}
              picked={picked() === ship().id}
              pick={setChosen}
              does={props.does}
            />
          )}
        </For>
      </ul>
    </section>
  );
  return (
    <>
      <Show when={choosing()}>
        <Ships />
      </Show>
      <section class="sb-part">
        <h3>
          Formation
          <code>{formation().name}</code>
        </h3>
        <FormationPlot fleet={props.view.fleet} picked={picked()} pick={setChosen} does={props.does} />
        <div class="sf-shapes" role="group" aria-label="Formation">
          <For each={formationIds}>
            {(id) => (
              <button
                aria-pressed={props.view.fleet.formation === id ? 'true' : 'false'}
                title={formations[id].note}
                onClick={() =>
                  props.view.fleet.formation !== id && props.does.order({ kind: 'formation', formation: id })
                }
              >
                <svg width="30" height="24" viewBox="-15 -12 30 24" aria-hidden="true">
                  <For each={stations}>
                    {(station) => {
                      const [fore, port] = formations[id].posts[station];
                      const k = Math.min(9.5 / 10400, 1) * (id === 'column' ? 1 : id === 'line' ? 1.35 : 1.5);
                      return <circle cx={-port * k} cy={-fore * k} r="1.9" />;
                    }}
                  </For>
                  <path d="M0-3.6 2.4 3H-2.4z" />
                </svg>
                {formations[id].name}
              </button>
            )}
          </For>
        </div>
        <p class="sf-effect">
          <b>{formation().effect}.</b> {formation().note}
        </p>
      </section>
      <Show when={!choosing()}>
        <Ships />
      </Show>
    </>
  );
}
