import { describe, it, expect } from 'vitest';
import {
  configure,
  departureHold,
  distribute,
  impact,
  initialGrid,
  jumpHold,
  projectJump,
  testJump,
  repairRate,
  presets,
  type Grid,
} from '../../lib/flight/aurora/grid';
import { manifest, requires, systems, mains, type SystemId } from '../../lib/flight/aurora/manifest';
import { decks, stations } from './interior/layout';
import { circuitAt, locationOf, flightHold, weaponHold, activeLoads } from './systems';
import { advanceShip, orderRepair, teamOn } from './damage';
import { initialFlights, securedFlights } from './sortie';
import { weapons } from './exercise';
const isolated = (...ids: SystemId[]): Grid => ({ ...initialGrid(), off: [...initialGrid().off, ...ids] });
const tick = (g: Grid, n: number) => advanceShip(g, distribute(g), n);
describe('Aurora services', () => {
  it('connects each compartment and station to a circuit and every system to the hull', () => {
    for (const [deck, d] of decks.entries())
      for (const [room, r] of d.rooms.entries())
        expect(manifest[circuitAt({ level: 'room', deck, room })], r.name).toBeDefined();
    for (const [station, st] of stations.entries())
      expect(manifest[circuitAt({ level: 'station', station })], st.name).toBeDefined();
    for (const id of systems) expect(['room', 'bridge']).toContain(locationOf(id).level);
  });
  it('keeps distribution balanced through single faults, high loads, presets and dependency loss', () => {
    for (const p of presets)
      for (const id of systems) {
        const g = configure(initialGrid(), p);
        g.health[id] = 0;
        const d = distribute(g, { burn: 3, eagles: true, petrels: true, weapon: 'rails' });
        let generated = 0,
          consumed = 0;
        for (const key of systems) {
          const r = d.rows[key];
          if (!r.online && r.power !== 0) throw Error(key + ' drew power while offline');
          if (r.online && (requires[key] ?? []).some((dep) => !d.rows[dep].online))
            throw Error(key + ' missing dependency');
          if (manifest[key].rating < 0) generated += r.power;
          else consumed += r.power;
        }
        expect(generated).toBe(d.capacity);
        expect(consumed).toBe(d.used);
        expect(d.spare).toBeGreaterThanOrEqual(0);
      }
  });
  it('protects the air loop, honors priorities, and permits fusion black start', () => {
    const low = isolated('r1', 'r2');
    const d = distribute(low);
    expect(d.rows.cargo.status).toBe('Shed');
    const promoted = distribute({ ...low, priority: 'cargo' });
    expect(promoted.rows.cargo.online).toBe(true);
    expect(promoted.rows.air.online).toBe(true);
    const off = isolated(...mains);
    expect(distribute(off).used).toBe(0);
    const emergency = distribute(configure(off, 'Emergency'));
    expect(emergency.capacity).toBe(64);
    expect(emergency.rows.air.online && emergency.rows.bridge.online).toBe(true);
    expect(emergency.rows.rails.online).toBe(false);
  });
  it('uses independent oxygen and shield reserves with a manual path out of total failure', () => {
    let g = tick(isolated('air', 'shield'), 70);
    expect(g.oxygen).toBe(30);
    expect(g.shield).toBe(0);
    expect(distribute(g).air).toBe(true);
    g = tick(g, 32);
    expect(distribute(g).air).toBe(false);
    g = tick(configure(g, 'Cruise'), 25);
    expect([g.oxygen, g.shield]).toEqual([100, 100]);
    const dead = orderRepair({ ...isolated(...mains), health: { r1: 0 } }, 'r1');
    expect(repairRate(distribute(dead), 'r1')).toBe(2);
    // A party in the field works at three tenths of that, after its walk
    // from the post: four seconds, then a hundred points at 0.6 a second.
    expect(tick(dead, 170).health.r1).toBeLessThan(100);
    expect(tick(dead, 171).health.r1).toBe(100);
  });
  it('holds departure for disabled avionics and limits acceleration with a damaged motor', () => {
    expect(departureHold(initialGrid(), 3)).toBeUndefined();
    expect(departureHold(isolated('computer'), 1)?.id).toBe('computer');
    const hit = impact(initialGrid(), 'Missile salvo');
    expect(departureHold(hit, 2)?.id).toBe('d4');
    expect(departureHold(hit, 1)).toBeUndefined();
    expect(departureHold(tick(orderRepair(hit, 'd4'), 6), 3)?.id).toBe('d4');
    expect(departureHold(tick(orderRepair(hit, 'd4'), 14), 3)).toBeUndefined();
  });
  it('absorbs hits in layers and propagates cooling failure', () => {
    const through = impact(isolated('pd', 'ecm', 'shield'), 'Missile salvo');
    const covered = impact(initialGrid(), 'Missile salvo');
    expect(through.health.armor!).toBeLessThan(covered.health.armor!);
    expect(through.health.d4).toBe(0);
    expect(impact(initialGrid(), 'Plasma hit').health.sensors).toBeLessThan(100);
    const d = distribute(impact(initialGrid(), 'Coolant leak'));
    expect(d.rows.r3.power).toBe(30);
    expect(d.rows.d2.status).toBe('Blocked');
    expect(d.rows.shield.online).toBe(false);
  });
  it('trips and repairs each installed circuit, including damage control itself', () => {
    for (const id of systems) {
      const fault = impact(initialGrid(), 'System fault', id);
      expect(distribute(fault).rows[id].status).toBe('Offline');
      // Plating is the slowest: eighty points at 0.4 a second.
      const restored = tick(orderRepair(fault, id), id === 'armor' ? 210 : 60);
      expect(restored.health[id]).toBe(100);
      expect(teamOn(restored, { system: id })).toBe(-1);
    }
  });
  it('checks both flight groups and the selected battery at surge power', () => {
    expect(flightHold(isolated('comms'), {}, 'eagles')?.id).toBe('ops');
    expect(flightHold(isolated('petrels'), { petrels: true }, 'eagles')?.id).toBe('petrels');
    for (const w of weapons) expect(weaponHold(isolated('tracking'), {}, w)).toBeDefined();
    expect(weaponHold(isolated('r1', 'r2'), {}, 'Railguns')).toBeDefined();
    const deck = initialFlights();
    deck.eagles.time = 2;
    expect(
      distribute(initialGrid(), activeLoads(deck, 0)).used -
        distribute(initialGrid(), activeLoads(securedFlights, 0)).used,
    ).toBe(24);
  });
});
describe('Synchronized jump banks', () => {
  it('requires a separate antimatter feed for each charging bank, never fusion', () => {
    const g = configure(initialGrid(), 'Jump prep');
    const d = distribute(g);
    expect(d.rows.port.charger).toBe('r1');
    expect(d.rows.starboard.charger).toBe('r2');
    expect(tick(g, 12)).toMatchObject({ charging: false, port: 100, starboard: 100 });
    const emergency = configure(initialGrid(), 'Emergency');
    const onlyOne = {
      ...emergency,
      off: emergency.off.filter((id) => !['r4', 'port', 'starboard'].includes(id)),
      charging: true,
    };
    expect(tick(onlyOne, 12)).toMatchObject({ port: 100, starboard: 40 });
    expect(tick(onlyOne, 1).starboard).toBe(40);
    expect(tick(tick(onlyOne, 12), 2).starboard).toBe(50);
    expect(tick({ ...onlyOne, off: [...onlyOne.off, 'r4'] }, 12).port).toBe(40);
  });
  it('preserves the vector, rejects solid paths and debits both banks only on success', () => {
    const g = tick(configure(initialGrid(), 'Jump prep'), 12);
    const shot = projectJump('Long jump', 31, Math.PI / 2);
    expect(shot.dx).toBeCloseTo(0);
    expect(shot.dy).toBeCloseTo(100000);
    expect(shot.speed).toBe(31);
    expect(testJump(g, 'Blocked path')).toBe(g);
    expect(testJump(g)).toMatchObject({ port: 20, starboard: 20 });
    expect(testJump(testJump(g), 'Short hop')).toMatchObject({ port: 0, starboard: 0 });
    const lost = { ...g, health: { fieldS: 0 } };
    expect(jumpHold(lost, distribute(lost))?.id).toBe('fieldS');
    expect(testJump(lost)).toBe(lost);
  });
});
