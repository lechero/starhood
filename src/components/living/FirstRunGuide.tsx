import { For, Show, createMemo } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { GUIDE, GUIDE_STEPS, type Guide, type GuideStep, nextStep, stepsDone } from '~/lib/world/guide';

const FINISH = {
  title: 'That’s the basics',
  text: 'From here it is your career. Buy more ships at a shipyard under Fleet, prospect the asteroids under Belt, or watch the whole economy move under Economy.',
  action: 'Close the guide',
};

/**
 * The captain's guide: one step at a time, ticked off by doing it. It points
 * at the control the step needs, and its button does the first move. On a
 * phone it folds to one line while a panel is open (guide.css).
 */
export function FirstRunGuide(props: {
  guide: Guide;
  minimized: boolean;
  /** Where the career is kept, said once the guide is done. */
  saveNote: string;
  /** The panel the step points at is open already, so its button just shows the way. */
  targetOpen: boolean;
  onMinimize: (minimized: boolean) => void;
  onAction: (step: GuideStep) => void;
  onClose: () => void;
}) {
  const step = createMemo(() => nextStep(props.guide));
  const page = () => {
    const s = step();
    return s ? GUIDE[s] : FINISH;
  };
  const count = () => stepsDone(props.guide);
  return (
    <section
      class={['lv-guide panel', { 'is-min': props.minimized }]}
      aria-label="Captain’s guide"
      data-step={step() ?? 'done'}
    >
      <header class="lv-guide-head">
        <button
          type="button"
          class="lv-guide-toggle"
          aria-expanded={props.minimized ? 'false' : 'true'}
          onClick={() => props.onMinimize(!props.minimized)}
        >
          <span class="lv-kicker">
            Captain’s guide · {count()} of {GUIDE_STEPS.length}
          </span>
          <span class="lv-guide-now">{page().title}</span>
          <Glyph name={props.minimized ? 'up' : 'down'} size={15} />
        </button>
        <button
          type="button"
          class="sh-icon"
          aria-label="Put the guide away"
          title="Put the guide away. The Captain card brings it back."
          onClick={() => props.onClose()}
        >
          <Glyph name="close" size={15} />
        </button>
      </header>
      <ol class="lv-guide-track" aria-label={`${count()} of ${GUIDE_STEPS.length} steps done`}>
        <For each={GUIDE_STEPS}>
          {(s) => (
            <li
              title={GUIDE[s].title}
              data-state={props.guide.done.includes(s) ? 'done' : s === step() ? 'now' : 'todo'}
            />
          )}
        </For>
      </ol>
      <div class="lv-guide-body">
        <h2 class="lv-guide-title">{page().title}</h2>
        <p class="lv-guide-text">
          {page().text}
          <Show when={!step()}> {props.saveNote}</Show>
        </p>
        <div class="lv-guide-actions">
          <button
            type="button"
            class="lv-button lv-primary"
            onClick={() => {
              const s = step();
              if (s) props.onAction(s);
              else props.onClose();
            }}
          >
            {props.targetOpen ? 'Show me' : page().action}
          </button>
          <Show when={step() === 'welcome'}>
            <button type="button" class="lv-link" onClick={() => props.onClose()}>
              Skip the guide
            </button>
          </Show>
        </div>
      </div>
    </section>
  );
}
