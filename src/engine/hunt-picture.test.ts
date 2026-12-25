import { describe, expect, it } from 'vitest';
import { emptyFleet } from '../lib/flight/ship-dispatch';
import { SHARED_SWEEP_SECONDS, SWEEP_SECONDS, beginSweep, signHunt, subdue } from '../lib/flight/ship-hunts';
import { raidReport } from '../lib/vessel/raid-report';
import { huntCall, huntPicture, huntStep, huntSteps, huntWord, huntsCall } from './hunt-picture';

const crew = (name: string) => ({ id: 'raider/' + name.toLowerCase().replace(' ', '-'), name, hulls: 1, doing: 'Prowling' });
const jupiter = (names = ['Black Kestrel', 'Cinder Jack'], quiet?: number) =>
  raidReport({
    world: 'jupiter',
    name: 'Jupiter',
    haven: 'Carme Roost',
    raiders: names.map(crew),
    cutters: ['Outrider'],
    shipping: ['Galilean Star'],
    holdings: {},
    quiet,
  });
const saturn = raidReport({
  world: 'saturn',
  name: 'Saturn',
  haven: 'Phoebe Deep',
  raiders: ['Ragged Sal', 'Grinning Moon', 'Long Knife'].map(crew),
  cutters: [],
  shipping: [],
  holdings: {},
});
const reports = [jupiter(), saturn];

describe('the contracts as a board reads them', () => {
  it('offers a bounty for every world with a crew at large', () => {
    const picture = huntPicture(reports, emptyFleet().hunts, 'earth', 100);
    expect(picture.cards.map((card) => [card.world, card.state])).toEqual([
      ['jupiter', 'offer'],
      ['saturn', 'offer'],
    ]);
    expect(picture).toMatchObject({ inHand: 0, onOffer: 2, done: 0, earned: 0, lead: undefined });
    const [first, second] = picture.cards;
    expect(first.bounty).toBe(jupiter().bounty);
    expect(first.hulls).toBe(2);
    expect(first.crews.map((ship) => ship.name)).toEqual(['Black Kestrel', 'Cinder Jack']);
    expect(first.hold).toBeUndefined();
    // A cutter's plot shortens the sweep. Saturn has none.
    expect(first.sweep).toBe(SHARED_SWEEP_SECONDS);
    expect(second.sweep).toBe(SWEEP_SECONDS);
    expect(huntWord(first)).toBe('On offer');
    expect(huntsCall(picture)).toBe(
      'Orbital Guard cutter Outrider reports 2 raiders working Jupiter from Carme Roost. A bounty of ' +
        first.bounty.toLocaleString('en-US') +
        ' cr is posted.',
    );
  });

  it('heads the board with the contract in hand, and follows it from signing to the fix', () => {
    const signed = signHunt(emptyFleet(), saturn, 100);
    const away = huntPicture(reports, signed.hunts, 'earth', 200);
    expect(away.cards.map((card) => card.world)).toEqual(['saturn', 'jupiter']);
    expect(away.lead?.world).toBe('saturn');
    expect(away).toMatchObject({ inHand: 1, onOffer: 1 });
    expect(away.lead!.stage).toBe('away');
    expect(huntWord(away.lead!)).toBe('Not on station');
    expect(huntStep('away')).toBe(1);
    expect(huntSteps(away.lead!)).toEqual(['Signed', 'Reach Saturn', 'Find them', 'Subdue']);
    expect(huntCall(away.lead!)).toMatch(/^Take Aurora to Saturn to sweep for the 3 raiders/);

    const there = huntPicture(reports, signed.hunts, 'saturn', 300).lead!;
    expect(there.here).toBe(true);
    expect(there.stage).toBe('arrived');
    expect(huntWord(there)).toBe('Ready to sweep');
    expect(huntCall(there)).toContain('No cutter shares a plot here');

    const sweeping = beginSweep(signed, 'saturn', 'saturn', 300);
    const half = huntPicture(reports, sweeping.hunts, 'saturn', 300 + SWEEP_SECONDS / 2).lead!;
    expect(half.stage).toBe('sweeping');
    expect(half.fix.progress).toBe(0.5);
    expect(huntWord(half)).toBe('Sweep 50%');
    expect(huntStep('sweeping')).toBe(2);
    expect(huntCall(half)).toContain('3 h 00 m to a fix');

    const fixed = huntPicture(reports, sweeping.hunts, 'saturn', 300 + SWEEP_SECONDS).lead!;
    expect(fixed.stage).toBe('fixed');
    expect(huntWord(fixed)).toBe('Crews fixed');
    expect(huntStep('fixed')).toBe(3);
    expect(huntCall(fixed)).toBe('The crews are fixed off Phoebe Deep. Go to battle stations and bring them in.');
    // Away from the world the same contract is not on station.
    expect(huntPicture(reports, sweeping.hunts, undefined, 400).lead!.stage).toBe('away');
  });

  it('puts the contract that is furthest along at the head', () => {
    let fleet = signHunt(emptyFleet(), jupiter(), 0);
    fleet = signHunt(fleet, saturn, 0);
    fleet = beginSweep(fleet, 'saturn', 'saturn', 10);
    const picture = huntPicture(reports, fleet.hunts, 'saturn', 20);
    expect(picture.lead?.world).toBe('saturn');
    expect(picture.cards.map((card) => card.stage)).toEqual(['sweeping', 'away']);
  });

  it('shows who brought in a crew, and what is still at large', () => {
    const signed = signHunt(emptyFleet(), saturn, 0);
    const part = subdue(signed, 'saturn', ['raider/long-knife'], 50, 'Defender');
    // The report no longer lists her. The contract still does.
    const left = raidReport({ ...saturn, raiders: saturn.raiders.slice(0, 2), holdings: {} });
    const card = huntPicture([left], part.hunts, 'earth', 60).lead!;
    expect(card.hulls).toBe(2);
    expect(card.bounty).toBe(saturn.bounty);
    expect(card.crews.map((ship) => [ship.name, ship.by, ship.doing])).toEqual([
      ['Ragged Sal', undefined, 'Prowling'],
      ['Grinning Moon', undefined, 'Prowling'],
      ['Long Knife', 'Defender', undefined],
    ]);
  });

  it('reads a haven that lies empty as quiet, with the time until it is worked again', () => {
    const fleet = subdue(signHunt(emptyFleet(), jupiter(), 0), 'jupiter', 'all', 1000, 'Aurora');
    const quiet = jupiter([], 1000 + 86_400);
    const picture = huntPicture([quiet, saturn], fleet.hunts, 'jupiter', 1000);
    expect(picture.cards.map((card) => [card.world, card.state])).toEqual([
      ['saturn', 'offer'],
      ['jupiter', 'quiet'],
    ]);
    expect(picture).toMatchObject({ inHand: 0, onOffer: 1, done: 1, earned: jupiter().bounty });
    const card = picture.cards[1];
    expect(card.quietFor).toBe(86_400);
    expect(huntWord(card)).toBe('Quiet');
    expect(huntCall(card)).toBe('Carme Roost lies empty. Another crew takes it up in 1 d 00 h.');
    const all = huntPicture([quiet], fleet.hunts, 'jupiter', 1000);
    expect(huntsCall(all)).toBe('Every haven lies empty. The lanes are quiet for now.');
    expect(huntsCall(huntPicture([], emptyFleet().hunts, undefined, 0))).toBe('No local force reports raiders.');
  });
});
