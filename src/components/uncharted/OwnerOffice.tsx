import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { buy, freePods, goodsNames, sellsHere } from '~/lib/uncharted/goods';
import { officeName, ownerIds, owners, type OwnerId, type StationOwner } from '~/lib/uncharted/owners';
import { freightOf } from '~/lib/uncharted/port-kit';
import { PRIORITY_TRUST, ownerTrust, supply, tradeLeads, type procurement } from '~/lib/uncharted/procurement';
import { stations } from '~/lib/uncharted/stations';
import { towns } from '~/lib/uncharted/towns';
import { cr, DAY, no, townIds, type TownId } from '~/lib/uncharted/types';
import { CounterTabs } from './CounterTabs';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { left, span } from '~/lib/uncharted/readings';
import './owner-office.css';

const seals: Record<OwnerId, string> = {
  'earth-accord': 'M5 12h14M12 5Q5 12 12 19Q19 12 12 5M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M2 9l2 7 4 4m14-11-2 7-4 4',
  'mars-commonwealth': 'M3 16 10 5l4 7 2-3 5 7ZM6 19h12M7 11h6',
  selene: 'M15 4a8 8 0 1 0 5 12A9 9 0 0 1 15 4ZM5 20 20 5m-4 0h4v4',
  meridian: 'M3 8h7l3 4-3 4H3m9-10 5 6-5 6m5-12 5 6-5 6',
  halden: 'm3 8 9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  occator: 'M12 3C10 7 5 11 5 15a7 7 0 0 0 14 0c0-4-5-8-7-12ZM3 15q5-4 9 0t9 0',
  ironvale: 'm4 6 8-3 8 3v6q0 5-8 9-8-4-8-9ZM8 10l4 5 4-5m-4-3v8',
  ishtar: 'M12 21V10M4 5q0 10 8 10 0-10-8-10Zm16 0q0 10-8 10 0-10 8-10ZM7 21h10',
  freehold: 'm4 7 13 13 3-3L7 4H4ZM4 17 17 4h3v3L7 20Z',
  jovian: 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M5.6 9.5h12.8M5.6 14.5H14M2 20Q12 25 22 20M21 4v.1M17 2.5v.1M3 4v.1M7 2.5v.1',
  'titan-assembly': 'M17 11a5 5 0 1 1-10 0 5 5 0 0 1 10 0M7.5 13C2 16 1 19 5 18.5S16 14 20 9s1-6-3.5-3.2M6 21q3-2 6 0t6 0',
  longline: 'M2 12h13M15 12l-3-3m3 3-3 3M19 12h.1M22 12h.1M5 7v10M2 9v6',
  'far-wardens': 'M12 3v5M9 8h6l2 13H7ZM10 13h4M4 5 7 7M20 5l-3 2M2 11h3M22 11h-3',
};

export function Seal(props: { owner: StationOwner }) {
  return (
    <svg class="uc-seal" style={{ color: props.owner.ink }} viewBox="0 0 32 32" fill="none" stroke="currentColor"
      stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16 1 29 8v16l-13 7-13-7V8Z" opacity=".54" fill="currentColor" fill-opacity=".12" />
      <path transform="translate(4 4)" d={seals[props.owner.id]} />
    </svg>
  );
}

export function OfficeDoor(props: { owner: StationOwner; ready: boolean; enter: () => void }) {
  return (
    <button class="uc-owner-door" data-place="office" aria-keyshortcuts="7" onClick={() => props.enter()}
      style={{ '--charter': props.owner.ink }}>
      <Seal owner={props.owner} />
      <span><small>{officeName(props.owner)}</small><strong>{props.owner.name}</strong></span>
      <Show when={props.ready} fallback={<kbd>7</kbd>}><b>Deliver</b></Show>
      <Glyph name="right" size={18} />
    </button>
  );
}

const tabs = [
  { id: 'orders', label: 'Orders', icon: 'pod' },
  { id: 'leads', label: 'Trade leads', icon: 'exchange' },
  { id: 'trust', label: 'Standing', icon: 'reputation' },
] as const;

const network = ownerIds.map(id => ({
  owner: owners[id],
  ports: townIds.filter(town => stations.some(s => s.town === town && s.owner.id === id)).map(t => towns[t].name),
}));

export function OwnerOffice(props: {
  deck: DeckFrame; ui: Ui; town: TownId; owner: StationOwner; requests: ReturnType<typeof procurement>;
  /** Pip points at the orders we can fill now. */
  pick?: string;
}) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [tab, select] = createSignal<typeof tabs[number]['id']>('orders');
  const leads = createMemo(() => tab() === 'leads' ? tradeLeads(game(), props.town) : []);
  const trust = () => props.requests.trust;
  const priority = () => trust() >= PRIORITY_TRUST;
  const time = () => left(props.requests.until - game().at);

  function buyPod(lead: ReturnType<typeof tradeLeads>[number]) {
    const town = props.town;
    act(g => {
      const match = tradeLeads(g, town).find(item => item.order.id === lead.order.id);
      if (!match || match.covered || match.cost !== lead.cost) return no('The offer changed. Check the new price.');
      return buy(g, town, lead.order.goods, 1);
    });
  }

  return (
    <div class="uc-office uc-charter" style={{ '--charter': props.owner.ink }}>
      <CounterTabs label={officeName(props.owner)} tabs={tabs} active={tab()} onTab={select} ui={props.ui} />
      <Show when={tab() === 'orders'}>
        <button class="uc-charter-rank" onClick={() => { props.ui.setSaid(''); select('trust'); }}>
          <Seal owner={props.owner} />
          <span>
            <strong>{props.owner.name}</strong>
            <small>{priority() ? 'Priority supplier' : (PRIORITY_TRUST - trust()) + ' more trust for priority'}</small>
          </span>
          <b><Icon name="reputation" size={16} /> {trust()}</b>
          <Glyph name="right" size={17} />
        </button>
        <div class="uc-order-line">
          <strong>{props.owner.kind === 'government' ? 'Public supplies' : 'Purchase orders'}</strong>
          <span><Icon name="clock" size={14} /> Refresh in {time()}</span>
        </div>
        <For each={props.requests.orders} keyed={false}>{order => {
          const locked = () => order().priority && !priority();
          const filled = () => order().filled === order().target;
          const source = () => townIds.find(t => t !== props.town && sellsHere(t, order().goods));
          return (
            <article class="uc-supply" data-locked={locked()} data-filled={filled()} data-pick={props.pick === 'supply' && !order().hold && !filled()}>
              <div class="uc-supply-item">
                <img src={freightOf(order().goods).small} alt="" />
                <span><strong>{goodsNames[order().goods]}</strong>
                  <small>{order().filled}/{order().target} pods supplied</small>
                </span>
                <span class="uc-bid">
                  <strong>{filled() ? 'Filled' : cr(order().price) + '/pod'}</strong>
                  <small>{order().priority ? 'Priority ' : ''}+{order().bonus}%</small>
                </span>
              </div>
              <Show when={!filled()}>
                <Show when={!order().hold} fallback={
                  <small>{locked() ? 'Unlock at ' + PRIORITY_TRUST + ' trust' :
                    !order().aboard && source() ? 'Buy at ' + towns[source()!].name : order().hold}</small>
                }>
                  <div class="uc-supply-actions">
                    <Show when={order().pods > 1}>
                      <button onClick={() => act(g => supply(g, props.town, props.owner, order(), 1))}>Sell 1</button>
                    </Show>
                    <button onClick={() => act(g => supply(g, props.town, props.owner, order()))}>
                      Sell {order().pods} {order().pods === 1 ? 'pod' : 'pods'} · {cr(order().total)}
                    </button>
                  </div>
                </Show>
              </Show>
            </article>
          );
        }}</For>
        <p>Prices include the premium over the exchange. Only your own cargo can be sold.</p>
      </Show>
      <Show when={tab() === 'leads'}>
        <div class="uc-order-line"><strong>Buy here, sell away</strong><span>{freePods(game())} pods free</span></div>
        <For each={leads()} keyed={false} fallback={<p>No profitable orders within reach before the next refresh in {time()}.</p>}>{lead => {
          const order = () => lead().order;
          const short = () => lead().cost > game().purse;
          return (
            <article class="uc-supply">
              <div class="uc-supply-item">
                <img src={freightOf(order().goods).small} alt="" />
                <span><strong>{goodsNames[order().goods]} → {towns[lead().to].name}</strong>
                  <small>{lead().owner.name} · {lead().berth}</small>
                </span>
                <small>~{span(lead().days * DAY)}</small>
              </div>
              <div class="uc-order-line"><span>Buyer offers {cr(order().price)}/pod</span>
                <b>{lead().covered ? 'Ready to deliver' : '+' + cr(order().price - lead().cost) + '/pod'}</b>
              </div>
              <div class="uc-supply-actions">
                <small>{order().aboard} aboard · {order().target - order().filled} wanted</small>
                <Show when={!lead().covered}>
                  <button disabled={!freePods(game()) || short()} onClick={() => buyPod(lead())}>
                    {!freePods(game()) ? 'Hold full' : short() ? 'Need ' + cr(lead().cost - game().purse) : 'Buy 1 · ' + cr(lead().cost)}
                  </button>
                </Show>
              </div>
            </article>
          );
        }}</For>
        <Show when={leads().length}>
          <p>Prices can change. Margins exclude flight costs. Sell at the listed station’s office within {time()}.</p>
        </Show>
      </Show>
      <Show when={tab() === 'trust'}>
        <p>Earn 1 trust per pod supplied or job delivered on time for the named client. At {PRIORITY_TRUST} trust, all of that owner’s stations open priority orders.</p>
        <For each={network}>{entry =>
          <div class="uc-charter-rank" data-home={entry.owner.id === props.owner.id} style={{ '--charter': entry.owner.ink }}>
            <Seal owner={entry.owner} />
            <span><strong>{entry.owner.name}</strong><small>{entry.owner.kind === 'government' ? 'Government' : 'Corporation'} · {entry.ports.join(', ')}</small></span>
            <b><Icon name="reputation" size={16} /> {ownerTrust(game(), entry.owner.id)}</b>
          </div>
        }</For>
      </Show>
    </div>
  );
}
