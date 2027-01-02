import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import {
  ASSAY_HOURS, LISTING_DAYS, MAX_DEEDS, deedsBeside, deedsNear, assay, assayed, assayFee, buyClaim, claimBudget,
  knownRange, listing, look, priceOf, sellBackHold, sellBackValue, siteOf, type Site,
} from '~/lib/uncharted/claims';
import { whereOf, type HandedBack } from '~/lib/uncharted/deed-paper';

import { goodsNames } from '~/lib/uncharted/goods';
import {
  GUARD_DAYS, GUARD_FEE, OUTPOST_HOURS, OUTPOST_RATE, addWork, buildOutpost, bunker, collect,
  collectHold, guardHold, hireGuard, outpostHold, outpostPrice, takeLoss, tugName, warnings, workDoes, workHold, works,
} from '~/lib/uncharted/outposts';
import { tugLine, visitHold } from '~/lib/uncharted/rock-site';
import { freightOf } from '~/lib/uncharted/port-kit';
import { isMoonTown } from '~/lib/uncharted/moon-office';
import { moonOf, moonSite } from '~/lib/uncharted/moon-sites';
import { isRock } from '~/lib/uncharted/rocks';
import { canMine } from '~/lib/uncharted/ship';
import { spotName } from '~/lib/uncharted/anchorages';
import { placeName, towns } from '~/lib/uncharted/towns';
import { HOUR, cr, daysOf, outpostWorks, type Deed as Claim, type TownId } from '~/lib/uncharted/types';
import { apart } from '~/lib/uncharted/words';
import { COMPANY_TOWN } from '~/lib/uncharted/company';
import { BeltMap } from './BeltMap';
import { CharterCard, ViCard } from './CompanyOffers';
import { CounterTabs } from './CounterTabs';
import { CounterOrder, OfficeDrawing, ReturnOrder } from './CounterTools';
import { Deed } from './Deed';
import { Finds } from './Finds';
import { Icon } from './icons';
import { MoonFace } from './MoonDrawing';
import { GroundFacts, MoonGroups, setGroundRead } from './MoonParts';
import { usePlay, type Ui } from './play';
import { left, span, spoken } from '~/lib/uncharted/readings';

const tabs = [
  { id: 'sites', label: 'Sites', icon: 'claim' },
  { id: 'finds', label: 'Finds', icon: 'bench' },
  { id: 'deeds', label: 'Deeds', icon: 'deed' },
  { id: 'map', label: 'Map', icon: 'decks' },
] as const;
type View = typeof tabs[number]['id'];
const risks = { quiet: 'Quiet lane', watched: 'Watched lane', raided: 'Raided lane' };
const locationOf = (site: Site) => moonOf(site.id)?.name ?? (site.ring === 'deep' ? 'Near ' + spotName(site.near)
  : site.ring === 'ground' ? 'Ceres ground' : 'Ceres drift');

/** What a site can be given, the tug before the rest: she is what makes it earn. */
const shelf = [...outpostWorks].sort((a, b) => +(b === 'tug') - +(a === 'tug'));

interface OfficeProps {
  deck: DeckFrame;
  ui: Ui;
  town: TownId;
  handed: HandedBack[];
  pick?: string;
  onHandBack: (deed: Claim) => void;
  onLeave: () => void;
}

export function ClaimsOffice(props: OfficeProps) {
  let office!: HTMLDivElement;
  const { game, act, now } = usePlay(() => props.deck, () => props.ui);
  const [view, setView] = createSignal<View>('sites');
  const [details, inspect] = createSignal<Site>();
  const [pin, pick] = createSignal<string>();
  const [chosen, choose] = createSignal<string>();
  const sites = createMemo(() => listing(game()));
  onSettled(() => { if (isMoonTown(props.town)) setGroundRead(props.town); });
  const alerts = createMemo(() => warnings(game()));
  const selected = createMemo(() => game().deeds.find(d => d.site === chosen()) ?? game().deeds[0]);
  const mapped = createMemo(() => sites().find(s => s.id === pin()));
  // What Pip means: a paper in the cabinet, a rock on the plot, or a deed of hers.
  createEffect(
    () => props.ui.aim(),
    aim => {
      if (!aim) return;
      if (game().deeds.some(deed => deed.site === aim)) {
        choose(aim);
        setView('deeds');
      } else if (isRock(aim)) setView('finds');
      else if (siteOf(aim)) setView('sites');
    },
  );
  const onTab = (next: View) => {
    pick(undefined);
    setView(next);
  };
  function showDeed(id: string) {
    inspect(undefined);
    choose(id);
    onTab('deeds');
    office.closest('.uc-town-body')?.scrollTo(0, 0);
  }
  return (
    <div ref={office} class="uc-office uc-counter uc-claims">
      <CounterTabs label={placeName(towns[props.town], 'claims')} tabs={isMoonTown(props.town) ? tabs.filter((tab) => tab.id === 'sites' || tab.id === 'deeds') : tabs} active={view()} onTab={onTab} ui={props.ui} />
      <Show when={props.town === COMPANY_TOWN}>
        <div class="uc-co uc-co-counter" data-part="register">
          <Show when={game().company} fallback={<CharterCard game={game()} run={act} />}>{company => <>
            <ViCard game={game()} run={act} />
            <button class="uc-counter-action" data-quiet onClick={() => props.ui.boardThen(() => props.ui.setBoard('company'))}><Icon name="company" size={18} />The books of {company().name}</button>
          </>}</Show>
        </div>
      </Show>
      <For each={alerts()} keyed={jump => jump.id}>{jump =>
        <article class="uc-jump-alert">
          <strong><Icon name="raider" /> {jump().crew} · {siteOf(jump().site)?.name}</strong>
          <p>{jump().met ? 'Jumpers at the bunker.' : 'Jumpers due in ' + spoken(jump().due - now()) + '.'}
            {' '}{jump().left ? 'You’ve agreed to give up part of the bunker. They’re still coming.' :
              'Meet them there, post a guard or give up part of the bunker.'} You keep the deed.</p>
          <Show when={view() !== 'deeds' || selected()?.site !== jump().site}>
            <button class="uc-counter-action" onClick={() => showDeed(jump().site)}>View deed</button>
          </Show>
          <Show when={!jump().left && !jump().met}>
            <button class="uc-counter-action" data-quiet onClick={() => {
              const id = jump().id;
              act(g => takeLoss(g, id));
            }}>Let them have it</button>
          </Show>
        </article>
      }</For>
      <Show when={view() === 'sites'}>
        <Show when={towns[props.town].cabinet?.unchecked}>
          <p class="uc-counter-note">Deeds here are unregistered. Only this table takes them back.</p>
        </Show>
        <MoonGroups sites={sites()} on={isMoonTown(props.town)}>{some => <div class="uc-office-grid">
          <For each={some()} fallback={<p class="uc-counter-note">{isMoonTown(props.town) ? 'All the ground here is ours.' : 'No sites for sale today. Listings change every ' + LISTING_DAYS + ' days.'}</p>}>{site =>
            <article class="uc-office-card uc-contract uc-site" data-pick={props.pick === site.id} aria-label={site.name}>
              <div class="uc-job-preview">
                <Show when={moonSite(site.id)} fallback={<img src={freightOf(site.ore).small} alt="" />}>{moon => <MoonFace site={moon()} size={60} />}</Show>
                <div class="uc-job-pay"><b>{cr(priceOf(game(), site))}</b><small>Grade {site.grade}</small></div>
              </div>
              <div class="uc-job-name">
                <strong>{site.name}</strong>
                <span><i class="sd-planet" data-id={site.near} aria-hidden="true" /> {locationOf(site)}</span>
              </div>
              <div class="uc-site-yield">
                <span>{goodsNames[site.ore]}</span>
                <b>{knownRange(game(), site).join('–')} pods</b>
                <small data-risk={site.risk}>{risks[site.risk]}</small>
              </div>
              <button class="uc-job-more" aria-haspopup="dialog" aria-label={'Details for ' + site.name} onClick={() => inspect(site)}>
                Details <Glyph name="right" size={16} />
              </button>
            </article>
          }</For>
        </div>}</MoonGroups>
      </Show>
      <Show when={view() === 'finds'}><Finds deck={props.deck} ui={props.ui} pick={props.pick} onFiled={showDeed} onBrowse={() => onTab('sites')} /></Show>
      <Show when={view() === 'map'}>
        <OfficeDrawing title="Table map"><BeltMap game={game()} onPick={pick} /></OfficeDrawing>
        <Show when={mapped()}>{site =>
          <button class="uc-counter-action" aria-haspopup="dialog" onClick={() => inspect(site())}>
            Details for {site().name} <Glyph name="right" />
          </button>
        }</Show>
        <Show when={game().deeds.find(d => d.site === pin())}>{deed =>
          <button class="uc-counter-action" onClick={() => showDeed(deed().site)}>View deed · {siteOf(deed().site)!.name}</button>
        }</Show>
      </Show>
      <Show when={view() === 'deeds'}>
        <Show when={isMoonTown(props.town) ? game().deeds.length - deedsNear(game()) : deedsNear(game())}>{n => <p class="uc-counter-note">{n()} of {MAX_DEEDS} deeds{isMoonTown(props.town) ? ' outside the belt' : ''}</p>}</Show>
        <Show when={game().deeds.length > 1}>
          <label class="uc-deed-select">Site
            <select value={selected()?.site} onChange={event => choose(event.currentTarget.value)}>
              <For each={game().deeds} keyed={d => d.site}>{d =>
                <option value={d().site}>{siteOf(d().site)!.name}</option>
              }</For>
            </select>
          </label>
        </Show>
        <Show when={selected()?.site} keyed fallback={
          <div class="uc-job-empty">
            <Icon name="deed" size={32} /> No deeds in hand.
            <button onClick={() => onTab('sites')}>Browse sites <Glyph name="right" /></button>
          </div>
        }>{id => <Holding office={props} deed={selected()!} site={siteOf(id)!} />}</Show>
        <For each={props.handed}>{back => <Deed game={game()} deed={back.deed} back={back} />}</For>
      </Show>
      <Show when={details()} keyed>{site =>
        <SiteDetails office={props} site={site} listed={sites().includes(site)}
          onClose={() => inspect(undefined)} onBuy={() => showDeed(site.id)} />
      }</Show>
    </div>
  );
}

function SiteDetails(props: { office: OfficeProps; site: Site; listed: boolean; onClose: () => void; onBuy: () => void }) {
  let dialog!: HTMLDialogElement;
  const { game, act, last } = usePlay(() => props.office.deck, () => props.office.ui);
  const site = () => props.site;
  const budget = createMemo(() => claimBudget(game(), site()));
  const unchecked = () => towns[props.office.town].cabinet?.unchecked;
  const blocked = () => !props.listed ? 'This site is no longer for sale.' : deedsBeside(game(), site().id) >= MAX_DEEDS
    ? 'Deed limit reached. Hand one back first.' : budget().price > game().purse ? cr(budget().price - game().purse) + ' short for the deed.' : undefined;
  const [reply, setReply] = createSignal('');
  function run(move: typeof look) {
    const id = site().id;
    const made = act(g => move(g, id));
    if (made && move === buyClaim) return props.onBuy();
    const answer = apart(last());
    setReply(answer.figure || answer.words);
  }
  /** To the bridge, and from there down to the ground. */
  function see() {
    const { id } = site(), { ui } = props.office;
    close();
    props.office.onLeave();
    ui.setBoard(undefined);
    ui.visit(id);
  }
  const close = () => dialog.close();
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, close);
    return () => { close(); release(); };
  });
  return (
    <dialog ref={dialog} class="uc-job-dialog uc-site-details" aria-label={'Details for ' + site().name}
      onClose={() => props.onClose()} onClick={e => { if (e.target === dialog) close(); }}>
      <header>
        <img src={freightOf(site().ore).small} alt="" />
        <div><small>{goodsNames[site().ore]} · Grade {site().grade}</small><h3>{site().name}</h3></div>
        <button aria-label="Close details" onClick={close}><Glyph name="close" size={20} /></button>
      </header>
      <div class="uc-job-body">
        <div class="uc-site-yield">
          <span>{whereOf(site())}</span>
          <b>{game().assays[site().id] ? 'Read' : 'Listed'} at {knownRange(game(), site()).join('–')} pods</b>
          <small data-risk={site().risk}>{risks[site().risk]}</small>
        </div>
        <Show when={reply()}><p aria-live="polite">{reply()}</p></Show>
        <GroundFacts site={site().id} />
        <Show when={moonSite(site().id) && !visitHold(game(), site().id)}>
          <CounterOrder icon="seen" label="Look at the ground" note="From where the rig would stand. The office is open when you come back." onOrder={see} />
        </Show>
        <CounterOrder icon="deed" label="Read the paper" note={game().assays[site().id] ? 'Review the original listing.' :
          'A prospector aboard can narrow the range for free.'} onOrder={() => run(look)} />
        <CounterOrder icon="bench" label="Buy an assay" price={assayFee(site(), game())} purse={game().purse}
          note={span(ASSAY_HOURS * HOUR) + ' · Within 10% of the reserve'}
          off={unchecked() ? 'Assays are available at Occator and Rheasilvia.' : !props.listed ? 'Listing expired' :
            assayed(game(), site()) ? 'Already assayed' : undefined} onOrder={() => run(assay)} />
        <Show when={site().near === game().world && game().craft.some(c => canMine(c.kind))}>
          <div class="uc-job-costs">
            <strong>First dig budget</strong>
            <span>Deed <b>{cr(budget().price)}</b></span>
            <Show when={budget().pack}><span>Drill pack <b>{cr(budget().pack)}</b></span></Show>
            <Show when={budget().dues}><span>Port and crew <b>{cr(budget().dues)}</b></span></Show>
            <span data-loss={budget().left < 0}>{budget().left < 0 ? 'Short' : 'Left after costs'} <b>{cr(Math.abs(budget().left))}</b></span>
          </div>
        </Show>
        <Show when={unchecked()}><p class="uc-job-blocked">Unregistered deed. Only Pallas Freehold takes it back.</p></Show>
        <Show when={blocked()}>{reason => <p class="uc-job-blocked">{reason()}</p>}</Show>
      </div>
      <footer>
        <div><small>Deed price</small><b>{cr(budget().price)}</b></div>
        <button disabled={!!blocked()} onClick={() => run(buyClaim)}>Buy the claim</button>
      </footer>
    </dialog>
  );
}

function Holding(props: { office: OfficeProps; deed: Claim; site: Site }) {
  const { game, act } = usePlay(() => props.office.deck, () => props.office.ui);
  const store = createMemo(() => bunker(game(), props.deed));
  const id = () => props.site.id;
  function order(move: typeof buildOutpost) {
    const site = id();
    act(g => move(g, site));
  }
  function chart() {
    const world = props.site.near;
    props.office.onLeave();
    props.office.ui.setBoard(undefined);
    props.office.deck.course(world);
  }
  return (
    <>
      <Deed game={game()} deed={props.deed} onChart={chart} />
      <Show when={store()} fallback={
        <Show when={!isRock(id())} fallback={<p class="uc-counter-note">Builders don’t go out to a rock this new. Buy the parts of a rig at the outfitter, then raise it from the Belt board.</p>}>
        <CounterOrder icon="yard" label="Build an outpost" price={outpostPrice(props.site)} purse={game().purse}
          note={OUTPOST_RATE + ' pods a day · Ready in ' + span(OUTPOST_HOURS * HOUR)} off={outpostHold(game(), id())}
          onOrder={() => order(buildOutpost)} />
        </Show>
      }>{b => <>
        <section class="uc-supply">
          <header><Icon name="pod" size={25} />
            <div><h3>Outpost bunker</h3><small>{b().pace} · {risks[b().risk]}</small></div>
            <strong>{b().pods} / {b().size}</strong>
          </header>
          <div class="uc-level"><i style={{ width: b().pods / b().size * 100 + '%' }} /></div>
          <CounterOrder icon="cradle" label="Bring up the bunker"
            off={b().building ? 'Ready in ' + left(b().hoursToStand * HOUR) : collectHold(game(), id())}
            onOrder={() => order(collect)} />
        </section>
        <Show when={props.deed.outpost?.tug}>
          <section class="uc-supply">
            <header><Icon name="wren" size={25} /><div><h3>{tugName(id())}, our tug</h3><small>{tugLine(game(), props.deed, game().at)}</small></div></header>
          </section>
        </Show>
        <CounterOrder icon="convoy" label={b().guarded ? 'Extend guard' : 'Post a guard'}
          note={(b().guarded ? daysOf(Math.ceil(b().guardDays)) + ' left · Add ' : '') + daysOf(GUARD_DAYS) + ' at ' + cr(GUARD_FEE) + ' per day'}
          price={GUARD_FEE * GUARD_DAYS} purse={game().purse} off={guardHold(game(), id())} onOrder={() => order(hireGuard)} />
        <For each={shelf.filter(work => !props.deed.outpost?.works.includes(work))}>{work =>
          <CounterOrder icon={work === 'tug' ? 'wren' : 'bench'} meant={work === 'tug' && props.office.pick === id()} label={works[work].name} note={workDoes(game(), props.deed, work)} price={works[work].price}
            purse={game().purse} off={workHold(game(), id(), work)} onOrder={() => {
              const site = id();
              act(g => addWork(g, site, work));
            }} />
        }</For>
      </>}</Show>
      <ReturnOrder label="Hand the deed back" price={sellBackValue(game(), props.deed)} off={sellBackHold(game(), props.deed)}
        note={props.deed.outpost ? 'The outpost goes with the deed.' : props.deed.state === 'empty' ? 'Worked out' : 'Still being worked'}
        onConfirm={() => props.office.onHandBack(props.deed)} />
    </>
  );
}
