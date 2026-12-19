import { describe, expect, it } from 'vitest';

import { registry } from '../flight/registry';
import { STARTER_CREDITS, STARTER_PORT, newCareer, parseCareer, type Career } from './career';
import { GUIDE, GUIDE_STEPS, guideOf, markStep, newGuide, nextStep, observe, stepsDone } from './guide';
import { PORTS, PORT_IDS } from './ports';
import { emptyFreight, type TradeSave } from './trading';

const NOW = Date.UTC(2026, 11, 20, 12);

/** A career with a trade save whose captain's ship carries `freight`. */
function trading(freight: Partial<ReturnType<typeof emptyFreight>>): Career {
  const career = newCareer(NOW, 'guide-test');
  const trade = { fleet: [{ ...emptyFreight(career.ships[0].id), ...freight }] } as unknown as TradeSave;
  return { ...career, trade };
}

const trip = { from: 'shackleton', to: 'highport' } as unknown as NonNullable<ReturnType<typeof emptyFreight>['trip']>;

describe('the captain’s guide', () => {
  it('starts every new career at the welcome', () => {
    const career = newCareer(NOW);
    expect(career.guide).toEqual({ done: [], closed: false });
    expect(nextStep(guideOf(career))).toBe('welcome');
  });

  it('says what a new career really starts with', () => {
    const career = newCareer(NOW);
    const ship = career.ships[0];
    const text = GUIDE.welcome.text;
    expect(text).toContain(ship.name);
    expect(text).toContain(`${registry[ship.class].hold} t hold`);
    expect(text).toContain(STARTER_CREDITS.toLocaleString('en-US'));
    expect(text).toContain(PORTS[STARTER_PORT].name);
    expect(PORTS[STARTER_PORT].bodyId).toBe('moon');
    expect(GUIDE.ports.text).toMatch(new RegExp(`^${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][PORT_IDS.length]} ports`));
  });

  it('ticks buying, flying and selling from the save itself', () => {
    let guide = newGuide();
    guide = observe(guide, trading({ cargo: [{ good: 'Propellant', tonnes: 8, cost: 400 }] }));
    expect(guide.done).toEqual(['buy']);
    guide = observe(guide, trading({ cargo: [{ good: 'Propellant', tonnes: 8, cost: 400 }], trip }));
    expect(guide.done).toEqual(['buy', 'fly']);
    // Sold out at the other end: the hold is empty, and the ticks stay.
    guide = observe(guide, trading({ delivered: 8, profit: 600 }));
    expect(guide.done).toEqual(['buy', 'fly', 'sell']);
  });

  it('ticks a job once one is signed', () => {
    const career = newCareer(NOW);
    const signed = { ...career, contracts: { jobs: [{}], results: [], seen: [], duties: [], scattered: [] } } as unknown as Career;
    expect(observe(newGuide(), signed).done).toEqual(['jobs']);
  });

  it('returns the same guide when nothing new happened', () => {
    const guide = markStep(newGuide(), 'welcome');
    expect(observe(guide, newCareer(NOW))).toBe(guide);
    expect(markStep(guide, 'welcome')).toBe(guide);
  });

  it('walks the steps in order, whatever order they were done in', () => {
    let guide = newGuide();
    for (const step of ['jobs', 'welcome', 'powers'] as const) guide = markStep(guide, step);
    expect(nextStep(guide)).toBe('ports');
    expect(stepsDone(guide)).toBe(3);
    for (const step of GUIDE_STEPS) guide = markStep(guide, step);
    expect(nextStep(guide)).toBeNull();
    expect(stepsDone(guide)).toBe(GUIDE_STEPS.length);
  });

  it('gives careers from before the guide one that matches what they did', () => {
    const { guide: _drop, ...untouched } = newCareer(NOW);
    expect(guideOf(untouched as Career)).toEqual({ done: [], closed: false });

    const { guide: _gone, ...shopped } = trading({ cargo: [{ good: 'Water', tonnes: 2, cost: 300 }] });
    expect(guideOf(shopped as Career)).toEqual({ done: ['welcome', 'buy'], closed: false });

    const { guide: _none, ...veteran } = trading({ delivered: 40, profit: 2_000, trip });
    expect(guideOf(veteran as Career)).toEqual({ done: ['welcome', 'buy', 'fly', 'sell'], closed: true });
  });

  it('is saved and checked with the career', () => {
    const career = { ...newCareer(NOW), guide: { done: ['welcome', 'ports'], closed: true } } as Career;
    const parsed = parseCareer(JSON.parse(JSON.stringify(career)));
    expect(parsed.ok && parsed.career.guide).toEqual({ done: ['welcome', 'ports'], closed: true });
    expect(parseCareer({ ...career, guide: { done: ['teleport'], closed: false } }).ok).toBe(false);
    const { guide: _old, ...before } = career;
    expect(parseCareer(before).ok).toBe(true);
  });
});
