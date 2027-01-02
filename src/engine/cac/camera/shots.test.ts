import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../lib/astro/kepler';
import { berthsOf } from './berths';
import { add, clamp, dot, long, scale, unit } from './lens';
import {
  bayShot,
  choose,
  deckFrame,
  draws,
  gunFrame,
  landingFrame,
  launchFrame,
  spoiled,
  targetFrame,
  type Frame,
  type Setting,
  type Stand,
} from './shots';

const aspects = { desktop: 1.6, upright: 0.65, 'on its side': 1.9 };
const noses: Vec3[] = [
  [1, 0, 0],
  [-0.8, 0.55, 0.2],
  [0.1, -0.7, 0.7],
  [0, 0.1, -0.99],
  [0, 0, 1],
];
const setting = (over: Partial<Setting> = {}): Setting => ({
  nose: [1, 0, 0],
  head: [0, 0, 1],
  length: 19,
  target: [190, 20, 8],
  targetLength: 14,
  sun: unit([-0.8, -0.6, 0]),
  worlds: [{ way: [0, 1, 0], half: 0.49 }],
  others: [],
  aspect: 1.6,
  seconds: 0,
  ...over,
});
/** Where a place is in the picture: 0 in the middle, 1 at the edge, and undefined behind the eye. */
function inPicture({ eye, look, up, fov }: Frame, at: Vec3, aspect: number) {
  const ahead = unit(add(look, eye, -1)),
    right = unit([
      ahead[1] * up[2] - ahead[2] * up[1],
      ahead[2] * up[0] - ahead[0] * up[2],
      ahead[0] * up[1] - ahead[1] * up[0],
    ]),
    top: Vec3 = [
      right[1] * ahead[2] - right[2] * ahead[1],
      right[2] * ahead[0] - right[0] * ahead[2],
      right[0] * ahead[1] - right[1] * ahead[0],
    ],
    way = add(at, eye, -1),
    deep = dot(way, ahead),
    tall = Math.tan((fov * Math.PI) / 360);
  return deep <= 0 ? undefined : { x: dot(way, right) / deep / tall / aspect, y: dot(way, top) / deep / tall };
}
const sound = (frame: Frame) => {
  for (const v of [...frame.eye, ...frame.look, ...frame.up, frame.fov]) expect(Number.isFinite(v)).toBe(true);
  // A camera that looks along its own up has no picture.
  expect(Math.abs(dot(unit(add(frame.look, frame.eye, -1)), unit(frame.up)))).toBeLessThan(0.995);
};

describe.each(Object.entries(aspects))('held %s', (_, aspect) => {
  it.each(['Beside', 'Lead', 'Wreck'] as const)('%s has all of her in the picture, from outside of her', (shot) => {
    for (const nose of noses)
      for (const seconds of [0, 3, 12]) {
        const scene = setting({ nose, aspect, seconds, target: add([0, 0, 5], nose, 190) });
        const stand = choose(shot, (s) => draws[shot](scene, s), scene),
          frame = draws[shot](scene, stand);
        sound(frame);
        expect(long(frame.eye)).toBeGreaterThan(0.75 * scene.length);
        const at = inPicture(frame, [0, 0, 0], aspect)!;
        expect(Math.abs(at.x)).toBeLessThan(0.75);
        expect(Math.abs(at.y)).toBeLessThan(0.75);
      }
  });

  it('From the target has both of them in the picture', () => {
    const hunter: Vec3 = [-180, 30, 12];
    for (const nose of noses) {
      const scene = setting({ nose, aspect, length: 14, target: undefined });
      const frame = targetFrame(
        scene,
        choose('Target', (s) => targetFrame(scene, s, hunter), scene),
        hunter,
      );
      sound(frame);
      // All of her, and not only her middle.
      const along = scale(nose, 7);
      for (const at of [[0, 0, 0] as Vec3, along, scale(along, -1), hunter]) {
        const spot = inPicture(frame, at, aspect)!;
        expect(Math.abs(spot.x)).toBeLessThan(1);
        expect(Math.abs(spot.y)).toBeLessThan(1);
      }
    }
  });

  it('the gun camera has whom she is after near the middle', () => {
    for (const nose of noses) {
      const head = unit(add([0, 0.3, 1], nose, -dot([0, 0.3, 1], nose)));
      const target = add(scale(nose, 150), head, 6);
      const frame = gunFrame(setting({ nose, head, target, aspect }), { x: 5, z: 1.6, tip: 0.4 });
      sound(frame);
      const spot = inPicture(frame, target, aspect)!;
      expect(Math.hypot(spot.x, spot.y)).toBeLessThan(0.6);
    }
  });

  it('the bay camera stands outside of her and sees the bay', () => {
    for (const bay of [
      { at: [1, 0, -1.2] as Vec3, out: [0, 0, -1] as Vec3 },
      { at: [-2, 2.4, 0.3] as Vec3, out: [0, 1, 0] as Vec3 },
      { at: [-2, -2.4, 0.3] as Vec3, out: [0, -1, 0] as Vec3 },
    ])
      for (const seconds of [0, 2, 6]) {
        const frame = bayShot(setting({ aspect, seconds }), { side: 1, high: 0, turn: 0 }, bay);
        sound(frame);
        // On the side to which the bay opens.
        expect(dot(add(frame.eye, bay.at, -1), bay.out)).toBeGreaterThan(3);
        const spot = inPicture(frame, bay.at, aspect)!;
        expect(Math.hypot(spot.x, spot.y)).toBeLessThan(0.7);
      }
  });

  it.each(['aurora', 'simurgh', 'cruiser'] as const)('sees a launch and a landing on the %s', (model) => {
    const berths = berthsOf(model, 600),
      length = 19;
    for (const side of [1, -1])
      for (const turn of [0, 1]) {
        const stand: Stand = { side: 1, high: 0, turn };
        for (let x = 2 * length; x < 110; x += 9) {
          const craft: Vec3 = [berths.tube[0] + x, side * berths.tube[1], berths.tube[2]];
          const frame = launchFrame(berths, stand, craft, length, aspect);
          sound(frame);
          const spot = inPicture(frame, craft, aspect)!;
          expect(Math.hypot(spot.x, spot.y)).toBeLessThan(0.5);
          expect(long(add(frame.eye, craft, -1))).toBeGreaterThan(0.9 * length);
        }
        for (let up = 120; up >= 0; up -= 10) {
          const craft: Vec3 = [berths.lift[0], side * berths.lift[1], berths.lift[2] + up];
          const frame = landingFrame(berths, stand, craft, length, aspect);
          sound(frame);
          expect(frame.eye[2]).toBeGreaterThan(berths.lift[2] + 2);
          const spot = inPicture(frame, craft, aspect)!;
          expect(Math.hypot(spot.x, spot.y)).toBeLessThan(0.6);
        }
      }
  });

  it('the whole carrier fits', () => {
    const scene = setting({ length: 620, target: undefined, aspect });
    for (const seconds of [0, 30, 120]) {
      const at = { ...scene, seconds },
        frame = deckFrame(
          at,
          choose('Deck', (s) => deckFrame(at, s), at),
        );
      sound(frame);
      for (const end of [310, -310]) expect(Math.abs(inPicture(frame, [end, 0, 0], aspect)!.x)).toBeLessThan(1);
    }
  });
});

it('stands on the lit side of her, with the world behind her', () => {
  const scene = setting();
  const frame = draws.Beside(
    scene,
    choose('Beside', (s) => draws.Beside(scene, s), scene),
  );
  const back = unit(scale(frame.eye, -1));
  // Not against the Sun.
  expect(dot(back, scene.sun)).toBeLessThan(0.5);
  const off = Math.acos(clamp(dot(unit(add(frame.look, frame.eye, -1)), scene.worlds[0].way)));
  expect(off).toBeLessThan(scene.worlds[0].half + 0.5);
});

it('moves when a wing is in the way, and stays while nobody is', () => {
  const clear = setting(),
    stand = choose('Beside', (s) => draws.Beside(clear, s), clear),
    frame = draws.Beside(clear, stand);
  expect(spoiled(frame, clear)).toBe(false);
  for (const k of [0.4, 0.7, 1]) {
    const crowded = setting({ others: [{ at: scale(frame.eye, k), radius: 11 }] });
    expect(spoiled(frame, crowded)).toBe(true);
    const other = choose('Beside', (s) => draws.Beside(crowded, s), crowded);
    expect(spoiled(draws.Beside(crowded, other), crowded)).toBe(false);
  }
});

it('does not take the place it had the last time', () => {
  const scene = setting({ worlds: [] }),
    place = (last?: Stand) => choose('Wreck', (s) => draws.Wreck(scene, s), scene, { last });
  expect(place(place())).not.toEqual(place());
});
