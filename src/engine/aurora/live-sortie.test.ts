import { MeshBasicMaterial, Texture } from 'three';
import { makeFlightDeck } from './flight-deck';
import { describe, expect, it } from 'vitest';
import { BattleField } from '../battle-field';
import { subtract } from '../../lib/flight/propagator';
import { liftClear, Sortie, transfer } from './live-sortie';
import { launchTubes, lengthM, parking, slot } from './airframes';
import { laneStagger } from './squadrons';
import { metresPerUnit } from './profile';
import { railState, releaseTime } from './catapult';
import { physicsStep } from './flight-physics';
import { deckLoad, securedFlights } from './sortie';

describe('live flight deck', () => {
  it.each(['eagle', 'corinari', 'takaran'] as const)(
    'uses the four lanes and clears the bow before unfolding %s',
    (wing) => {
      const flight = new Sortie('eagles', wing, true, new BattleField());
      flight.advance(transfer + releaseTime);
      for (const unit of flight.members) {
        expect(unit.deltaV).toBe(5000);
        if (unit.second) continue;
        expect(unit.stage).toBe('Clear bow');
        expect(unit.position[0] - lengthM[wing] / 2).toBeGreaterThan(slot.fore * metresPerUnit);
        expect(unit.pose.spread).toBeCloseTo(0);
        expect(unit.velocity[0]).toBeCloseTo(railState(unit.side, false, releaseTime).velocity[0]);
      }
      // The outboard tube of each side fires a moment after the inboard one.
      flight.advance(laneStagger);
      for (const unit of flight.members.filter((u) => u.second)) {
        expect(unit.position[1]).toBeCloseTo(railState(unit.side, true, releaseTime).position[1]);
        expect(unit.stage).toBe('Clear bow');
      }
    },
  );
  it.each(['petrels', 'eagles'] as const)('flies %s home under thrust and recovers the entire group', (craft) => {
    const field = new BattleField({
      name: 'Earth',
      mu: 3.986e14,
      radius: 6371000,
      position: [7000000, 0, 0],
      velocity: [0, 7546, 0],
    });
    const flight = new Sortie(craft, 'eagle', true, field);
    flight.advance(150);
    for (const unit of flight.members) {
      expect(unit.stage).toBe('On station');
      expect(Math.hypot(...subtract(unit.position, unit.station))).toBeLessThan(0.02);
      expect(unit.deltaV).toBeLessThan(unit.fighter ? 5000 : 1800);
    }
    const home = new Sortie(craft, 'eagle', false, field, flight);
    expect(home.members[0].deltaV).toBe(flight.members[0].deltaV);
    let collision = false;
    for (let i = 0; i < 1500; i++) {
      home.advance(0.1);
      // One fighter on a lift at a time. The next starts down over it only
      // once it has taken the first below.
      const port = home.members.filter((u) => u.side < 0);
      const lowering = port.filter((u) => u.stage === 'Lift down');
      const coming = port.filter((u) => u.stage === 'Descent');
      if (lowering.length > 1 || coming.length > 1) collision = true;
      if (coming.length && lowering.some((u) => u.phase < liftClear)) collision = true;
    }
    expect(collision).toBe(false);
    expect(home.advance(0)).toBe(securedFlights[craft]);
    for (const unit of home.members) {
      expect(Math.hypot(...subtract(unit.position, unit.stand))).toBeLessThan(0.02);
      expect(unit.deltaV).toBeLessThan(flight.member(unit.side, unit.second).deltaV);
    }
  });
  it.each(['eagle', 'corinari', 'takaran'] as const)(
    'counts each returning %s as its own lift delivers it to its stand',
    (wing) => {
      const home = new Sortie('eagles', wing, false, new BattleField());
      const { parked, stands } = parking(wing);
      let berthed = 0;
      for (let tick = 0; tick < 150 / physicsStep; tick++) {
        const eagles = home.advance(physicsStep);
        berthed = parked.length + deckLoad({ ...securedFlights, eagles }).eagles;
        const away = home.members.filter((unit) => unit.stage !== 'Secured').length;
        expect(berthed).toBe(stands.length - away);
        if (!eagles.live) break;
      }
      expect(berthed).toBe(stands.length);
    },
  );
  it('moves only the selected battle door and restores it when the drill ends', () => {
    const deck = makeFlightDeck(new MeshBasicMaterial(), new Texture());
    const launched = deck.fighters.find((f) => f.lead && f.side < 0)!;
    deck.update(securedFlights, 1, 'eagle', { time: 2, laneStart: [0] });
    // Drawn back by more than its own length, so the whole mouth is open.
    const { door } = launchTubes[0];
    expect(launched.door.door.position.x).toBeLessThan(-Math.max(...door.fore.map((x, i) => x - door.aft[i])));
    expect(launched.escort.root.visible).toBe(false);
    for (const other of deck.fighters.filter((f) => f !== launched)) expect(other.door.door.position.x).toBeCloseTo(0);
    deck.update(securedFlights, 1, 'eagle', { time: 6, laneStart: [0] });
    expect(launched.door.door.position.x).toBeCloseTo(0);
    expect(launched.escort.root.visible).toBe(false);
    deck.update(securedFlights, 1);
    expect(launched.escort.root.visible).toBe(true);
    deck.dispose();
  });
  it('coasts without fuel instead of hitting a scripted waypoint', () => {
    const flight = new Sortie('eagles', 'eagle', true, new BattleField());
    const unit = flight.members[0];
    unit.deltaV = 0;
    flight.advance(transfer + releaseTime);
    const x = unit.position[0];
    const v = unit.velocity[0];
    flight.advance(60);
    expect(unit.position[0]).toBeCloseTo(x + 60 * v);
    expect(unit.done).toBe(false);
  });
  it('integrates the same state at accelerated and real frame rates', () => {
    const slow = new Sortie('petrels', 'eagle', true, new BattleField());
    const fast = new Sortie('petrels', 'eagle', true, new BattleField());
    for (let i = 0; i < 720; i++) slow.advance(1 / 60);
    for (let i = 0; i < 120; i++) fast.advance(6 / 60);
    expect(slow.members).toEqual(fast.members);
    expect(slow.members[0].trail.length).toBeGreaterThan(0);
    expect(slow.members[0].load).toBeLessThanOrEqual(1.50001);
  });
});
