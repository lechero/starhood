import { expect, it } from 'vitest';
import { calmHolds, direct, holds, type Cut, type Moment, type Scene } from './director';

const crew = [
  { id: 1, target: 9 },
  { id: 2, target: 8 },
];
const scene = (over: Partial<Scene> = {}): Scene => ({ camera: 'Auto', crew, moments: [], calm: false, ...over });
/** Runs it at thirty pictures a second and keeps every cut. */
function film(seconds: number, at: (now: number) => Scene, first?: Cut) {
  const cuts: Cut[] = [];
  let cut = first;
  for (let i = 0; i <= seconds * 30; i++) {
    const next = direct(i / 30, at(i / 30), cut);
    if (!cut || next.since !== cut.since) cuts.push(next);
    cut = next;
  }
  return cuts;
}

it('starts beside the lead and goes round all the places', () => {
  const cuts = film(60, () => scene());
  expect(cuts[0]).toMatchObject({ shot: 'Beside', hero: 1, target: 9 });
  expect(new Set(cuts.map((c) => c.shot))).toEqual(new Set(['Beside', 'Gun', 'Lead', 'Target']));
  expect(new Set(cuts.map((c) => c.hero))).toEqual(new Set([1, 2]));
  for (let i = 1; i < cuts.length; i++) {
    expect(cuts[i].since - cuts[i - 1].since).toBeGreaterThanOrEqual(holds.least);
    expect([cuts[i].shot, cuts[i].hero]).not.toEqual([cuts[i - 1].shot, cuts[i - 1].hero]);
  }
});

it('cuts to a kill at once, and stays until the fire is out', () => {
  const kill: Moment = { kind: 'Kill', hero: 2, target: 8, at: 4 };
  const cuts = film(12, (now) => scene({ moments: now >= 4 ? [kill] : [] }));
  const on = cuts.findIndex((c) => c.why === 'Kill');
  expect(cuts[on]).toMatchObject({ shot: 'Gun', hero: 2, target: 8 });
  expect(cuts[on].since).toBeLessThan(4.1);
  expect(cuts[on + 1].since - cuts[on].since).toBeGreaterThanOrEqual(3.3);
});

it('does not run from one kill to the next', () => {
  const moments: Moment[] = [1, 2, 3, 4, 5, 6].map((at) => ({ kind: 'Kill', hero: 1 + (at % 2), target: 20 + at, at }));
  const cuts = film(12, (now) => scene({ moments: moments.filter((m) => m.at <= now) }));
  for (let i = 1; i < cuts.length; i++) expect(cuts[i].since - cuts[i - 1].since).toBeGreaterThanOrEqual(holds.great);
});

it('stays with a lost craft for a moment and then goes on with the next', () => {
  for (const camera of ['Auto', 'Beside', 'Gun', 'Target'] as const) {
    const cuts = film(9, (now) =>
      scene({
        camera,
        crew: now < 2 ? crew : [crew[1]],
        moments: now < 2 ? [] : [{ kind: 'Loss', hero: 1, at: 2 }],
      }),
    );
    const at = cuts.findIndex((c) => c.shot === 'Wreck');
    expect(cuts[at], camera).toMatchObject({ hero: 1 });
    expect(cuts[at].since).toBeLessThan(2.1);
    expect(cuts[at + 1], camera).toMatchObject({ hero: 2 });
    expect(cuts[at + 1].since - cuts[at].since).toBeGreaterThan(2.5);
  }
});

it('keeps the camera somebody asked for', () => {
  for (const camera of ['Beside', 'Gun', 'Target'] as const)
    expect(film(60, () => scene({ camera })).map((c) => c.shot)).toEqual([camera]);
  // There is nobody to look from.
  expect(film(5, () => scene({ camera: 'Target', crew: [{ id: 1 }] }))[0].shot).toBe('Beside');
});

it('watches a launch and a landing from the deck', () => {
  const at = (now: number) =>
    scene({
      crew: [
        { id: 1, target: 9 },
        { id: 5, deck: now > 4 && now < 9 ? 'Launch' : undefined },
      ],
    });
  const cuts = film(14, at);
  const out = cuts.find((c) => c.shot === 'Launch')!;
  expect(out).toMatchObject({ hero: 5, why: 'Launch' });
  expect(film(5, () => scene({ camera: 'Deck' })).map((c) => c.shot)).toEqual(['Deck']);
  expect(film(5, () => scene({ camera: 'Deck', crew: [{ id: 7, deck: 'Landing' }] }))[0]).toMatchObject({
    shot: 'Landing',
    hero: 7,
  });
});

it('shows the deck when nobody flies', () => {
  for (const camera of ['Auto', 'Beside', 'Deck'] as const)
    expect(direct(0, scene({ camera, crew: [] })).shot).toBe('Deck');
});

it('cuts seldom for somebody who asked for less motion', () => {
  const moments: Moment[] = [3, 6, 9, 12, 15, 18].map((at) => ({ kind: 'Kill', hero: 1 + (at % 2), target: at, at }));
  const cuts = film(60, (now) => scene({ calm: true, moments: moments.filter((m) => m.at <= now) }));
  for (let i = 1; i < cuts.length; i++)
    expect(cuts[i].since - cuts[i - 1].since).toBeGreaterThanOrEqual(calmHolds.great);
});

it('leaves a loss at once for a camera somebody chooses', () => {
  const moments: Moment[] = [{ kind: 'Loss', hero: 1, at: 2 }];
  const cuts = film(6, (now) =>
    scene({ camera: now < 2.5 ? 'Auto' : 'Gun', crew: now < 2 ? crew : [crew[1]], moments: now < 2 ? [] : moments }),
  );
  const at = cuts.findIndex((c) => c.shot === 'Wreck');
  expect(cuts[at + 1]).toMatchObject({ shot: 'Gun', hero: 2 });
  expect(cuts[at + 1].since).toBeLessThan(2.6);
});

it('turns its head to her next target, and does not cut', () => {
  const cuts = film(9, (now) => scene({ camera: 'Beside', crew: [{ id: 1, target: now < 4 ? 9 : 7 }] }));
  expect(cuts).toHaveLength(1);
  let cut: Cut | undefined;
  for (const target of [9, 7]) cut = direct(1, scene({ camera: 'Beside', crew: [{ id: 1, target }] }), cut);
  expect(cut).toMatchObject({ shot: 'Beside', target: 7 });
});

it('makes no cut of a loss or a scratch for somebody who asked for less motion', () => {
  const moments: Moment[] = [
    { kind: 'Struck', hero: 1, at: 1 },
    { kind: 'Loss', hero: 1, at: 2 },
  ];
  const cuts = film(5, (now) =>
    scene({ calm: true, crew: now < 2 ? crew : [crew[1]], moments: moments.filter((m) => m.at <= now) }),
  );
  expect(cuts.map((c) => [c.shot, c.hero])).toEqual([['Beside', 1]]);
});
