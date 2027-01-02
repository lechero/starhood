import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { cutRoom, baseOf, kitWords, raiseRig, rigHold } from '~/lib/uncharted/bases';
import { doStep, stepName, type Step } from '~/lib/uncharted/belt-advice';
import { dig, digHold, knownRange, leftIn, officeHere, recall, rockUnder, siteOf, trip } from '~/lib/uncharted/claims';
import { isMoonSite, moonOf } from '~/lib/uncharted/moon-sites';
import { pipPortrait } from '~/lib/uncharted/faces';

import { goodsNames } from '~/lib/uncharted/goods';
import { bunker, collect, collectHold, collectPay, earnings, outpostPrice, restTug, tugName, tugWeek, warnings, workDoes, workHold, works } from '~/lib/uncharted/outposts';
import { spotName } from '~/lib/uncharted/anchorages';
import { isBeltPlace } from '~/lib/uncharted/belt-chart';
import { looking, looks, reachHere } from '~/lib/uncharted/belt-scout';
import { byRadio, errandName, file, fileFee, findsAt, findWord, regionsHere, seenWords, survey, surveyHold, surveyHours, unseen, type FindRow } from '~/lib/uncharted/prospecting';
import { signs } from '~/lib/uncharted/rock-veins';
import { dronesOut, groundMap, recallDrones } from '~/lib/uncharted/soundings';
import { oreInk } from '~/lib/uncharted/rock-look';
import { classes, surelySolid, type Region } from '~/lib/uncharted/rocks';
import { tugLine, visitHold } from '~/lib/uncharted/rock-site';
import { RIG, RIG_HOURS } from '~/lib/uncharted/rooms';
import { canMine } from '~/lib/uncharted/ship';
import { flying } from '~/lib/uncharted/shuttle-roster';
import { towns, townOn } from '~/lib/uncharted/towns';
import { HOUR, cr, daysOf, type Deed, type Did, type Game, type PlaceId, type RoomId } from '~/lib/uncharted/types';
import { Glyph } from '~/components/ui/icons';
import { BeltDial, DialKey } from './BeltDial';
import { BoardBlank } from './BoardHead';
import { GangCall } from './Comets';
import { callsLine, drillCalls, hasDrill } from '~/lib/uncharted/drill';
import { drillLine } from '~/lib/uncharted/drill-look';
import { Icon } from './icons';
import { RigCrates } from './FabBench';
import { Plants, Resources } from './Resources';
import { ReachList } from './Scouting';
import { StepKey } from './StepKey';
import { RockCut, RockFace } from './RockDrawing';
import { usePlay, type Ui } from './play';
import { left, span, spoken } from '~/lib/uncharted/readings';
import './belt.css';

const risks = { quiet: 'Quiet lane', watched: 'Watched lane', raided: 'Raided lane' };
/** The one reason that closes every key in a list. It is said once, over the list. */
const shared = (holds: (string | undefined)[]) => holds.length > 1 && holds.every((hold) => hold === holds[0]) ? holds[0] : undefined;

const beltWorlds = ['ceres', 'vesta', 'pallas', 'psyche'] as const;

/** The mining desk: where to look, what was found, and what stands on the rocks that are hers. */
export function BeltBoard(props: { deck: DeckFrame; ui: Ui; step?: Step; ashore: (place: PlaceId) => void; office: (site: string) => void }) {
  const { game, act, workOn, now, last, skipOn, watchOn, listen } = usePlay(() => props.deck, () => props.ui);
  let list!: HTMLDivElement;
  const [said, setSaid] = createSignal<{ text: string; at: number; made: boolean }>();
  /** Pip waits for work under way, and skips to its end. */
  const waiting = (step?: Step) => step?.at === 'aboard' && !step.move;
  // An answer is news for ten minutes. A skip makes it history. What was set to work, Pip says himself while he waits for it.
  const told = () => {
    const line = said();
    return line && now() - line.at < 600 && !(line.made && waiting(props.step)) ? line.text : '';
  };
  const world = () => (game().inPort ? game().world : undefined);
  const fields = createMemo(() => regionsHere(game()));
  const [page, setPage] = createSignal<'ground' | 'scout' | 'goods'>('ground');
  /** A row somebody asked for is on the first page. */
  const shown = () => (props.ui.aim() ? 'ground' : page());
  const open = (place: string) => {
    props.ui.setBoard(undefined);
    props.ui.visit(undefined);
    props.ui.showBelt(place);
  };
  const look = () => looking(game());
  const bound = () => {
    const { course } = props.deck.status();
    return course && course.arrival > now() ? course.target : undefined;
  };
  const here = (deed: Deed) => siteOf(deed.site)?.near === world();
  const rocks = createMemo(() => game().deeds.filter((deed) => rockUnder(deed)));
  const moons = createMemo(() => game().deeds.filter((deed) => isMoonSite(deed.site)));
  const papers = createMemo(() => game().deeds.filter((deed) => !rockUnder(deed) && !isMoonSite(deed.site)));
  // What is worth a look first. Plain rock goes to the bottom.
  const finds = createMemo(() => {
    const open = findsAt(game(), fields().length ? world() : undefined).filter((find) => !find.filed);
    return [...open.filter((find) => !find.cored || find.rock.site), ...open.filter((find) => find.cored && !find.rock.site)];
  });
  /** What keeps every craft from digging, whatever the claim. The rows then stay short. */
  const noDig = createMemo(() => {
    const g = game();
    const holds = g.deeds.filter((deed) => leftIn(g, deed) > 0).map((deed) => digHold(g, digger(g, deed.site), deed.site));
    return holds.length === 1 ? holds[0] : shared(holds);
  });
  /** A drill pack is fitted at a yard: where there is one, it is a key away. */
  const packHere = () => !!game().call && towns[game().call!.town].places.includes('yard') && /drill pack/.test(noDig() ?? '');
  const noSurvey = createMemo(() => shared(fields().filter((region) => unseen(game(), region.id)).map((region) => surveyHold(game(), region.id))));
  const tugs = createMemo(() => game().deeds.filter((deed) => deed.outpost?.tug));
  const due = createMemo(() => earnings(game()));
  const out = createMemo(() => game().craft.map((craft, i) => ({ craft, i })).filter(({ craft }) => craft.away));
  /** Make a move. Work on a rock is shown on the rock itself. */
  function run(move: (game: Game) => Did, rock?: string) {
    const made = rock ? workOn(rock, move) : act(move);
    setSaid({ text: last(), at: now(), made });
    if (!made && last()) props.deck.tell(last());
  }
  function follow(step: Step) {
    if (step.at !== 'aboard') return props.ashore(step.at);
    if (step.move === 'sound') return void props.ui.setProspect(step.pick);
    if (step.move) return run((g) => doStep(g, step), step.move === 'survey' || step.move === 'recall' ? undefined : step.pick);
    if (dronesOut(game()) && dronesOut(game())!.rock === step.pick && listen()) return;
    // What is worth waiting for on a rock in sight is worth seeing.
    if (step.pick && inSight(step.pick)) watchOn(step.pick);
    else skipOn();
  }
  // The chart needs the room the board takes. A region picked there opens it again. On a wide screen the outer regions
  // show beside the range that is fitted. A narrow one has to step back, though not so far that the orbits fade.
  function chart() {
    props.ui.setBoard(undefined);
    props.ui.visit(undefined);
    if (fields()[0]?.sign) return open(world()!);
    const spread = matchMedia('(max-width:700px)').matches ? 550 : 450;
    props.deck.fitBand(spread * Math.max(...fields().map((region) => region.far)));
  }
  // Opened from the chart or by Pip, the board starts at what was meant.
  createEffect(
    () => props.ui.aim(),
    (aim) => {
      if (!aim) return;
      requestAnimationFrame(() => {
        const row = list?.querySelector<HTMLElement>('[data-row="' + CSS.escape(aim) + '"]');
        // A rock with rooms is taller than the board: begin at its name.
        row?.scrollIntoView({ block: row.offsetHeight > list.clientHeight * 0.7 ? 'start' : 'center' });
      });
    },
  );
  /** Go and look at a rock. Only one in sight of the berth can be seen. */
  const calls = createMemo(() => drillCalls(game()));
  const inSight = (id: string) => !visitHold(game(), id);
  function see(id: string) {
    props.ui.setBoard(undefined);
    props.ui.visit(id);
  }
  const meant = (id: string) => props.step?.pick === id || props.ui.aim() === id;
  useDeckWord('skip-belt', () => props.step && waiting(props.step));
  return (
    <div class="uc-scroll uc-belt" ref={list}>
      <Show when={props.step}>{(step) =>
        <section class="uc-belt-pip" aria-label="Pip">
          <img src={pipPortrait} alt="" width="52" height="52" />
          <p aria-live="polite">{step().at === 'aboard' ? step().text : step().lead}</p>
          <StepKey label={stepName(game(), step())} town={game().call?.town} skip={waiting(step())} onClick={() => follow(step())} />
        </section>
      }</Show>
      <nav class="uc-belt-tabs" aria-label="The Belt board">
        <For each={[{ key: 'ground' as const, name: 'Our ground' }, { key: 'scout' as const, name: 'Scouting' }, { key: 'goods' as const, name: 'Resources' }]}>{(tab) =>
          <button aria-pressed={shown() === tab.key ? 'true' : 'false'} onClick={() => { props.ui.setAim(undefined); setPage(tab.key); list.scrollTop = 0; }}>{tab.name}</button>
        }</For>
      </nav>
      <Show when={told()}><p class="uc-told" aria-live="polite">{told()}</p></Show>
      <Show when={shown() !== 'goods'}><GangCall game={game()} open={open} /></Show>

      <Show when={shown() === 'goods'}><Resources deck={props.deck} ui={props.ui} run={run} /></Show>
      <Show when={shown() === 'scout'}>
        <button class="uc-belt-open" onClick={() => open(isBeltPlace(game().world) ? game().world! : 'ceres')}>
          <Icon name="belt" size={26} />
          <span><b>Open the belt</b><small>{look() ? looks[look()!.kind].name + ' at ' + spotName(look()!.reach) + ', ' + left(look()!.until - now()) + ' to go' : 'Both ways round from Ceres, and what is known of it'}</small></span>
          <Glyph name="right" size={18} />
        </button>
        <div class="sc-overview">
          <BeltDial game={game()} here={world()} bound={bound()} onPick={open} />
          <DialKey />
        </div>
        <ReachList deck={props.deck} ui={props.ui} pick={open} />
      </Show>
      <Show when={shown() === 'ground'}>
      <Show when={tugs().length}>
        <section class="uc-payday" aria-label="What our ground earns">
          <div>
            <small>Our ground brings in</small>
            <b>{cr(tugs().reduce((sum, deed) => sum + tugWeek(game(), deed), 0))} <i>a week</i></b>
          </div>
          <div>
            <small>{due().cr ? due().pods + (due().pods === 1 ? ' pod' : ' pods') + ' sold, not paid yet' : 'Nothing waiting for us'}</small>
            <Show when={due().cr} fallback={<b>{cr(0)}</b>}>
              <button class="uc-deal" disabled={!game().call} title={game().call ? undefined : 'Paid at our next berth, at any port.'} onClick={() => run(collectPay)}>{game().call ? 'Collect ' : ''}{cr(due().cr)}</button>
            </Show>
          </div>
        </section>
      </Show>

      <Show when={callsLine(calls())}>{(line) =>
        <button class="uc-room-row uc-drill-line" onClick={() => props.ui.setDrill(calls()[0].site)}>
          <Icon name="drill" size={22} /><span><small>{line()}</small></span><em>{calls()[0].kind === 'stuck' ? 'Answer' : 'Look'}</em>
        </button>
      }</Show>

      <Show when={warnings(game()).length}>
        <h3>Jumpers</h3>
        <ul class="uc-craft">
          <For each={warnings(game())}>{(jump) =>
            <li>
              <Icon name="raider" size={22} />
              <span>
                <b>{jump.crew} is making for {siteOf(jump.site)?.name}</b>
                <small class="uc-why">
                  {jump.met ? 'She is at the bunker now.' : 'At the bunker in ' + spoken(jump.due - now()) + '. Be there, post a guard at a claims office, or let them have their share.'}
                </small>
              </span>
            </li>
          }</For>
        </ul>
      </Show>

      <Show when={out().length || dronesOut(game())}>
        <h3>Out from the ship</h3>
        <ul class="uc-craft">
          <Show when={dronesOut(game())}>{(drones) =>
            <li data-row="drones" data-pick={props.step?.pick === drones().rock}>
              <Icon name="lander" size={22} />
              <span>
                <b>{drones().spots.length === 1 ? 'A prospector drone' : drones().spots.length + ' prospector drones'}</b>
                <small>Listening on {errandName({ site: drones().rock })} · back in {left(drones().until - now())}</small>
              </span>
              <button class="uc-deal" onClick={() => run(recallDrones)}>Call in</button>
            </li>
          }</Show>
          <For each={out()}>{({ craft, i }) =>
            <li data-row={'craft/' + craft.name} data-pick={meant('craft/' + craft.name)}>
              <Icon name="wren" size={22} />
              <span>
                <b>{craft.name}</b>
                <small>{craft.away!.task === 'survey' ? 'Surveying ' : craft.away!.task === 'core' ? 'Coring ' : 'Digging at '}{errandName(craft.away!)} · back in {left(craft.away!.until - now())}</small>
              </span>
              <button class="uc-deal" onClick={() => run((g) => recall(g, i))}>Recall</button>
            </li>
          }</For>
        </ul>
      </Show>

      <Show when={noDig()}>
        <p class="uc-no-dig"><span>{noDig()}</span>
          <Show when={packHere()}><button class="uc-deal" onClick={() => props.ashore('yard')}>Fit one here</button></Show>
        </p>
      </Show>

      <For each={[{ name: 'Your rocks', list: rocks }, { name: 'Your ground on the moons', list: moons }]}>{(part) => <Show when={part.list().length}>
        <h3>{part.name}</h3>
        <For each={part.list()} keyed={(deed) => deed.site}>{(deed) =>
          <OwnRock onDrill={() => props.ui.setDrill(deed().site)} game={game()} inSight={inSight(deed().site)} onSee={() => see(deed().site)} deed={deed()} here={here(deed())} step={props.step} pick={meant(deed().site)} said={!!noDig()} run={run} now={now()}
            office={officeHere(game()) ? () => props.office(deed().site) : undefined} />
        }</For>
      </Show>}</For>

      <Show when={papers().length}>
        <h3>Claims from the cabinet</h3>
        <ul class="uc-craft">
          <For each={papers()} keyed={(deed) => deed.site}>{(deed) =>
            <li data-row={deed().site} data-pick={meant(deed().site)}>
              <Icon name="deed" size={22} />
              <span>
                <b>{siteOf(deed().site)!.name}</b>
                <small>{goodsNames[siteOf(deed().site)!.ore]} · {deed().taken} pods out · {deed().state === 'empty' ? 'empty' : 'paper says ' + knownRange(game(), siteOf(deed().site)!).join(' to ')}</small>
                <Bunker game={game()} deed={deed()} />
                <Show when={deed().outpost?.tug}><small>{tugLine(game(), deed(), now())}</small></Show>
              </span>
              <Works game={game()} deed={deed()} said={!!noDig()} run={run} onDrill={() => props.ui.setDrill(deed().site)} />
            </li>
          }</For>
        </ul>
      </Show>

      <Show when={fields().length} fallback={<Show when={!reachHere(game())} fallback={
        <BoardBlank icon="radar" title="Nothing found here yet"
          text="The rocks here are dark, and on nobody’s chart. Look from the buoys, and what you find is surveyed from here.">
          <button class="uc-go" onClick={() => open(world()!)}>Look around</button>
        </BoardBlank>
      }>
        <p class="uc-hint">Loose rock is surveyed from a berth in the belt, or from the buoys of a reach once a cluster is found there. The ports are {beltWorlds.map((id) => townOn(id)!.worldName).join(', ').replace(/, (\w+)$/, ' and $1')}. Three regions lie round Ceres.</p>
      </Show>}>
        <h3>{fields()[0].sign ? 'Clusters by ' + spotName(world()!) : 'Regions round ' + townOn(world()!)?.worldName}
          <button class="uc-on-chart" onClick={chart}>On the chart</button>
        </h3>
        <Show when={noSurvey()}><p class="uc-hint uc-why">{noSurvey()}</p></Show>
        <ul class="uc-regions">
          <For each={fields()}>{(region) =>
            <RegionRow game={game()} region={region} pick={meant(region.id)} said={!!noSurvey()} onSurvey={() => run((g) => survey(g, region.id))} />
          }</For>
        </ul>
      </Show>

      <Show when={finds().length}>
        <h3>On the plot · {finds().length}</h3>
        <ul class="uc-finds">
          <For each={finds()} keyed={(find) => find.id}>{(find) =>
            <FindItem game={game()} inSight={inSight(find().id)} onSee={() => see(find().id)} find={find()} pick={meant(find().id)} onProspect={() => props.ui.setProspect(find().id)}
              office={!!game().call && towns[game().call!.town].places.includes('claims')} onFile={() => props.ashore('claims')}
              onRadio={() => { const { id } = find(); run((g) => file(g, id)); }} />
          }</For>
        </ul>
      </Show>
      <Plants game={game()} run={run} />
      </Show>
    </div>
  );
}

function RegionRow(props: { game: Game; region: Region; pick: boolean; said: boolean; onSurvey: () => void }) {
  const left = () => unseen(props.game, props.region.id);
  const hold = createMemo(() => surveyHold(props.game, props.region.id));
  return (
    <li data-row={props.region.id} data-pick={props.pick} data-risk={props.region.risk}>
      <div>
        <b>{props.region.name}</b>
        <small><i>{risks[props.region.risk]}</i> · {(props.region.far * 1000).toLocaleString('en-US')} km {props.region.sign ? 'from the buoys' : 'out'}</small>
        <p>{props.region.word}</p>
        <Show when={left() && !props.said && hold()}><small class="uc-why">{hold()}</small></Show>
        <span class="uc-seen" role="img" aria-label={props.region.rocks - left() + ' of ' + props.region.rocks + ' rocks on the plot'}>
          <For each={Array.from({ length: props.region.rocks }, (_, i) => i)}>{(i) => <i data-on={i < props.region.rocks - left()} />}</For>
        </span>
      </div>
      <Show when={left()} fallback={<small class="uc-done">All on the plot</small>}>
        <button class="uc-deal" disabled={!!hold()} title={hold()} onClick={() => props.onSurvey()}>Survey · {span(surveyHours(props.game, props.region) * HOUR)}</button>
      </Show>
    </li>
  );
}

function FindItem(props: { game: Game; inSight: boolean; onSee: () => void; find: FindRow; pick: boolean; office: boolean; onProspect: () => void; onFile: () => void; onRadio: () => void }) {
  const rock = () => props.find.rock;
  const radio = () => byRadio(props.game, rock());
  const word = () => findWord(props.game, props.find);
  return (
    <li data-row={props.find.id} data-pick={props.pick} data-plain={props.find.cored && !rock().site}>
      <button class="uc-see" disabled={!props.inSight} aria-label={'Look at ' + rock().name} title="Look at it" onClick={() => props.onSee()}><RockFace rock={rock()} /></button>
      <div>
        <b>{rock().name}</b>
        <small>{classes[rock().cls].name} · {seenWords(rock())} · {props.find.region.name}</small>
        <small class="uc-word" data-good={props.find.cored ? !!rock().site : surelySolid(rock())}>{word()}</small>
        <SignRow game={props.game} rock={props.find.id} />
        <Show when={rock().site && props.find.cored && !props.office && !radio()}><small class="uc-why">File it at a claims office for {cr(fileFee(rock()))}.</small></Show>
      </div>
      <Show when={!props.find.cored} fallback={
        <Show when={rock().site && (radio() || props.office)}>
          <button class="uc-deal" onClick={() => (radio() ? props.onRadio() : props.onFile())}>{radio() ? 'File by radio' : 'File'} · {cr(fileFee(rock(), radio()))}</button>
        </Show>
      }>
        <button class="uc-deal" disabled={!props.inSight} title={props.inSight ? 'Look for what lies under it' : 'She must lie near it.'} onClick={() => props.onProspect()}>Prospect</button>
      </Show>
    </li>
  );
}
/** What the scouts marked on a rock, and what the drones made of it: one small picture for every sign. */
function SignRow(props: { game: Game; rock: string }) {
  const map = createMemo(() => groundMap(props.game, props.rock)!);
  const words = { sign: '', out: ', a drone is listening', vein: ', a vein', nothing: ', nothing' };
  return (
    <span class="uc-signs" role="img" aria-label={'Signs: ' + map().spots.map((s) => signs[s.kind].name + words[s.state]).join('; ')}>
      <For each={map().spots} keyed={(s) => s.n}>{(spot) =>
        <i data-state={spot().state} data-strength={spot().strength} title={signs[spot().kind].name + words[spot().state]} style={{ '--ore': spot().vein && oreInk(spot().vein!.ore) }}>
          <Icon name={spot().kind} size={15} />
        </i>
      }</For>
    </span>
  );
}

/** What is in the bunker of an outpost or a rig, in a line. */
function Bunker(props: { game: Game; deed: Deed }) {
  return (
    <Show when={bunker(props.game, props.deed)}>{(b) =>
      <small>
        {b().building ? 'Outpost: the builders need ' + left(b().hoursToStand * HOUR) + ' more' : 'Outpost: ' + b().pods + ' of ' + b().size + ' pods in the bunker · ' + b().pace}
        {b().guarded ? ' · a cutter stands over it for ' + daysOf(Math.ceil(b().guardDays)) : ''}
      </small>
    }</Show>
  );
}
/** The tug on the ore run, or the way to get one. */
function TugRow(props: { game: Game; deed: Deed; now: number; office?: () => void; run: (move: (game: Game) => Did, rock?: string) => void }) {
  const id = () => props.deed.site;
  const hold = createMemo(() => workHold(props.game, id(), 'tug'));
  return (
    <Show when={props.deed.outpost!.tug} fallback={
      <button class="uc-room-row" disabled={!!hold() || !props.office} onClick={() => props.office?.()}>
        <span><b>{works.tug.name}</b><small>{workDoes(props.game, props.deed, 'tug')}</small>
          <Show when={hold() ?? (props.office ? undefined : 'Ordered at a claims office.')}>{(why) => <small class="uc-why">{why()}</small>}</Show>
        </span>
        <em>{cr(works.tug.price)}</em>
      </button>
    }>{(tug) =>
      <div class="uc-room-row" data-state="open">
        <span><b>{tugName(id())}, our tug</b><small>{tugLine(props.game, props.deed, props.now)}</small></span>
        <button class="uc-deal" onClick={() => {
          const site = id(), rest = !tug().rest;
          props.run((g) => restTug(g, site, rest));
        }}>{tug().rest ? 'Send her' : 'Keep the ore'}</button>
      </div>
    }</Show>
  );
}
/** The craft that would dig there: the first that can, or else the first that is ours to send. */
function digger(game: Game, site: string) {
  const free = game.craft.findIndex((_, i) => !digHold(game, i, site));
  return free >= 0 ? free : Math.max(0, game.craft.findIndex((c, i) => canMine(c.kind) && !flying(game, i)));
}
/** Send a craft to dig, or fetch what is in the bunker. */
function Works(props: { onDrill?: () => void; game: Game; deed: Deed; said: boolean; run: (move: (game: Game) => Did, rock?: string) => void }) {
  const index = createMemo(() => digger(props.game, props.deed.site));
  const hold = () => digHold(props.game, index(), props.deed.site);
  const site = () => siteOf(props.deed.site)!;
  function fetch() {
    const id = props.deed.site;
    props.run((g) => collect(g, id), id);
  }
  function send() {
    const id = props.deed.site;
    const craft = index();
    props.run((g) => dig(g, craft, id), id);
  }
  const title = () => hold() ?? (props.game.craft[index()] ? 'About ' + trip(props.game, props.game.craft[index()], site()).aDay + ' pods a day' : undefined);
  return (
    <span class="uc-works">
      <Show when={props.deed.outpost}>
        <button class="uc-deal" disabled={!!collectHold(props.game, props.deed.site)} title={collectHold(props.game, props.deed.site)} onClick={fetch}>Bring up</button>
        <Show when={props.onDrill && hasDrill(props.game, props.deed)}><button class="uc-deal" title={drillLine(props.game, props.deed)} onClick={() => props.onDrill!()}>Drill</button></Show>
      </Show>
      <Show when={leftIn(props.game, props.deed) > 0}>
        <button class="uc-deal" disabled={!!hold()} title={title()} onClick={send}>Dig</button>
      </Show>
      <Show when={props.deed.outpost && collectHold(props.game, props.deed.site) || !props.said && leftIn(props.game, props.deed) > 0 && hold()}>
        {(why) => <small class="uc-why">{why()}</small>}
      </Show>
    </span>
  );
}

/** A rock of hers: cut open, with everything that can be done to it. */
function OwnRock(props: { onDrill: () => void; game: Game; inSight: boolean; onSee: () => void; deed: Deed; here: boolean; pick: boolean; said: boolean; step?: Step; now: number; office?: () => void; run: (move: (game: Game) => Did, rock?: string) => void }) {
  const id = () => props.deed.site;
  const site = () => siteOf(id())!;
  const base = createMemo(() => baseOf(props.game, props.deed)!);
  const b = createMemo(() => bunker(props.game, props.deed));
  const meant = () => (props.step?.pick === id() ? props.step.move : undefined);
  const rig = createMemo(() => rigHold(props.game, id()));
  function raise() {
    const site = id();
    props.run((g) => raiseRig(g, site), site);
  }
  function cut(room: RoomId) {
    const site = id();
    props.run((g) => cutRoom(g, site, room), site);
  }
  return (
    <article class="uc-own-rock" data-row={id()} data-pick={props.pick} aria-label={site().name}>
      <header>
        <div>
          <b>{site().name}</b>
          <small>{goodsNames[site().ore]} · {b()?.deep ? 'deep ore, ' + props.deed.taken + ' pods out so far' : props.deed.state === 'empty' ? 'the seam is dug out' : knownRange(props.game, site()).join(' to ') + ' pods, ' + props.deed.taken + ' out'}{props.here ? '' : ' · at ' + townOn(site().near)?.worldName}</small>
          <Show when={moonOf(id())}>{(moon) => <small>{moon().good}</small>}</Show>
        </div>
        <Works game={props.game} deed={props.deed} said={props.said} run={props.run} />
      </header>
      <div class="uc-cut-frame">
        <RockCut game={props.game} deed={props.deed} pick={meant()} />
        <Show when={props.inSight}><button class="uc-see uc-deal" onClick={() => props.onSee()}>Look at it</button></Show>
      </div>
      <Show when={b()} fallback={<>
        <button class="uc-room-row" data-pick={meant() === 'rig'} disabled={!!rig()} onClick={raise}>
          <span><b>Raise a rig</b><small>{kitWords(RIG)} · {span(RIG_HOURS * HOUR)}</small>
            <Show when={rig()}>{(why) => <small class="uc-why">{why()}</small>}</Show>
          </span>
          <em>Raise</em>
        </button>
        <Show when={moonOf(id())}>
          <button class="uc-room-row" disabled={!props.office} onClick={() => props.office?.()}>
            <span><b>Or send builders</b><small>They go out from the ground office, and bring their own parts.</small>
              <Show when={!props.office}><small class="uc-why">Ordered at a claims office.</small></Show>
            </span>
            <em>{cr(outpostPrice(site()))}</em>
          </button>
        </Show>
        <RigCrates game={props.game} site={id()} run={(move) => props.run(move, id())} />
      </>}>{(store) =>
        <div class="uc-store">
          <span>{store().building ? 'The rig stands in ' + left(store().hoursToStand * HOUR) : (store().deep ? 'Deep ore · ' : '') + store().pace}</span>
          <b>{store().pods} / {store().size} pods</b>
          <div class="uc-level"><i style={{ width: (store().pods / store().size) * 100 + '%' }} /></div>
        </div>
      }</Show>
      <Show when={b() && !b()!.building}>
        <button class="uc-room-row" data-state="open" onClick={() => props.onDrill()}>
          <span><b>The drill</b><small>{drillLine(props.game, props.deed)}</small></span><em>Tell it</em>
        </button>
        <TugRow game={props.game} deed={props.deed} now={props.now} office={props.office} run={props.run} />
        <Show when={base().rock.solid} fallback={<p class="uc-hint">A pile of rubble. The rig holds on, but a room would fall in.</p>}>
          <For each={base().rooms.filter((room) => room.state !== 'shut' || !base().full)} keyed={(room) => room.id}>{(room) =>
            <Show when={room().state === 'free' || room().state === 'shut'} fallback={
              <div class="uc-room-row" data-state={room().state}>
                <span><b>{room().name}</b><small>{room().does}</small></span>
                <em>{room().state === 'open' ? 'Open' : left(base().cutting!.ready - props.now)}</em>
              </div>
            }>
              <button class="uc-room-row" data-pick={meant() === room().id} disabled={room().state === 'shut'} onClick={() => cut(room().id)}>
                <span><b>{room().name}</b><small>{room().does}</small>
                  <small class="uc-kit">{kitWords(room().kit)} · {span(room().hours * HOUR)}</small>
                  <Show when={room().hold}>{(why) => <small class="uc-why">{why()}</small>}</Show>
                </span>
                <em>Cut</em>
              </button>
            </Show>
          }</For>
        </Show>
      </Show>
    </article>
  );
}
