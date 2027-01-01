import type { JSX } from '@solidjs/web';
import { For, createMemo } from 'solid-js';
import { viewIcon } from '~/components/ship/AdmiralRuler';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { AngleIcon } from '~/components/ship/deck-icons';
import { startPlaces, viewFace, viewKeys, type StartPlace, type ViewKey } from '~/components/ship/view-tools';
import { Glyph } from '~/components/ui/icons';
import { lightRanges } from '~/lib/astro/admiral-distance';
import { OPENING_PURSE } from '~/lib/uncharted/money';
import { unchartedProfile } from '~/lib/uncharted/profile';
import { cr } from '~/lib/uncharted/types';
import { AskCard, Ways } from './AskCard';
import { BoardHead } from './BoardHead';
import { MENU_SIZE, starred } from './prefs';
import type { Ui } from './play';
import './settings.css';

/** One choice out of a few, side by side. */
function Choice<Key extends string>(props: {
  label: string;
  value: Key;
  options: readonly { key: Key; name: string; title?: string; zone?: string; icon?: () => JSX.Element }[];
  pick: (key: Key) => void;
}) {
  return (
    <div class="uc-set-row">
      <b>{props.label}</b>
      <div class="uc-choice" role="group" aria-label={props.label}>
        <For each={props.options}>{option => (
          <button title={option.title} data-zone={option.zone} aria-pressed={props.value === option.key ? 'true' : 'false'} onClick={() => props.pick(option.key)}>
            {option.icon?.()}<span>{option.name}</span>
          </button>
        )}</For>
      </div>
    </div>
  );
}

const zones: Record<StartPlace, string> = { Ship: 'ship', Fleet: 'tactical', Orbit: 'navigation', Sol: 'solar' };

/** Starting again is asked in the same card as every other question. Keeping the game is the lit answer. */
export function RestartCard(props: { deck: DeckFrame; ui: Ui }) {
  const words = unchartedProfile.reset!;
  const leave = () => { props.ui.setRestarting(false); };
  return (
    <AskCard alert label={words.title} topic="Settings" title={words.title} leave={leave}>
      <p>{words.note}</p>
      <Ways ways={[
        { key: 'keep', icon: () => <Glyph name="ship" size={20} />, title: words.keep, note: 'Nothing changes', run: leave },
        { key: 'restart', icon: () => <Glyph name="reset" size={20} />, title: words.go, note: 'Back to Highport with ' + cr(OPENING_PURSE), run: () => { leave(); props.ui.setBoard(undefined); props.deck.reset(); } },
      ]} />
    </AskCard>
  );
}

/** Everything the captain can set, on one panel beside the chart it changes. */
export function Settings(props: { deck: DeckFrame; ui: Ui }) {
  const view = () => props.deck.view;
  const prefs = () => props.ui.prefs();
  const tools = createMemo(() => view().tools());
  const units = () => lightRanges.some((range) => range.unit === view().units()) ? 'light' : view().units();
  const star = (key: ViewKey) => {
    const menu = prefs().menu;
    const next = starred(menu, key);
    if (next === menu) return props.deck.tell('Your View menu holds ' + MENU_SIZE + ' tools. Take a star off one first.');
    props.ui.keep({ menu: next });
  };
  useDeckWord('board');
  useDeckWord('settings');
  return (
    <section class="am-board uc-board uc-settings" aria-label="Settings" tabindex="-1">
      <BoardHead board="settings" title="Settings" sub="Kept in this browser" onClose={() => props.ui.setBoard(undefined)} />
      <div class="uc-scroll">
        <h3>Your view</h3>
        <Choice<StartPlace> label="Open on" value={prefs().place} pick={place => { props.ui.keep({ place }); view().show(place); }}
          options={startPlaces.map(place => ({ key: place, name: place, zone: zones[place], title: 'The chart opens on ' + place, icon: () => <Glyph name={viewIcon(place)} size={16} /> }))} />
        <Choice<'tilt' | 'top'> label="Angle" value={prefs().above ? 'top' : 'tilt'} pick={key => { props.ui.keep({ above: key === 'top' }); view().lie(key === 'top'); }}
          options={[
            { key: 'tilt', name: 'Tilted', icon: () => <AngleIcon above={false} size={18} /> },
            { key: 'top', name: 'Top down', icon: () => <AngleIcon above size={18} /> },
          ]} />
        <Choice<'auto' | 'light' | 'km' | 'au'> label="Distance" value={units() as 'auto' | 'light' | 'km' | 'au'} pick={key => view().measure(key)}
          options={[
            { key: 'auto', name: 'Auto', title: 'Metres, kilometres and AU' },
            { key: 'km', name: 'km', title: 'Kilometres only' },
            { key: 'au', name: 'AU', title: 'Astronomical units only' },
            { key: 'light', name: 'Light', title: 'Light-seconds to light-years' },
          ]} />

        <h3>View tools <small>{prefs().menu.length} of {MENU_SIZE} in your menu</small></h3>
        <div class="uc-tools">
          <For each={viewKeys}>{key => {
            const face = viewFace(key);
            const tool = () => tools()[key];
            const kept = () => prefs().menu.includes(key);
            return (
              <div class="uc-tool" style={{ '--ink': face.ink }} data-on={!face.once && tool().on} data-held={!!tool().hold}>
                <button title={tool().hold ?? face.word} aria-pressed={face.once ? undefined : tool().on ? 'true' : 'false'}
                  aria-disabled={tool().hold ? 'true' : 'false'} onClick={() => tool().press()}>
                  <i aria-hidden="true">{face.icon(() => tool().on, 19)}</i>
                  <b>{key === 'angle' ? 'Angle' : face.name(tool().on)}</b>
                </button>
                <button class="uc-star" aria-label={face.name(tool().on) + ' in the View menu'} aria-pressed={kept() ? 'true' : 'false'}
                  title={kept() ? 'In your View menu' : 'Add to your View menu'} onClick={() => star(key)}>
                  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200 14.700 8.800l6.100.8-4.500 4.200 1.100 6-5.400-2.900-5.400 2.900 1.100-6L3.200 9.600l6.100-.8Z" /></svg>
                </button>
              </div>
            );
          }}</For>
        </div>

        <h3>On board</h3>
        <Choice<'on' | 'off'> label="Pip" value={prefs().pip ? 'on' : 'off'} pick={key => props.ui.keep({ pip: key === 'on' })}
          options={[
            { key: 'on', name: 'Speaks up', title: 'Pip opens when there is something to do' },
            { key: 'off', name: 'When asked', title: 'Pip waits until you tap him' },
          ]} />
        <Choice<'12' | '24'> label="Clock" value={prefs().hours24 ? '24' : '12'} pick={key => props.ui.keep({ hours24: key === '24' })}
          options={[{ key: '12', name: '2:30 PM' }, { key: '24', name: '14:30' }]} />

        <div class="uc-set-row uc-set-game">
          <b>Game<small>Saves itself as you play</small></b>
          <button class="uc-deal" aria-haspopup="dialog" title={'Begin again at Highport with ' + cr(OPENING_PURSE) + '. You are asked first.'} onClick={() => props.ui.setRestarting(true)}>
            <Glyph name="reset" size={15} /> Restart
          </button>
        </div>
      </div>
    </section>
  );
}
