import { describe, expect, it } from 'vitest';
import { ShotPlayer, acrossHer, poseIn, type Shot } from './ship-shot';

const pass: Shot = {
  name: 'pass', in: 1, out: 2,
  frames: [
    { t: 0, round: -30, rise: 8, span: 80, at: [20, 0, 2] },
    { t: 3, round: -80, rise: 12, span: 120, at: [5, 0, 0] },
    { t: 8, round: -150, rise: 16, span: 190, at: [0, 0, 0] },
  ],
};
const stay: Shot = { name: 'stay', in: 1, out: 1.5, hold: true, clear: '.card', frames: [{ t: 0, round: -20, rise: 10, span: 50, at: [0, 0, 0] }, { t: 4, round: -50, rise: 20, span: 60, at: [0, 0, 0] }] };

describe('a shot of the ship', () => {
  it('goes through every frame, and stays on the first and the last', () => {
    for (const { t, ...frame } of pass.frames) {
      const pose = poseIn(pass, t);
      expect(pose.round).toBeCloseTo(frame.round, 6);
      expect(pose.rise).toBeCloseTo(frame.rise, 6);
      expect(pose.span).toBeCloseTo(frame.span, 6);
      pose.at.forEach((v, i) => expect(v).toBeCloseTo(frame.at[i], 6));
    }
    expect(poseIn(pass, -5).round).toBeCloseTo(-30, 6);
    expect(poseIn(pass, 99).round).toBeCloseTo(-150, 6);
  });
  it('never jerks at a frame, and starts and ends at rest', () => {
    const speed = (t: number, d: number) => (poseIn(pass, t + d).round - poseIn(pass, t).round) / d;
    expect(speed(3, 1e-4)).toBeCloseTo(speed(3, -1e-4), 1);
    expect(speed(0, 1e-4)).toBeCloseTo(0, 1);
    expect(speed(8, -1e-4)).toBeCloseTo(0, 1);
  });
  it('has all of her in an upright view from the side, and needs less from her bow', () => {
    expect(acrossHer(-90, 140)).toBeGreaterThan(150);
    expect(acrossHer(-15, 140)).toBeLessThan(70);
    expect(acrossHer(-60, 140)).toBeCloseTo(acrossHer(60, 140), 9);
    expect(acrossHer(-90, 0)).toBe(0);
  });
});

describe('the one who plays it', () => {
  const run = (player: ShotPlayer, seconds: number, still = false, touched = false, away = false) => {
    let pose;
    for (let t = 0; t < seconds - 1e-9; t += 0.05) pose = player.step(0.05, still, touched, away);
    return pose;
  };
  it('comes in from the captain’s camera and is back there by the last frame', () => {
    const player = new ShotPlayer();
    expect(player.step(0.05, false, false)).toBeUndefined();
    player.play(pass);
    run(player, 0.5);
    expect(player.weight).toBeCloseTo(0.5, 1);
    run(player, 1);
    expect(player.weight).toBe(1);
    expect(player.moving).toBe(true);
    run(player, 6.7);
    expect(player.step(0.05, false, false)).toBeUndefined();
    expect(player.weight).toBe(0);
    expect(player.moving).toBe(false);
  });
  it('holds until it is told to let go, and then asks for no more frames than it needs', () => {
    const player = new ShotPlayer();
    player.play(stay);
    expect(run(player, 30)?.round).toBeCloseTo(-50, 6);
    expect(player.clear).toBe('.card');
    expect(player.moving).toBe(false);
    player.play(stay);
    expect(run(player, 0.1)?.round).toBeCloseTo(-50, 6);
    player.play(undefined);
    expect(player.name).toBeUndefined();
    expect(run(player, 1)).toBeDefined();
    expect(run(player, 1)).toBeUndefined();
  });
  it('gives the view to a hand on it at once', () => {
    const player = new ShotPlayer();
    player.play(stay);
    run(player, 3);
    expect(run(player, 0.45, false, true)).toBeUndefined();
  });
  it('waits for the view to come to her, but not for ever', () => {
    const player = new ShotPlayer();
    player.play(stay);
    expect(run(player, 2, false, false, true)).toBeUndefined();
    expect(run(player, 1)).toBeDefined();
    const other = new ShotPlayer();
    other.play(stay);
    run(other, 6, false, false, true);
    expect(run(other, 1)).toBeUndefined();
  });
  it('goes over from one shot to the next without the camera in between', () => {
    const player = new ShotPlayer();
    player.play(stay);
    run(player, 3);
    player.play(pass);
    const first = player.step(0.02, false, false)!;
    expect(player.weight).toBe(1);
    expect(Math.abs(first.round - poseIn(stay, 3).round)).toBeLessThan(3);
  });
  it('is a cut for who wants no travel, and leaves out what only passes by', () => {
    const player = new ShotPlayer();
    player.play(stay);
    expect(player.step(0.02, true, false)?.round).toBeCloseTo(-50, 6);
    expect(player.weight).toBe(1);
    player.play(undefined);
    expect(player.step(0.02, true, false)).toBeUndefined();
    player.play(pass);
    expect(player.step(0.02, true, false)).toBeUndefined();
  });
});
