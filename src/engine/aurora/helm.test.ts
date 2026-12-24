import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { BattleField } from '../battle-field';
import { craftDrive, gravity, physicsStep, type DriveState } from './flight-physics';
import { cruise, Helm, idle, isPilotKey, pilotReserve, stickFrom, trim, turnRates } from './helm';
import { Sortie, transfer } from './live-sortie';
import { duration } from './sortie';

const limit = craftDrive.eagles.g;
const level = { yaw: 0, pitch: 0, bank: 0 };
const craft = (velocity: Vec3 = [0, 0, 0], deltaV = 5000): DriveState => ({
  position: [0, 0, 0],
  velocity,
  deltaV,
  load: 0,
});
function fly(helm: Helm, body: DriveState, seconds: number) {
  for (let n = Math.round(seconds / physicsStep); n > 0; n--) helm.fly(body, limit);
}
const nose = (helm: Helm) => {
  const { yaw, pitch } = helm.angles();
  return [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
};

describe('the pilot’s keys', () => {
  it('maps W A S D and the arrows onto the stick', () => {
    expect(stickFrom(new Set())).toEqual(idle());
    expect(stickFrom(new Set(['KeyW']))).toMatchObject({ thrust: 1, strafe: 0 });
    expect(stickFrom(new Set(['KeyS']))).toMatchObject({ thrust: -1 });
    expect(stickFrom(new Set(['KeyA']))).toMatchObject({ strafe: -1 });
    expect(stickFrom(new Set(['KeyD']))).toMatchObject({ strafe: 1 });
    expect(stickFrom(new Set(['KeyR', 'ArrowUp', 'ArrowRight', 'KeyE']))).toMatchObject({
      lift: 1,
      pitch: 1,
      yaw: 1,
      roll: 1,
    });
    expect(stickFrom(new Set(['KeyF', 'ArrowDown', 'ArrowLeft', 'KeyQ']))).toMatchObject({
      lift: -1,
      pitch: -1,
      yaw: -1,
      roll: -1,
    });
    expect(stickFrom(new Set(['ShiftRight', 'KeyX']))).toMatchObject({ boost: true, brake: true });
  });
  it('lets opposite keys cancel and knows its own keys', () => {
    expect(stickFrom(new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD']))).toEqual(idle());
    expect(isPilotKey('KeyW')).toBe(true);
    expect(isPilotKey('Escape')).toBe(false);
    expect(isPilotKey('KeyT')).toBe(false);
  });
});

describe('a fighter under the pilot’s hand', () => {
  it('burns along the nose at cruise and at full power, and pays for it from the tank', () => {
    const helm = new Helm(level);
    const body = craft();
    helm.stick = { ...idle(), thrust: 1 };
    fly(helm, body, 1);
    expect(body.velocity[0]).toBeCloseTo(cruise * limit * gravity, 6);
    expect(body.velocity[1]).toBeCloseTo(0, 9);
    expect(body.load).toBeCloseTo(cruise * limit, 6);
    expect(5000 - body.deltaV).toBeCloseTo(body.velocity[0], 6);
    // A second of constant thrust from rest covers half the final speed.
    expect(body.position[0]).toBeCloseTo(body.velocity[0] / 2, 6);

    const hot = craft();
    helm.stick = { ...idle(), thrust: 1, boost: true };
    fly(helm, hot, 1);
    expect(hot.velocity[0]).toBeCloseTo(limit * gravity, 6);
    expect(hot.load).toBeCloseTo(limit, 6);
  });

  it('slides, lifts and backs on thrusters half as strong as the drive', () => {
    const helm = new Helm(level);
    const body = craft();
    helm.stick = { ...idle(), strafe: 1 };
    fly(helm, body, 1);
    // Starboard is the far side from the port wing, which is +Y.
    expect(body.velocity[1]).toBeCloseTo(-trim * cruise * limit * gravity, 6);
    helm.stick = { ...idle(), lift: 1 };
    fly(helm, body, 1);
    expect(body.velocity[2]).toBeCloseTo(trim * cruise * limit * gravity, 6);
    helm.stick = { ...idle(), thrust: -1 };
    fly(helm, body, 1);
    expect(body.velocity[0]).toBeCloseTo(-trim * cruise * limit * gravity, 6);
  });

  it('keeps her velocity through a turn, then burns along the new nose', () => {
    const helm = new Helm(level);
    const body = craft([120, 0, 0]);
    helm.stick = { ...idle(), yaw: 1 };
    fly(helm, body, 1);
    // The jets take a moment to reach their rate, so the turn is a little short of it.
    const turned = -helm.angles().yaw;
    expect(turned).toBeGreaterThan(turnRates.yaw * 0.8);
    expect(turned).toBeLessThan(turnRates.yaw);
    expect(body.velocity).toEqual([120, 0, 0]);
    expect(body.deltaV).toBe(5000);
    // Centre the stick: the turn dies away and the nose holds.
    helm.stick = idle();
    fly(helm, body, 2);
    const held = helm.angles().yaw;
    fly(helm, body, 1);
    expect(helm.angles().yaw).toBeCloseTo(held, 6);
    const [x, y] = nose(helm);
    helm.stick = { ...idle(), thrust: 1 };
    fly(helm, body, 1);
    const gained = cruise * limit * gravity;
    expect(body.velocity[0] - 120).toBeCloseTo(x * gained, 5);
    expect(body.velocity[1]).toBeCloseTo(y * gained, 5);
    expect(y).toBeLessThan(0);
  });

  it('pitches the nose up and rolls about it', () => {
    const helm = new Helm(level);
    const body = craft();
    helm.stick = { ...idle(), pitch: 1 };
    fly(helm, body, 0.5);
    expect(helm.angles().pitch).toBeGreaterThan(0.3);
    expect(helm.angles().yaw).toBeCloseTo(0, 9);
    const rolled = new Helm(level);
    rolled.stick = { ...idle(), roll: 1 };
    fly(rolled, body, 0.5);
    // Starboard wing down.
    expect(rolled.angles().bank).toBeGreaterThan(0.7);
    expect(rolled.angles().pitch).toBeCloseTo(0, 9);
    // With the wings on edge the canopy points to starboard, and so does the lift.
    const edge = new Helm({ yaw: 0, pitch: 0, bank: Math.PI / 2 });
    const side = craft();
    edge.stick = { ...idle(), lift: 1 };
    fly(edge, side, 1);
    expect(side.velocity[1]).toBeCloseTo(-trim * cruise * limit * gravity, 6);
    expect(side.velocity[2]).toBeCloseTo(0, 6);
  });

  it('starts on the attitude she is handed and reports it back', () => {
    const pose = { yaw: 0.7, pitch: -0.3, bank: 0.4 };
    const angles = new Helm(pose).angles();
    expect(angles.yaw).toBeCloseTo(pose.yaw, 9);
    expect(angles.pitch).toBeCloseTo(pose.pitch, 9);
    expect(angles.bank).toBeCloseTo(pose.bank, 9);
  });

  it('brakes to rest against the carrier without overshooting', () => {
    const helm = new Helm({ yaw: 1.1, pitch: 0.2, bank: -0.5 });
    const body = craft([40, -25, 10]);
    const speed = Math.hypot(...body.velocity);
    helm.stick = { ...idle(), brake: true };
    let last = speed;
    for (let n = 0; n < 600; n++) {
      helm.fly(body, limit);
      const now = Math.hypot(...body.velocity);
      expect(now).toBeLessThanOrEqual(last);
      last = now;
    }
    expect(last).toBe(0);
    expect(body.load).toBe(0);
    expect(5000 - body.deltaV).toBeCloseTo(speed, 6);
  });

  it('coasts on a dry tank', () => {
    const helm = new Helm(level);
    const body = craft([30, 0, 0], 0);
    helm.stick = { ...idle(), thrust: 1, boost: true };
    fly(helm, body, 1);
    expect(body.velocity).toEqual([30, 0, 0]);
    expect(body.position[0]).toBeCloseTo(30, 6);
    expect(body.load).toBe(0);
  });

  it('lights the nozzles that push her', () => {
    const helm = new Helm({ yaw: Math.PI / 2, pitch: 0, bank: 0 });
    // Her nose points along +Y, so a push along +Y is the main drive.
    expect(helm.plumes([0, 20, 0]).thrust).toBeGreaterThan(0.9);
    expect(helm.plumes([0, 20, 0]).brake).toBe(0);
    expect(helm.plumes([0, -20, 0]).brake).toBeGreaterThan(0.9);
    expect(helm.plumes([0, 0, 10]).lift).toBeGreaterThan(0.5);
    expect(helm.plumes([0, 0, -10]).down).toBeGreaterThan(0.5);
    // Her port wing points along -X.
    expect(helm.plumes([-10, 0, 0]).lateral).toBeGreaterThan(0.5);
  });
});

describe('taking a fighter from the autopilot', () => {
  const station = () => {
    const flight = new Sortie('eagles', 'eagle', true, new BattleField());
    for (let n = 0; n < 400 && !flight.members.every((u) => u.done); n++) flight.advance(1);
    expect(flight.members.every((u) => u.stage === 'On station')).toBe(true);
    return flight;
  };

  it('cannot take a fighter on the rail, or a shuttle', () => {
    const flight = new Sortie('eagles', 'eagle', true, new BattleField());
    flight.advance(transfer / 2);
    const [lead] = flight.members;
    expect(lead.stage).toBe('Transfer rail');
    expect(lead.takeable).toBe(false);
    expect(lead.take()).toBe(false);
    expect(lead.helm).toBeUndefined();
    const shuttles = new Sortie('petrels', 'eagle', true, new BattleField());
    for (let n = 0; n < 400 && !shuttles.members.every((u) => u.done); n++) shuttles.advance(1);
    expect(shuttles.members[0].take()).toBe(false);
  });

  it('flies one by hand while her wing holds station', () => {
    const flight = station();
    const [mine, ...wing] = flight.members;
    const home = [...mine.position];
    const held = wing.map((u) => [...u.position]);
    // With all four on station the launch reel has run out.
    expect(flight.advance(0).time).toBe(duration.eagles);
    expect(mine.take()).toBe(true);
    expect(mine.stage).toBe('Manual');
    // She is no longer finished, so the deck keeps the sortie running.
    expect(flight.advance(0).time).toBeLessThan(duration.eagles);
    mine.helm!.stick = { ...idle(), thrust: 1 };
    flight.advance(4);
    expect(mine.stage).toBe('Manual');
    expect(Math.hypot(...mine.velocity)).toBeCloseTo(4 * cruise * limit * gravity, 3);
    expect(Math.hypot(...mine.position.map((x, i) => x - home[i]))).toBeGreaterThan(100);
    expect(mine.load).toBeCloseTo(cruise * limit, 6);
    expect(mine.pose.thrust).toBeGreaterThan(0.9);
    expect(mine.pose.gear).toBe(0);
    for (const [i, unit] of wing.entries()) {
      expect(unit.stage).toBe('On station');
      expect(unit.position).toEqual(held[i]);
    }
    expect(flight.members.every((u) => u.done)).toBe(false);
  });

  it('draws her on the attitude the pilot holds, not along her velocity', () => {
    const flight = station();
    const [mine] = flight.members;
    mine.take();
    // Run off whatever part of a second the launch left over, stick idle,
    // so the turn below lasts exactly as long as it says.
    flight.advance(0);
    mine.helm!.stick = { ...idle(), yaw: -1, pitch: 1 };
    flight.advance(1.5);
    // She turned in place: no velocity to follow.
    expect(Math.hypot(...mine.velocity)).toBeLessThan(1e-6);
    expect(mine.pose.yaw).toBeGreaterThan(0.5);
    expect(mine.pose.pitch).toBeGreaterThan(0.5);
    expect(mine.pose.yaw).toBeCloseTo(mine.helm!.angles().yaw, 9);
  });

  it('flies home to her station when the pilot lets go', () => {
    const flight = station();
    const [mine] = flight.members;
    const home = [...mine.position];
    mine.take();
    mine.helm!.stick = { ...idle(), thrust: 1, strafe: 1, boost: true };
    flight.advance(6);
    expect(Math.hypot(...mine.position.map((x, i) => x - home[i]))).toBeGreaterThan(500);
    mine.release();
    expect(mine.helm).toBeUndefined();
    expect(mine.stage).toBe('Form up');
    for (let n = 0; n < 600 && !mine.done; n++) flight.advance(1);
    expect(mine.stage).toBe('On station');
    expect(Math.hypot(...mine.position.map((x, i) => x - home[i]))).toBeLessThan(0.05);
    expect(mine.velocity).toEqual([0, 0, 0]);
    expect(mine.takeable).toBe(true);
  });

  it('takes her home by itself when the tank is down to the reserve', () => {
    const flight = station();
    const [mine] = flight.members;
    mine.take();
    mine.helm!.stick = { ...idle(), thrust: 1, boost: true };
    for (let n = 0; n < 200 && mine.helm; n++) flight.advance(1);
    expect(mine.helm).toBeUndefined();
    expect(mine.stage).toBe('Form up');
    const speed = Math.hypot(...mine.velocity);
    expect(mine.deltaV).toBeLessThanOrEqual(pilotReserve(speed));
    expect(mine.deltaV).toBeGreaterThan(speed);
    expect(mine.takeable).toBe(false);
    // The reserve is enough to stop and come home.
    for (let n = 0; n < 4000 && !mine.done; n++) flight.advance(1);
    expect(mine.stage).toBe('On station');
    expect(mine.deltaV).toBeGreaterThan(0);
  });

  it('can be taken on the way home and is recovered after', () => {
    const out = station();
    const back = new Sortie('eagles', 'eagle', false, out.field, out);
    back.advance(2);
    const [mine] = back.members;
    expect(mine.stage).toBe('Approach');
    expect(mine.take()).toBe(true);
    mine.helm!.stick = { ...idle(), lift: 1 };
    back.advance(3);
    mine.release();
    expect(mine.stage).toBe('Approach');
    for (let n = 0; n < 900 && !back.members.every((u) => u.done); n++) back.advance(1);
    expect(mine.stage).toBe('Secured');
  });
});
