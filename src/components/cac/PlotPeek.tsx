import { For, Show, createMemo } from 'solid-js';
import { contactClass } from '~/components/ship/BattleIcon';
import { clock, metresPerSecond } from '~/engine/vessel-battle';
import { heightOf, readBearing } from '~/engine/cac/view';
import type { CacDesk } from './desk';

/** Who is asked about, and where on a plot of what size. */
export interface Peek {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
const wide = 212;

/** Who that is, beside the pointer or over the finger. */
export function PlotPeek(props: { desk: CacDesk; peek: Peek }) {
  const air = () => props.desk.air();
  const track = createMemo(() => air().tracks.find((t) => t.id === props.peek.id));
  const facts = createMemo(() => {
    const t = track();
    if (!t) return [];
    const { desk } = props;
    const rows: [string, string][] = [
      ['Range', desk.distance(t.range)],
      ['Bearing', readBearing(t.at) + ' / ' + Math.round(heightOf(t.at)) + '°'],
      [t.closing > 1 ? 'Closing' : 'Opening', metresPerSecond(Math.abs(t.closing))],
    ];
    if (t.due !== undefined) rows.push(['Arrives in', clock(t.due)]);
    if (t.target !== undefined) rows.push(['After', desk.nameOf(t.target) || 'Lost contact']);
    if (t.hull !== undefined) rows.push(['Hull', t.hull + '%']);
    if (t.fuel !== undefined) rows.push(['Fuel', Math.round(100 * t.fuel) + '%']);
    if (!t.friendly && t.error > 100) rows.push(['Accuracy', '± ' + desk.distance(t.error)]);
    if (t.age > 2) rows.push(['Last seen', clock(t.age) + ' ago']);
    return rows;
  });
  // Over the finger if there is room, else under it, and on a low plot beside it.
  const place = createMemo(() => {
    const { x, y, width, height } = props.peek;
    const tall = 68 + 18.5 * facts().length;
    const left = Math.max(8, Math.min(width - wide - 8, x - wide / 2));
    if (y - 26 - tall > 4) return { left, top: y - 26 - tall };
    if (y + 26 + tall < height - 4) return { left, top: y + 26 };
    return { left: x + 34 + wide < width - 4 ? x + 34 : Math.max(8, x - 34 - wide), top: 4 };
  });
  return (
    <Show when={track()}>
      {(t) => (
        <div
          class="cac-peek"
          role="status"
          data-hostile={!t().friendly}
          style={{
            left: place().left + 'px',
            top: place().top + 'px',
            width: wide + 'px',
          }}
        >
          <strong>{t().name}</strong>
          <small>{t().action ?? (t().lost ? 'Lost' : contactClass(t()))}</small>
          <dl>
            <For each={facts()} keyed={false}>
              {(fact) => (
                <div>
                  <dt>{fact()[0]}</dt>
                  <dd>{fact()[1]}</dd>
                </div>
              )}
            </For>
          </dl>
        </div>
      )}
    </Show>
  );
}
