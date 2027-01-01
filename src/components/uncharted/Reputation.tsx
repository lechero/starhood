import { For, Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { callers, orbitName, type Captain } from '~/lib/uncharted/captains';
import { channels } from '~/lib/uncharted/hails';
import { ranks, standing, tradeCap } from '~/lib/uncharted/reputation';
import { nextSupply } from '~/lib/uncharted/shipboard';
import type { Game } from '~/lib/uncharted/types';
import { CourseKey } from './CourseKey';
import { type Ui } from './play';
import { momentAt } from '~/lib/uncharted/readings';

export function Reputation(props: { game: Game; captain: Captain }) {
  const bond = createMemo(() => standing(props.game, props.captain));
  const count = (n: number, single: string, plural: string) => n + ' ' + (n === 1 ? single : plural);
  return (
    <section class="uc-reputation">
      <div class="uc-trust-summary">
        <strong>{bond().points} trust</strong>
        <span>{count(bond().memory?.deliveries ?? 0, 'delivery', 'deliveries')} · {count(bond().memory?.pods ?? 0, 'pod', 'pods')} traded</span>
      </div>
      <Show when={bond().memory?.rescues}>
        {(n) => <small>Distress calls answered · {n()}</small>}
      </Show>
      <ol class="uc-ranks">
        <For each={ranks.slice(1)}>
          {(tier) => (
            <li data-earned={bond().points >= tier.points || undefined}>
              <span>{tier.points}</span>
              <div>
                <b>{tier.name}</b>
                <small>{tier.perk}</small>
                <small>Hails · {Object.values(channels).find((c) => c.trust === tier.points)?.title}</small>
              </div>
              <em>{bond().points >= tier.points ? 'Earned' : (tier.points - bond().points) + ' to go'}</em>
            </li>
          )}
        </For>
      </ol>
      <p class="uc-brief">
        Captains hail you in port. Open Nearby to reply. On-time deliveries earn 3 trust with each captain. Late runs and completed shuttles earn 1.
        Trade earns 1 per pod, up to {tradeCap} per restock.
      </p>
      <small>Trade trust · {bond().tradePoints} / {tradeCap} earned before {momentAt(props.game, nextSupply(props.game))}</small>
    </section>
  );
}

export function CaptainBook(props: { game: Game; deck: DeckFrame; ui: Ui }) {
  const contacts = createMemo(() => {
    const known = props.game.contacts;
    return known ? callers.filter((who) => known[who.to]).sort((a, b) => known[b.to].at - known[a.to].at) : [];
  });
  return (
    <Show when={contacts().length}>
      <details class="uc-reports uc-captains">
        <summary>Captain contacts · {contacts().length}</summary>
        <ul class="uc-list">
          <For each={contacts()}>
            {(who) => {
              const bond = () => standing(props.game, who);
              return (
                <li>
                  <div class="uc-contact">
                    <img src={who.portrait} alt="" loading="lazy" />
                    <div><b>{who.name}</b><small>{who.ship.name} · {orbitName(who.ship.id)} orbit</small></div>
                  </div>
                  <strong>{bond().rank.name} · {bond().points} trust</strong>
                  <p>“{bond().memory?.last}”</p>
                  <Show when={props.deck.status().passage?.to !== who.to}>
                    <CourseKey target={who.to} deck={props.deck} ui={props.ui} />
                  </Show>
                </li>
              );
            }}
          </For>
        </ul>
      </details>
    </Show>
  );
}
