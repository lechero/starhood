import { For } from 'solid-js';
import { Icon, type IconName } from './icons';
import type { Ui } from './play';
import './counters.css';

export function CounterTabs<T extends string>(props: {
  label: string;
  tabs: readonly { id: T; label: string; icon: IconName }[];
  active: T;
  onTab: (tab: T) => void;
  ui: Ui;
}) {
  let nav!: HTMLElement;
  function select(id: T) {
    if (props.active === id) return;
    nav.closest('.uc-town-body')?.scrollTo(0, 0);
    props.ui.setSaid('');
    props.onTab(id);
  }
  return (
    <nav ref={nav} aria-label={props.label}>
      <For each={props.tabs}>{tab =>
        <button aria-pressed={props.active === tab.id ? 'true' : 'false'} onClick={() => select(tab.id)}>
          <Icon name={tab.icon} /> {tab.label}
        </button>
      }</For>
    </nav>
  );
}
