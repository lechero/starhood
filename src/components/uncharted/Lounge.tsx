import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { HullDrawing, HullIcon } from '~/components/viewer/HullView';
import { displayDesign } from '~/lib/flight/registry';
import { hoursLeft } from '~/lib/uncharted/game';
import { nextStep, payOf } from '~/lib/uncharted/jobs';
import { bestTeam, postings, askOf, signJoint, teamFor, type Posting } from '~/lib/uncharted/joint';
import { DRINK, drink, dueNext, guestsAt, news, newsHeard, relayHold, relayOf, takeOver, type Guest } from '~/lib/uncharted/lounge';
import { flagSay, loungeSay, troubleSay, type Topic } from '~/lib/uncharted/lounge-words';
import { jointJob, visitorStanding } from '~/lib/uncharted/partners';
import { ranks } from '~/lib/uncharted/reputation';
import { LOUNGE, type StationScene } from '~/lib/uncharted/stations';
import { towns } from '~/lib/uncharted/towns';
import { cr, daysOf, type Did, type Game } from '~/lib/uncharted/types';
import { cargoOf, flagOf, sideNames, stationNamed, visitorHulls, visitorOf, type Flag, type Visitor } from '~/lib/uncharted/visitors';
import { goodsNames } from '~/lib/uncharted/goods';
import { Seal } from './OwnerOffice';
import { captainPicture } from './captain-art';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './lounge.css';

// The Lounge: every captain at the berths, at one table. Pick one to talk, to
// look over the ship, or to take a run off their hands. The big table has the
// contracts that need more than one ship.

type View = 'captains' | 'joint';
const placeOf = (key: string) => {
  const scene = stationNamed(key)!;
  return scene.name + ', ' + towns[scene.town].worldName;
};
const shipDesign = (v: Visitor, load = .8) => displayDesign(visitorHulls[v.berth].hull, load);
const leaves = (game: Game, guest: Guest) => guest.withUs === 'sailing' ? 'Sails with you'
  : guest.withUs ? 'Waits to be paid' : 'Leaves in ' + hoursLeft(guest.until - game.at);

/** The room, with everybody in it who is in port. Press a face to talk. */
export function LoungeArt(props: { guests: readonly Guest[]; guest?: string; pick: (id: string) => void }) {
  return (
    <>
      <img class="uc-art" src="/uncharted/interiors/hub-bar.webp" alt="The Lounge" />
      <div class="uc-crowd" data-talking={!!props.guest}>
        <For each={props.guests} keyed={g => g.visitor.id}>{guest => (
          <button aria-pressed={props.guest === guest().visitor.id ? 'true' : 'false'} aria-label={'Talk to Captain ' + guest().visitor.name} onClick={() => props.pick(guest().visitor.id)}>
            <img src={captainPicture(guest().visitor)} alt="" draggable="false" />
          </button>
        )}</For>
      </div>
    </>
  );
}

export function LoungeDoor(props: { count: number; ready: boolean; enter: () => void }) {
  return (
    <button class="uc-owner-door" data-place="lounge" aria-keyshortcuts="8" style={{ '--charter': '#ff9ed2' }} onClick={() => props.enter()}>
      <span class="uc-lounge-mark"><Icon name="lounge" size={24} /></span>
      <span><small>{LOUNGE}</small><strong>{props.count ? props.count + (props.count === 1 ? ' captain' : ' captains') + ' in port' : 'Nobody in port'}</strong></span>
      <Show when={props.ready} fallback={<kbd>8</kbd>}><b>Run on offer</b></Show>
      <Glyph name="right" size={18} />
    </button>
  );
}

function FlagChip(props: { flag: Flag }) {
  const flag = () => flagOf(props.flag);
  return (
    <span class="uc-flag" data-side={flag().side} style={{ '--flag': flag().ink }} title={sideNames[flag().side]}>
      <Icon name={flag().side === 'government' ? 'reputation' : flag().side === 'corporation' ? 'decks' : 'wren'} size={13} />
      {flag().name}
    </span>
  );
}

function Standing(props: { game: Game; id: string; partner: boolean }) {
  const known = createMemo(() => visitorStanding(props.game, props.id));
  return (
    <div class="uc-trust" aria-label={known().rank.name + ' · ' + known().points + ' trust'}>
      <strong>{known().memory ? known().rank.name : props.partner ? 'New partner' : 'Never met'}</strong>
      <span aria-hidden="true"><For each={ranks}>{(_, i) => <i data-on={!!known().memory && i() <= known().index} />}</For></span>
      <small>{known().next ? (known().next!.points - known().points) + ' trust to ' + known().next!.name : 'As good as it gets'}</small>
    </div>
  );
}

/** A docked ship in one line. */
function DockedShip(props: { game: Game; guest: Guest; open: () => void }) {
  const who = () => props.guest.visitor;
  const relay = createMemo(() => relayOf(props.game, props.guest));
  return (
    <button class="uc-docked" style={{ '--flag': who().paint }} onClick={() => props.open()}>
      <img src={captainPicture(who())} alt="" width="60" height="67" draggable="false" />
      <span>
        <strong>{who().name}</strong>
        <small>{who().ship} · {visitorHulls[who().berth].job}</small>
        <FlagChip flag={who().flag} />
      </span>
      <span class="uc-docked-end">
        <HullIcon design={shipDesign(who())} accent={who().paint} class="uc-docked-hull" />
        <Show when={!props.guest.withUs && relay()} fallback={<small>{leaves(props.game, props.guest)}</small>}>
          {offer => <b>Run on offer · {cr(payOf(props.game, offer().offer))}</b>}
        </Show>
      </span>
    </button>
  );
}

/** The ships at the other berths, as a row of faces on the board aboard. */
export function DockedHere(props: { game: Game; station: StationScene; open: (id: string) => void }) {
  const guests = createMemo(() => guestsAt(props.game, props.station.key));
  return (
    <Show when={guests().length}>
      <section class="uc-docked-here" aria-label="Ships docked here">
        <h3>Docked here · {guests().length}</h3>
        <div>
          <For each={guests()} keyed={g => g.visitor.id}>{guest => {
            const who = () => guest().visitor;
            const offers = createMemo(() => !guest().withUs && !!relayOf(props.game, guest()));
            return (
              <button style={{ '--flag': who().paint }} data-offers={offers() || undefined} onClick={() => props.open(who().id)}
                aria-label={who().ship + ' · Captain ' + who().name + ' · ' + flagOf(who().flag).name + (offers() ? ' · Has a run to pass on' : '')}>
                <img src={captainPicture(who())} alt="" draggable="false" />
                <strong>{who().ship}</strong>
                <span>{sideNames[flagOf(who().flag).side]}</span>
              </button>
            );
          }}</For>
        </div>
      </section>
    </Show>
  );
}

const topics = [
  { id: 'ship', label: 'Your ship' }, { id: 'route', label: 'Where bound?' }, { id: 'flag', label: 'Your flag?' },
] as const;

export function Lounge(props: { deck: DeckFrame; ui: Ui; station: StationScene }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [view, setView] = createSignal<View>('captains');
  // Who is asked along, kept while the captain goes round the table.
  const [team, setTeam] = createSignal<string[]>([]);
  const [open, setOpen] = createSignal<string>();
  const guests = createMemo(() => guestsAt(game(), props.station.key));
  const guest = createMemo(() => guests().find(g => g.visitor.id === props.ui.guest()));
  // A captain can leave port while we talk. The page reads the last one until it has gone back to the list.
  const shown = createMemo<Guest | undefined>(last => guest() ?? last);
  const due = createMemo(() => dueNext(game(), props.station.key).slice(0, 2));
  const list = createMemo(() => postings(game(), props.station.key));
  const inHand = createMemo(() => jointJob(game()));
  const paying = () => guests().some(g => g.withUs === 'unpaid');

  function talk(id?: string) {
    props.ui.setSaid('');
    props.ui.setGuest(id);
  }
  function show(next: View) {
    talk();
    setView(next);
  }

  return (
    <div class="uc-office uc-lounge">
      <nav aria-label={LOUNGE}>
        <button aria-pressed={view() === 'captains' ? 'true' : 'false'} onClick={() => show('captains')}>
          <Icon name="crew" /> Captains <b>{guests().length}</b>
        </button>
        <button aria-pressed={view() === 'joint' ? 'true' : 'false'} onClick={() => show('joint')}>
          <Icon name="convoy" /> Joint contracts <b>{list().length}</b>
        </button>
      </nav>

      <Show when={view() === 'captains'}>
        <Show when={guest()} fallback={
          <>
            <div class="uc-docked-list">
              <For each={guests()} keyed={g => g.visitor.id} fallback={
                <p class="uc-lounge-empty">Every small-ship berth is empty. The next ship is due in {due()[0] ? hoursLeft(due()[0].since - game().at) : 'a while'}.</p>
              }>
                {g => <DockedShip game={game()} guest={g()} open={() => talk(g().visitor.id)} />}
              </For>
            </div>
            <Show when={due().length}>
              <div class="uc-due">
                <strong>Due next</strong>
                <For each={due()} keyed={v => v.visitor.id + v.call}>{v => (
                  <span><i style={{ background: v().visitor.paint }} />{v().visitor.ship}
                    <small>{visitorHulls[v().berth].job} · in {hoursLeft(v().since - game().at)}</small></span>
                )}</For>
              </div>
            </Show>
          </>
        }>
          <Captain game={game()} guest={shown()!} ui={props.ui} act={act} back={() => talk()}
            along={!inHand() && !shown()!.withUs && list().length > 0} ask={() => {
              const who = shown()!;
              const { id } = who.visitor;
              const p = list().find(x => !askOf(game(), x, who).hold) ?? list()[0];
              show('joint');
              setOpen(p.id);
              setTeam([id]);
            }} />
        </Show>
      </Show>

      <Show when={view() === 'joint'}>
        <Show when={inHand()} fallback={
          <>
            <p class="uc-lounge-lead">Loads too big for one ship. You sign, the captains in port carry a share, and what is left of the price is yours.</p>
            <For each={list()} keyed={p => p.id} fallback={<p class="uc-lounge-empty">The big table is empty. New contracts come with the next job postings.</p>}>
              {p => <Contract game={game()} station={props.station.key} posting={p()} guests={guests()} open={open() === p().id}
                team={open() === p().id ? team() : []} setTeam={setTeam} toggle={() => {
                  setOpen(open() === p().id ? undefined : p().id);
                  setTeam([]);
                }} sign={() => {
                  const { key } = props.station, id = p().id, ids = team();
                  if (act(g => signJoint(g, key, id, ids))) setTeam([]);
                }} />}
            </For>
          </>
        }>{job => (
          <section class="uc-joint" data-signed>
            <header><Icon name="convoy" size={26} /><div><small>Signed · {job().client}</small><h3>{job().title}</h3></div></header>
            <div class="uc-crew-row">
              <For each={job().joint!.partners} keyed={p => p.id}>{p => (
                <span><Show when={visitorOf(p().id)}>{v => <img src={captainPicture(v())} alt="" />}</Show>{p().ship}<small>{cr(p().share)}</small></span>
              )}</For>
            </div>
            <p>{nextStep(game(), job())}. {paying() ? 'They are docked here too, and wait for their shares.' : 'They cast off when you do, and collect their shares at the far end.'}</p>
            <dl class="uc-sums"><dt>Your part</dt><dd>{cr(payOf(game(), job()))}</dd><dt>Bond back</dt><dd>{cr(job().bond ?? 0)}</dd></dl>
          </section>
        )}</Show>
      </Show>
    </div>
  );
}

/** What a captain says before anything is asked. */
function opening(game: Game, guest: Guest) {
  const { memory, index } = visitorStanding(game, guest.visitor.id);
  const topic: Topic = guest.landed && guest.withUs !== 'sailing' ? 'landed' : index >= 2 ? 'friend' : memory ? 'again' : 'hello';
  return loungeSay(guest.visitor, topic, guest.call, { ours: game.name });
}

function Captain(props: { game: Game; guest: Guest; ui: Ui; act: ReturnType<typeof usePlay>['act']; back: () => void; along: boolean; ask: () => void }) {
  const who = () => props.guest.visitor;
  const sheet = () => visitorHulls[who().berth];
  const cargo = createMemo(() => cargoOf(props.guest));
  const relay = createMemo(() => props.guest.withUs ? undefined : relayOf(props.game, props.guest));
  const hold = createMemo(() => {
    const offer = relay();
    return offer && relayHold(props.game, offer);
  });
  const memory = () => props.game.visitors?.[who().id];
  const bound = () => {
    const job = props.guest.withUs === 'sailing' && jointJob(props.game);
    return job ? towns[job.to].name + ', ' + towns[job.to].worldName : placeOf(props.guest.other);
  };
  const load = () => {
    const lot = cargo();
    if (!sheet().pods) return 'None. Patrol stores';
    if (props.guest.withUs) return 'Part of our load';
    return lot ? lot.pods + ' pods · ' + goodsNames[lot.goods] : 'Unloaded';
  };
  const treated = () => memory()?.drink === props.guest.call;
  function move(made: (game: Game, station: string, id: string) => Did) {
    const { station, visitor } = props.guest;
    props.act(g => made(g, station, visitor.id));
  }
  function say(topic: (typeof topics)[number]['id']) {
    const { visitor, call, other, until, docks, withUs, landed } = props.guest;
    if (topic === 'flag') return props.ui.setSaid(flagSay(visitor));
    const words = topic === 'ship' ? topic : withUs === 'sailing' ? 'along' : landed ? 'home' : 'route';
    props.ui.setSaid(loungeSay(visitor, words, call, {
      ours: props.game.name, to: withUs === 'sailing' ? bound() : placeOf(other),
      leaves: hoursLeft(until - props.game.at), docks: hoursLeft(docks - props.game.at),
    }));
  }
  return (
    <section class="uc-captain" style={{ '--flag': who().paint }} aria-label={'Captain ' + who().name}>
      <div class="uc-speech">
        <img src={captainPicture(who())} alt="" width="300" height="336" draggable="false" />
        <div>
          <h3>{who().name}</h3>
          <small>Captain of {who().ship}</small>
          <FlagChip flag={who().flag} />
          <p aria-live="polite">“{props.ui.said() || opening(props.game, props.guest)}”</p>
        </div>
      </div>
      <div class="uc-ask">
        <For each={topics}>{t => <button onClick={() => say(t.id)}>{t.label}</button>}</For>
        <button disabled={newsHeard(props.game, props.guest)} onClick={() => move(news)}>
          <Icon name="story" size={17} /> {newsHeard(props.game, props.guest) ? 'News heard' : 'Any news?'}
        </button>
        <button disabled={treated()} onClick={() => move(drink)}>
          <Icon name="bar" size={17} /> {treated() ? 'Cheers' : 'Buy a drink · ' + cr(DRINK)}
        </button>
      </div>
      <Standing game={props.game} id={who().id} partner={!!props.guest.withUs} />

      <Show when={relay()}>{offer => (
        <article class="uc-relay">
          <header><Icon name="pod" size={22} /><div><small>A run to pass on</small><strong>{offer().offer.title}</strong></div>
            <b>{cr(payOf(props.game, offer().offer))}</b></header>
          <p>“{troubleSay(who(), offer().trouble, props.guest.call)}”</p>
          <div class="uc-relay-facts">
            <Show when={offer().offer.pods}><span><Icon name="pod" size={15} />{offer().offer.pods} pods</span></Show>
            <Show when={offer().offer.heads}><span><Icon name="cabin" size={15} />{offer().offer.heads} aboard</span></Show>
            <span><Icon name="clock" size={15} />{daysOf(offer().offer.days)}</span>
            <span>{Math.round(offer().cut * 100)}% finder’s cut taken off</span>
          </div>
          <button class="uc-go" disabled={!!hold()} onClick={() => move(takeOver)}>
            {hold() ?? 'Take it over'}
          </button>
        </article>
      )}</Show>
      <Show when={props.along}>
        <button class="uc-along" onClick={() => props.ask()}><Icon name="convoy" size={20} /> Ask {who().name.split(' ')[0]} along on a joint contract <Glyph name="right" /></button>
      </Show>

      <article class="uc-ship-card">
        <header><div><small>{sheet().hull} class · {sheet().job} · {who().crew} aboard</small><h3>{who().ship}</h3></div><small>{leaves(props.game, props.guest)}</small></header>
        <div class="uc-ship-view"><HullDrawing design={shipDesign(who())} accent={who().paint} interactive /></div>
        <dl>
          <div><dt>Bound for</dt><dd>{bound()}</dd></div>
          <div><dt>Cargo</dt><dd>{load()}</dd></div>
          <div><dt>Hold</dt><dd>{sheet().pods ? sheet().pods + ' pods' : 'None'}</dd></div>
          <div><dt>Guns</dt><dd>{sheet().guns || 'None'}</dd></div>
          <div><dt>Drive</dt><dd>{sheet().drive} g</dd></div>
          <div><dt>Hull</dt><dd>{who().hull}%</dd></div>
        </dl>
      </article>
      <button class="uc-lounge-back" onClick={() => props.back()}><Glyph name="left" size={18} /> All captains</button>
    </section>
  );
}

function Bar(props: { label: string; have: number; need: number; own: number }) {
  return (
    <div class="uc-need" data-met={props.have >= props.need}>
      <span>{props.label}<b>{Math.min(props.have, 99)} / {props.need}</b></span>
      <div><i style={{ width: Math.min(100, 100 * props.own / Math.max(1, props.need)) + '%' }} /><i style={{ width: Math.min(100, 100 * props.have / Math.max(1, props.need)) + '%' }} /></div>
    </div>
  );
}

function Contract(props: {
  game: Game; station: string; posting: Posting; guests: readonly Guest[]; open: boolean;
  team: string[]; setTeam: (ids: string[]) => void; toggle: () => void; sign: () => void;
}) {
  const p = () => props.posting;
  const team = createMemo(() => teamFor(props.game, props.station, p(), props.team));
  const best = createMemo(() => props.open ? bestTeam(props.game, props.station, p()) : undefined);
  const flip = (id: string) => props.setTeam(props.team.includes(id) ? props.team.filter(x => x !== id) : [...props.team, id]);
  const mine = () => payOf(props.game, { pay: Math.max(0, team().net) } as Parameters<typeof payOf>[1]);
  return (
    <section class="uc-joint" data-open={props.open} style={{ '--charter': p().owner.ink }}>
      <button class="uc-joint-head" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.toggle()}>
        <Seal owner={p().owner} />
        <span><small>{p().owner.name}</small><strong>{p().title}</strong></span>
        <b>{cr(p().price)}<small>whole price</small></b>
        <span class="uc-relay-facts">
          <span><Icon name="pod" size={15} />{p().pods} pods</span>
          <Show when={p().guns}><span><Icon name="hull" size={15} />{p().guns} guns</span></Show>
          <span><Icon name="clock" size={15} />{daysOf(p().days)}</span>
        </span>
      </button>
      <Show when={props.open}>
        <div class="uc-team">
          <div class="uc-team-top"><strong>Who comes along?</strong>
            <Show when={best()} fallback={<small>Nobody in port can fill this today.</small>}>
              {ids => <button onClick={() => props.setTeam(ids())}>Pick the best team</button>}
            </Show>
          </div>
          <For each={props.guests} keyed={g => g.visitor.id}>{guest => {
            const ask = createMemo(() => askOf(props.game, p(), guest()));
            const id = () => guest().visitor.id;
            const picked = () => props.team.includes(id());
            return (
              <button class="uc-ally" aria-pressed={picked() ? 'true' : 'false'} disabled={!!ask().hold && !picked()} style={{ '--flag': guest().visitor.paint }} onClick={() => flip(id())}>
                <img src={captainPicture(guest().visitor)} alt="" />
                <span><strong>{guest().visitor.ship}</strong>
                  <small>{ask().hold ?? [guest().visitor.name, ...ask().why].join(' · ')}</small>
                  <Show when={!ask().hold}>
                    <span class="uc-relay-facts">
                      <Show when={ask().pods}><span><Icon name="pod" size={14} />+{ask().pods} pods</span></Show>
                      <Show when={ask().guns}><span><Icon name="hull" size={14} />+{ask().guns} {ask().guns === 1 ? 'gun' : 'guns'}</span></Show>
                      <Show when={guest().berth === 'courier'}><span><Icon name="clock" size={14} />+4 days</span></Show>
                    </span>
                  </Show>
                </span>
                <Show when={!ask().hold}><b>{cr(ask().share)}</b></Show>
              </button>
            );
          }}</For>
          <div class="uc-needs">
            <Bar label="Pods" have={team().pods} own={team().pods - team().partners.reduce((n, a) => n + a.pods, 0)} need={p().pods} />
            <Show when={p().guns}><Bar label="Guns" have={team().guns} own={team().ownGuns} need={p().guns} /></Show>
          </div>
          <dl class="uc-sums">
            <dt>Whole price</dt><dd>{cr(p().price)}</dd>
            <dt>Their shares</dt><dd>−{cr(team().shares)}</dd>
            <Show when={mine() > team().net}><dt>Your crew’s bonus</dt><dd>+{cr(mine() - team().net)}</dd></Show>
            <dt data-total>Yours, with {team().own} pods aboard</dt><dd data-total>{cr(mine())}</dd>
            <dt>Bond now, back on delivery</dt><dd>{cr(p().bond)}</dd>
          </dl>
          <button class="uc-go" disabled={!!team().hold} onClick={() => props.sign()}>{team().hold ?? 'Sign for ' + cr(p().price)}</button>
        </div>
      </Show>
    </section>
  );
}
