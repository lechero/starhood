import { For, Show, createMemo, createSignal } from 'solid-js';
import { FittingBench, type BenchDesk } from '~/components/fitting/FittingBench';
import { Glyph } from '~/components/ui/icons';
import { refitShip, refitShips } from '~/engine/fitting/voyage';
import type { ShipSession } from '~/engine/ship-session';
import { figuresOf } from '~/lib/fitting/bench';
import {
  families,
  familyNames,
  loose,
  partById,
  upgrades,
  type Component,
  type Family,
} from '~/lib/fitting/components';
import { loadoutOf } from '~/lib/fitting/locker';
import { forSale, priceOf, scrapOf } from '~/lib/fitting/recipes';
import type { Fleet } from '~/lib/flight/ship-dispatch';
import { buyPartIssue, fitIssue, learnIssue, lessonPrice } from '~/lib/flight/ship-fitting';
import {
  bill,
  loadLimit,
  loads,
  materials,
  orderIssue,
  pace,
  partRecipeId,
  quoteFit,
  recipes,
  scrapIssue,
  storeSize,
  storeTaken,
  type Industry,
  type Material,
  type RecipeId,
} from '~/lib/flight/ship-industry';
import { stretch } from './IndustryBoard';

// Parts for hardpoints on the industry board: making them, keeping them and
// putting them on a ship. The rules are in lib/fitting and lib/flight.
export type YardDesk = {
  session: ShipSession;
  /** The account, for what can be paid. */
  fleet: Fleet;
  /** Runs an order that may cost credits, and saves the voyage. */
  estate: (run: () => boolean) => boolean;
  /** Why nothing can be fitted at all now, such as a battle. */
  busy?: string;
};
type Works = {
  industry: Industry;
  elapsed: number;
  bayHold?: string;
  order: (id: RecipeId) => boolean;
  yard: YardDesk;
};
const credits = (n: number) => n.toLocaleString('en-US') + ' cr';
const lines = (cost: Partial<Record<Material, number>>) => Object.entries(cost) as [Material, number][];
const books = (p: Works) => ({ fleet: p.yard.fleet, industry: p.industry });
/** What she lies at. It changes only while the clock runs. */
const berthOf = (p: Works, ship = 'aurora') => (p.elapsed >= 0 ? p.yard.session.placeFor(ship) : 'none');

/** The recipes for parts: those with drawings first, one family at a time. */
export function PartRecipes(props: { works: Works; say: (text: string) => void }) {
  const [kind, setKind] = createSignal<Family | 'known'>('known');
  const place = createMemo(() => berthOf(props.works));
  const plans = () => props.works.industry.locker.plans;
  const list = createMemo(() =>
    loose.filter((part) => {
      // A drawing that was found is as good as one that was bought.
      const known = plans().includes(part.id);
      return kind() === 'known' ? known : part.family === kind() && (known || forSale(part.id));
    }),
  );
  const make = (part: Component) => {
    const id = partRecipeId(part.id);
    const issue = props.works.bayHold ?? orderIssue(props.works.industry, id, place());
    props.say(props.works.order(id) ? part.name + ' ordered.' : ['Unable to order.', issue].filter(Boolean).join(' '));
  };
  return (
    <section>
      <h4>
        Parts for hardpoints{' '}
        <span>
          store {storeTaken(props.works.industry)} of {storeSize(props.works.industry)}
        </span>
      </h4>
      <div class="ib-kinds" role="group" aria-label="Kind of part">
        <button aria-pressed={kind() === 'known' ? 'true' : 'false'} onClick={() => setKind('known')}>
          Drawings aboard
        </button>
        <For each={families.filter((f) => loose.some((p) => p.family === f && forSale(p.id)))}>
          {(f) => (
            <button aria-pressed={kind() === f ? 'true' : 'false'} onClick={() => setKind(f)}>
              {familyNames[f]}
            </button>
          )}
        </For>
      </div>
      <div class="ib-recipes">
        <For each={list()}>
          {(part) => {
            const id = partRecipeId(part.id);
            const known = () => plans().includes(part.id);
            const issue = () => props.works.bayHold ?? orderIssue(props.works.industry, id, place());
            const lesson = () => learnIssue(books(props.works), props.works.yard.session.mining, part.id, place());
            const cost = () => lines(bill(props.works.industry, id).cost);
            return (
              <article class="ib-recipe">
                <div class="ib-pair">
                  <strong>{part.name}</strong>
                  <span>
                    {part.size} · {props.works.industry.locker.parts[part.id] ?? 0} in store
                  </span>
                </div>
                <p>
                  {part.text} <small>{figuresOf(part).join(' · ')}</small>
                </p>
                <div class="ib-cost">
                  <For each={cost()} keyed={false}>
                    {(line) => (
                      <span data-short={props.works.industry.stores[line()[0]] < line()[1]}>
                        <i class="ib-dot" style={{ background: materials[line()[0]].color }} /> {line()[1]}{' '}
                        {materials[line()[0]].name.toLowerCase()}
                      </span>
                    )}
                  </For>
                </div>
                <Show
                  when={known()}
                  fallback={
                    <>
                      <div class="ib-pair">
                        <span>No drawings aboard</span>
                        <button
                          disabled={!!lesson()}
                          onClick={() => {
                            const { estate, session } = props.works.yard;
                            if (estate(() => session.buyLesson(part.id))) props.say(part.name + ' drawings bought.');
                          }}
                        >
                          Buy drawings · {credits(lessonPrice(part.id))}
                        </button>
                      </div>
                      <Show when={lesson()}>
                        <em class="ib-why">{lesson()}, or take one apart to learn it</em>
                      </Show>
                    </>
                  }
                >
                  <div class="ib-pair">
                    <span>{stretch(bill(props.works.industry, id).seconds / pace(props.works.industry))} in a bay</span>
                    <button class="ib-primary" disabled={!!issue()} onClick={() => make(part)}>
                      <Glyph name="plus" size={14} /> Build
                    </button>
                  </div>
                  <Show when={issue()}>
                    <em class="ib-why">{issue()}</em>
                  </Show>
                </Show>
              </article>
            );
          }}
        </For>
      </div>
    </section>
  );
}

/** Finished parts aboard, and the rounds that wait for a launcher. */
export function PartStore(props: { works: Works; say: (text: string) => void }) {
  const parts = createMemo(() =>
    Object.entries(props.works.industry.locker.parts).sort(([a], [b]) =>
      partById(a)!.name.localeCompare(partById(b)!.name),
    ),
  );
  return (
    <section>
      <h4>
        Parts{' '}
        <span>
          {storeTaken(props.works.industry)} of {storeSize(props.works.industry)} places
        </span>
      </h4>
      <Show
        when={parts().length}
        fallback={<p>No parts in store. Build one in the fabricator bays, then put it on a ship under Fitting.</p>}
      >
        <For each={parts()} keyed={([id]) => id}>
          {(entry) => {
            const id = () => entry()[0];
            return (
              <div class="ib-pair">
                <strong>{partById(id())!.name}</strong>
                <span>
                  {partById(id())!.size} · {entry()[1]}
                </span>
                <button
                  disabled={!!scrapIssue(props.works.industry, id())}
                  title={
                    scrapIssue(props.works.industry, id()) ??
                    'Gives back ' +
                      lines(scrapOf(id()))
                        .map(([m, n]) => n + ' ' + materials[m].name.toLowerCase())
                        .join(', ')
                  }
                  onClick={() => {
                    const part = partById(id())!,
                      { estate, session } = props.works.yard;
                    if (estate(() => session.scrapPart(part.id))) props.say(part.name + ' scrapped for its material.');
                  }}
                >
                  Scrap
                </button>
              </div>
            );
          }}
        </For>
      </Show>
      <div class="ib-tiers">
        <For each={loads}>
          {(id) => (
            <span data-fitted={props.works.industry.loads[id] > 0}>
              {recipes[id].name} <b>{props.works.industry.loads[id]}</b>/{loadLimit}
            </span>
          )}
        </For>
      </div>
    </section>
  );
}

const fitted = refitShips.map((id) => ({ id, name: refitShip(id)!.frame.name }));
/** The fitting screen for Aurora and the ships under her flag. */
export function VoyageBench(props: { works: Works; say: (text: string) => void }) {
  const [id, choose] = createSignal('aurora');
  const ship = createMemo(() => refitShip(id())!);
  const place = createMemo(() => berthOf(props.works, id()));
  const desk = createMemo((): BenchDesk => {
    const { industry, elapsed, yard } = props.works;
    const { session, busy } = yard;
    const berth = berthOf(props.works),
      accounts = books(props.works);
    const estate = (run: () => boolean) => yard.estate(run);
    return {
      ships: fitted,
      ship: ship(),
      choose,
      now: loadoutOf(ship(), industry.locker.fits[id()]),
      store: industry.locker.parts,
      known: upgrades.map((u) => u.id).filter((u) => industry.locker.plans.includes(u)),
      hold: busy ?? session.fittingHold(id()),
      quote: (to) => ({
        ...quoteFit(industry, ship(), to, place()),
        issue: fitIssue(accounts, session.mining, ship(), to, place()) ?? '',
      }),
      fit: (to) => {
        const key = id();
        return estate(() => session.fit(key, to));
      },
      work: industry.yard
        ? {
            name: refitShip(industry.yard.ship)?.frame.name ?? 'a ship',
            left: stretch(industry.yard.done - elapsed),
            stop: () => estate(() => session.stopFitting()),
          }
        : undefined,
      make: {
        verb: 'Build',
        label: (part) => 'Build · ' + stretch(bill(industry, partRecipeId(part)).seconds / pace(industry)),
        issue: (part) => props.works.bayHold ?? orderIssue(industry, partRecipeId(part), berth),
        order: (part) => props.works.order(partRecipeId(part)),
        done: 'ordered. It waits in store when the bay is done.',
      },
      buy: {
        verb: 'Buy',
        label: (part) => 'Buy · ' + credits(priceOf(part)),
        done: 'bought.',
        issue: (part) => buyPartIssue(accounts, session.mining, part, berth),
        order: (part) => estate(() => session.buyPart(part)),
      },
      kept: industry.locker.kept,
      keep: (name, changes) => {
        const { hull } = ship();
        return estate(() => session.keepFit(name, hull, changes));
      },
      forget: (name) => {
        const { hull } = ship();
        estate(() => session.keepFit(name, hull));
      },
      say: props.say,
    };
  });
  return <FittingBench desk={desk()} />;
}
