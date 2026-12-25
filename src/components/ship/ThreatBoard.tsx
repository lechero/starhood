import type { JSX } from '@solidjs/web';
import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { huntWord, type HuntCard } from '~/engine/hunt-picture';
import type { ThreatPicture } from '~/engine/threat-picture';
import { AU_KM, TAU } from '~/lib/astro/constants';
import type { Watch } from '~/lib/vessel/security';
import {
  bearingText,
  callout,
  closingText,
  conditions,
  levelInk,
  rangeText,
  reachLimits,
  spanText,
  worldOf,
  type Threat,
  type ThreatGroup,
} from '~/lib/vessel/threat';
import { reportLine } from '~/lib/vessel/raid-report';
import { cr } from './FreightPanel';
import './threat-board.css';

// The scope is a hundred units out. Ranges run on a logarithm, from a hundred
// kilometres at the hub to forty AU at the rim, so a fight alongside and a
// fleet at Neptune are on the one plot.
const RIM = 100;
const NEAR = 2;
const FAR = Math.log10(40 * AU_KM);
const out = (km: number) => RIM * Math.min(1, Math.max(0.04, (Math.log10(Math.max(km, 1)) - NEAR) / (FAR - NEAR)));
// Bearings are read round the ecliptic, counter-clockwise from the right.
const spot = (km: number, bearing: number) => {
  const r = out(km);
  const a = (bearing * TAU) / 360;
  return { x: r * Math.cos(a), y: -r * Math.sin(a) };
};
const rings: [km: number, name: string][] = [
  [1_000, '1k km'],
  [100_000, '100k km'],
  [0.1 * AU_KM, '0.1 AU'],
  [AU_KM, '1 AU'],
  [10 * AU_KM, '10 AU'],
];
const spokes = [0, 90, 180, 270];
const pips = [1, 2, 3, 4, 5];
// How far along its bar a time to arrive reads: full at once, empty at a fortnight.
const urgency = (reach: number) =>
  !Number.isFinite(reach)
    ? 0
    : Math.min(1, Math.max(0.03, 1 - Math.log10(Math.max(reach, 600) / 600) / Math.log10(14 * 144)));

function Blip(props: { x: number; y: number; force: ThreatGroup['force']; size: number }) {
  // A warship is a diamond and a raider a wedge, as the charts mark them.
  const d = () => {
    const s = props.size;
    return props.force === 'pirate'
      ? `M0 ${-s}L${s * 0.9} ${s * 0.75}L${-s * 0.9} ${s * 0.75}Z`
      : `M0 ${-s}L${s} 0L0 ${s}L${-s} 0Z`;
  };
  return <path d={d()} transform={`translate(${props.x.toFixed(1)} ${props.y.toFixed(1)})`} />;
}

function Scope(props: { board: ThreatPicture; picked?: string; pick: (id: string) => void }) {
  // A fight is plotted hull by hull. A formation at anchor is one mark.
  const marks = createMemo(() => {
    const all = props.board.groups.flatMap((group) =>
      group.engaged
        ? group.members.map((member) => ({
            group,
            key: member.id,
            tag: member.track.slice(-2),
            ...spot(member.range, member.bearing),
            closing: member.closing,
            bearing: member.bearing,
            size: 3.4,
          }))
        : [
            {
              group,
              key: group.id,
              tag: group.tag,
              ...spot(group.range, group.bearing),
              closing: group.closing,
              bearing: group.bearing,
              size: 3.6 + Math.min(3.4, group.strength / 7),
            },
          ],
    );
    // A name sits right of its mark, and moves left or above when another mark is in its way.
    const blocked = (at: { x: number; y: number; key: string }, dx: number) =>
      all.some(
        (other) =>
          other.key !== at.key &&
          Math.abs(other.y - at.y) < 8 &&
          (other.x - at.x) * dx > 0 &&
          Math.abs(other.x - at.x) < 24,
      );
    return all.map((mark) => ({
      ...mark,
      side: !blocked(mark, 1) ? ('right' as const) : !blocked(mark, -1) ? ('left' as const) : ('above' as const),
    }));
  });
  const sun = () => spot(props.board.sun.range, props.board.sun.bearing);
  // The caution and warning lines, for a ship that keeps a one g drive.
  const line = (seconds: number) => out(0.25 * 0.00980665 * seconds ** 2);
  return (
    <svg class="tb-scope" viewBox="-118 -112 236 224" role="img" aria-label="Threat scope">
      <defs>
        <radialGradient id="tb-glow">
          <stop offset="0" stop-color="#7fe8ff" stop-opacity=".16" />
          <stop offset="1" stop-color="#7fe8ff" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle r={RIM} class="tb-rim" />
      <circle r={RIM} fill="url(#tb-glow)" />
      <circle r={line(reachLimits.caution)} class="tb-line" data-level="caution" />
      <circle r={line(reachLimits.warning)} class="tb-line" data-level="warning" />
      <For each={rings}>
        {([km, name]) => (
          <>
            <circle r={out(km)} class="tb-ring" />
            <text class="tb-ring-name" x="2" y={-out(km) - 1.6}>
              {name}
            </text>
          </>
        )}
      </For>
      <For each={spokes}>
        {(angle) => {
          const a = (angle * TAU) / 360;
          return (
            <>
              <line
                class="tb-spoke"
                x1={8 * Math.cos(a)}
                y1={-8 * Math.sin(a)}
                x2={RIM * Math.cos(a)}
                y2={-RIM * Math.sin(a)}
              />
              <text class="tb-bearing" x={(RIM + 9) * Math.cos(a)} y={-(RIM + 6) * Math.sin(a) + 2.6}>
                {bearingText(angle).slice(0, 3)}
              </text>
            </>
          );
        }}
      </For>
      <g class="tb-sun" transform={`translate(${sun().x.toFixed(1)} ${sun().y.toFixed(1)})`}>
        <circle r="3.2" />
        <text x="5.5" y="2.6">
          Sun
        </text>
      </g>
      <For each={marks()} keyed={false}>
        {(mark) => {
          // A tick toward the hub while the range falls, and away while it grows.
          const lead = () => {
            const { x, y, closing } = mark();
            const r = Math.hypot(x, y) || 1;
            if (Math.abs(closing) < 0.005) return undefined;
            const k = (closing > 0 ? -1 : 1) * Math.min(13, 5 + 3 * Math.log10(1 + Math.abs(closing)));
            return { x2: x + (x / r) * k, y2: y + (y / r) * k };
          };
          return (
            <g
              class="tb-mark"
              role="button"
              tabindex="0"
              aria-label={mark().group.name + ', ' + mark().group.where}
              aria-pressed={props.picked === mark().group.id ? 'true' : 'false'}
              data-level={mark().group.level}
              data-away={!!mark().group.away}
              style={{ '--ink': levelInk[mark().group.level] }}
              onClick={() => props.pick(mark().group.id)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                props.pick(mark().group.id);
              }}
            >
              <Show when={lead()}>
                {(tip) => <line class="tb-lead" x1={mark().x} y1={mark().y} x2={tip().x2} y2={tip().y2} />}
              </Show>
              <circle class="tb-halo" cx={mark().x} cy={mark().y} r={mark().size + 4.5} />
              <Blip x={mark().x} y={mark().y} force={mark().group.force} size={mark().size} />
              <text
                data-side={mark().side}
                x={mark().x + (mark().side === 'right' ? 1 : mark().side === 'left' ? -1 : 0) * (mark().size + 3.5)}
                y={mark().y + (mark().side === 'above' ? -mark().size - 3.5 : 2.8)}
              >
                {mark().tag}
              </text>
            </g>
          );
        }}
      </For>
      <g class="tb-own">
        <circle r="5.5" />
        <path d="M0-3.4 2.8 2.5 0 1.2-2.8 2.5Z" />
      </g>
    </svg>
  );
}

// Bring an opened formation into the list's view: whole if it fits, and
// from its name down if it is longer than the list.
function reveal(detail: HTMLElement) {
  requestAnimationFrame(() => {
    const row = detail.parentElement;
    const list = row?.closest('.tb-body');
    if (!row || !list) return;
    row.scrollIntoView({ block: row.offsetHeight > list.clientHeight ? 'start' : 'nearest', behavior: 'smooth' });
  });
}

function HullRow(props: { hull: Threat; follow?: (id: string) => void }) {
  return (
    <li class="tb-hull" data-level={props.hull.level} data-unarmed={props.hull.weight === 0}>
      <code>{props.hull.track}</code>
      <span>
        <strong>
          {props.hull.name}
          <Show when={(props.hull.count ?? 1) > 1}> ×{props.hull.count}</Show>
        </strong>
        <small>
          {props.hull.kind} · {props.hull.doing}
          <Show when={props.hull.hp !== undefined}> · Hull {props.hull.hp}%</Show>
        </small>
      </span>
      <i
        class="tb-pips"
        role="img"
        aria-label={props.hull.weight ? 'Weight ' + props.hull.weight + ' of 5' : 'Unarmed'}
      >
        <For each={pips}>{(n) => <b data-on={n <= props.hull.weight} />}</For>
      </i>
      <em>{rangeText(props.hull.range)}</em>
      <Show when={props.follow}>
        <button
          aria-label={'Follow ' + props.hull.name}
          title="Follow her on the chart"
          onClick={() => props.follow!(props.hull.id)}
        >
          <Glyph name="focus" size={14} />
        </button>
      </Show>
    </li>
  );
}

export function ThreatBoard(props: {
  board: ThreatPicture;
  watch?: Watch;
  // The formation the chart shows, and how to show one.
  show: (group: ThreatGroup) => void;
  follow?: (id: string) => void;
  // The whole system, with its patrol limits.
  system: () => void;
  // The chart where interceptors are sent, when it can be opened.
  intercepts?: () => void;
  // Battle stations: what the call would be here, and whether one is on.
  battle?: { join?: string; title: string; on: boolean; hold?: string; run: () => void };
  // The switch between the boards.
  lead?: JSX.Element;
  // The risk where she is and on her course.
  track?: JSX.Element;
  // The bounty on each world's raiders, and how to open its contract.
  contracts?: { cards: HuntCard[]; open: (world: string) => void };
  close: () => void;
}) {
  const [picked, setPicked] = createSignal<string>();
  // A formation opened by hand is brought into view. The one a fight opens
  // by itself leaves the scope where it is.
  let byHand = false;
  const pick = (id?: string) => {
    byHand = true;
    setPicked(id);
  };
  const condition = () => conditions[props.board.condition];
  const open = () => picked() ?? (props.board.groups[0]?.engaged ? props.board.groups[0].id : undefined);
  // The contract on a formation of raiders: theirs is the world they work.
  const bounty = (group: ThreatGroup) =>
    group.force === 'pirate' ? props.contracts?.cards.find((card) => card.world === group.world) : undefined;
  return (
    <section
      class="am-board tb"
      aria-label="Threats"
      data-condition={props.board.condition}
      style={{ '--ink': condition().ink }}
    >
      {props.lead}
      <header class="tb-head">
        <div>
          <small>Threats</small>
          <h2>
            <i class="tb-lamp" /> {condition().word}
          </h2>
        </div>
        <dl>
          <div>
            <dt>Formations</dt>
            <dd>{props.board.groups.length}</dd>
          </div>
          <div>
            <dt>Hulls</dt>
            <dd>{props.board.hulls}</dd>
          </div>
          <div>
            <dt>Armed</dt>
            <dd>{props.board.armed}</dd>
          </div>
        </dl>
        <button class="tb-close" aria-label="Close Threats" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <p class="tb-call" role="status">
        {callout(props.board)}
      </p>
      <div class="tb-body">
        <Scope board={props.board} picked={open()} pick={(id) => pick(picked() === id ? undefined : id)} />
        <p class="tb-key">
          <span data-key="warning">Inside 12 h</span>
          <span data-key="caution">Inside 4 d</span>
          <span data-key="report">Reported</span>
          <span>Log range · ecliptic bearings</span>
        </p>
        <Show
          when={props.board.groups.length}
          fallback={
            <p class="tb-empty">No hostile hull is on the plot. The board fills as the fleet reports contacts.</p>
          }
        >
          <ol class="tb-groups">
            <For each={props.board.groups} keyed={false}>
              {(group) => (
                <li
                  class="tb-group"
                  data-level={group().level}
                  data-away={!!group().away}
                  data-open={open() === group().id}
                  style={{ '--ink': levelInk[group().level] }}
                >
                  <button
                    class="tb-row"
                    aria-expanded={open() === group().id ? 'true' : 'false'}
                    onClick={() => pick(open() === group().id ? undefined : group().id)}
                  >
                    <code>{group().tag}</code>
                    <span class="tb-name">
                      <strong>{group().name}</strong>
                      <small>
                        {group().where} · {group().hulls} {group().hulls === 1 ? 'hull' : 'hulls'}
                      </small>
                    </span>
                    <Show
                      when={group().away && !group().engaged}
                      fallback={
                        <>
                          <span class="tb-reach">
                            <b>{group().engaged ? 'Engaged' : spanText(group().reach)}</b>
                            <small>{group().engaged ? rangeText(group().range) : 'to reach you'}</small>
                          </span>
                          <i class="tb-bar">
                            <b
                              style={{
                                width: (group().engaged ? 100 : 100 * urgency(group().reach)).toFixed(1) + '%',
                              }}
                            />
                          </i>
                        </>
                      }
                    >
                      {/* Raiders work their own world. No clock runs on a ship that is not there. */}
                      <span class="tb-reach">
                        <b>Reported</b>
                        <small>{group().reportedBy ? 'by ' + group().reportedBy!.split(' · ')[0] : 'at ' + worldOf(group())}</small>
                      </span>
                    </Show>
                  </button>
                  <Show when={open() === group().id}>
                    <div class="tb-detail" ref={(el) => byHand && reveal(el)}>
                      <dl>
                        <div>
                          <dt>Range</dt>
                          <dd>{rangeText(group().range)}</dd>
                        </div>
                        <div>
                          <dt>Bearing</dt>
                          <dd>{bearingText(group().bearing)}</dd>
                        </div>
                        <div>
                          <dt>Range rate</dt>
                          <dd>{closingText(group().closing)}</dd>
                        </div>
                        <div>
                          <dt>Picture age</dt>
                          <dd>{group().lag < 1 ? 'Live' : spanText(group().lag)}</dd>
                        </div>
                        <div>
                          <dt>Strength</dt>
                          <dd>
                            {group().strength} <em>in {group().armed} armed</em>
                          </dd>
                        </div>
                        <div>
                          <dt>Standing</dt>
                          <dd>
                            {group().away && !group().engaged
                              ? 'Reported'
                              : group().level === 'watch'
                                ? 'Watched'
                                : conditions[group().level as 'caution'].word}
                          </dd>
                        </div>
                      </dl>
                      <Show when={bounty(group())}>
                        {(card) => (
                          <div class="tb-bounty" data-state={card().state}>
                            <p>
                              {card().state === 'quiet'
                                ? 'Brought in. The haven lies empty for now.'
                                : reportLine(card().report) +
                                  (group().away ? ' They work that world and do not come for a carrier.' : '')}
                            </p>
                            <button onClick={() => props.contracts!.open(card().world)}>
                              <span>
                                <small>{card().state === 'hand' ? 'Contract in hand' : 'Bounty posted'}</small>
                                <b>{card().state === 'hand' ? huntWord(card()) : cr(card().bounty)}</b>
                              </span>
                              <em>{card().state === 'hand' ? cr(card().bounty) : 'See the contract'}</em>
                            </button>
                          </div>
                        )}
                      </Show>
                      <ul>
                        <For each={group().members} keyed={false}>
                          {(hull) => (
                            <HullRow hull={hull()} follow={hull().id.startsWith('fleet/') ? props.follow : undefined} />
                          )}
                        </For>
                      </ul>
                      <button class="tb-show" onClick={() => props.show(group())}>
                        <Glyph name={group().engaged ? 'focus' : 'orbit'} size={15} />
                        {group().engaged
                          ? 'Go to the battle'
                          : 'Show ' + worldOf(group()) + ' on the chart'}
                      </button>
                    </div>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </Show>
        {props.track}
      </div>
      <footer class="tb-foot">
        <Show when={props.watch}>
          {(watch) => (
            <p data-threat={watch().threat}>
              <b>{watch().title}</b>
              <span>{watch().detail}</span>
            </p>
          )}
        </Show>
        <p>
          <b>Law on call</b>
          <span>
            <Show when={props.board.law.nearest} fallback="No police cutter is at sea.">
              {(cutter) => (
                <>
                  {props.board.law.cutters} cutters at sea. Nearest is {cutter().name}, {rangeText(cutter().range)} off.
                </>
              )}
            </Show>
          </span>
        </p>
        <div class="tb-does">
          <Show when={props.battle}>
            {(battle) => (
              <button
                class="tb-battle"
                disabled={!!battle().hold}
                title={battle().hold ?? battle().title}
                data-on={battle().on}
                onClick={() => battle().run()}
              >
                <Glyph name="shield" size={15} /> {battle().join ? 'Join battle' : battle().on ? 'Return to battle' : 'Battle stations'}
              </button>
            )}
          </Show>
          <button onClick={() => props.system()}>
            <Glyph name="stars" size={15} /> System watch
          </button>
          <Show when={props.intercepts}>
            <button title="Send and recall interceptors on the threat map" onClick={() => props.intercepts!()}>
              <Glyph name="focus" size={15} /> Threat map
            </button>
          </Show>
        </div>
      </footer>
    </section>
  );
}

// The board's state in a line, for the strip at the head of the deck.
export function ThreatChip(props: { board: ThreatPicture; open: boolean; toggle: () => void }) {
  const condition = () => conditions[props.board.condition];
  const nearest = () => props.board.nearest;
  return (
    <button
      class="am-chip tb-chip"
      data-condition={props.board.condition}
      style={{ '--ink': condition().ink }}
      aria-pressed={props.open ? 'true' : 'false'}
      aria-keyshortcuts="B"
      title={callout(props.board) + ' · B to toggle'}
      onClick={() => props.toggle()}
    >
      <i class="tb-lamp" />
      <span>
        <small>Threats</small>
        <b>{condition().word}</b>
      </span>
      <Show when={nearest()}>
        {(group) => (
          <span class="am-chip-more">
            <small>
              {group().tag} · {group().engaged ? 'Engaged' : spanText(group().reach)}
            </small>
            <b>{rangeText(group().range)}</b>
          </span>
        )}
      </Show>
    </button>
  );
}
