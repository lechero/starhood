import * as kit from '../../classes/kit';
import { AFT, AFT_PORT, AFT_STARBOARD, FORE_PORT, FORE_STARBOARD, FRONT, PORT, STARBOARD, at, paint, radar, sides, type Ctx } from '../kit';
import { dome, door, keep, louvers, panes, whip } from './decatur-ii-parts';

// Her two towers. Each is built standing on station 120 with its foot at 0, and set
// down on the back of her or under her keel. Four radars look out of each, a
// quarter of the sky for every one, so that the two see all of it between them.

const corners = [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD];

export function tower(c: Ctx) {
  const S = 120;
  // The deckhouse that she stands on.
  const base = keep(
    c,
    [
      { z: -1, s0: S - 29, s1: S + 30, w: 20.6, cut: 6.4, aft: 5 },
      { z: 4.9, s0: S - 28, s1: S + 27.6, w: 19.4, cut: 6.2, aft: 4.8 },
      { z: 5.3, s0: S - 27.6, s1: S + 27.2, w: 18.6, cut: 6, aft: 4.6 },
    ],
    paint.haze,
  );
  // The house of the radars, and the bridge over it.
  const house = keep(
    c,
    [
      { z: 5.2, s0: S - 20, s1: S + 23.6, w: 19, cut: 7.4, aft: 7 },
      { z: 18.4, s0: S - 15.4, s1: S + 14.6, w: 15, cut: 6.2, aft: 5.9 },
      { z: 18.9, s0: S - 16.2, s1: S + 15.7, w: 16.6, cut: 6.7, aft: 6.3 },
      { z: 22.7, s0: S - 15.7, s1: S + 14.6, w: 15.6, cut: 6.4, aft: 6.1 },
      { z: 23.1, s0: S - 15.9, s1: S + 14.8, w: 16, cut: 6.5, aft: 6.2 },
      { z: 25.2, s0: S - 14, s1: S + 10, w: 11.6, cut: 4.4, aft: 4.2 },
    ],
    (tier) => (tier === 1 || tier === 3 ? paint.shaded : paint.haze),
  );
  for (const face of corners) {
    const { place } = house(0, face);
    radar(c, (a, u, l) => place(a, u + 0.5, l), 7.9, 8.9);
  }
  for (const [face, n] of [
    [FRONT, 3],
    [FORE_PORT, 6],
    [FORE_STARBOARD, 6],
  ] as const)
    panes(c, house(2, face), n, [0.34, 0.74]);
  panes(c, house(2, PORT), 5, [0.34, 0.74], [0.04, 0.5], 0.5);
  panes(c, house(2, STARBOARD), 5, [0.34, 0.74], [0.5, 0.96], 0.5);
  // The mast that leans back, a tower on the tower.
  const spire = keep(
    c,
    [
      { z: 24.8, s0: S - 13, s1: S + 7.6, w: 9.4, cut: 2.8 },
      { z: 34.4, s0: S - 13.2, s1: S - 5.2, w: 4.4, cut: 1.3 },
    ],
    paint.haze,
  );
  void base;
  void spire;
  void AFT;
  void door;
  void louvers;
  dome(c, S + 7.4, 0, 25.1, 1.7);
  const foot = [at(S - 9.4), 0, 34.3] as const,
    top = [at(S - 12.4), 0, 41] as const;
  kit.tube(c, [...foot], [...top], 0.6, paint.shaded, { r2: 0.24, seg: c.fine ? 8 : 5 });
  for (const [t, w] of [
    [0.3, 4.6],
    [0.66, 2.9],
  ]) {
    const x = foot[0] + (top[0] - foot[0]) * t,
      z = foot[2] + (top[2] - foot[2]) * t;
    kit.tube(c, [x, -w, z], [x, w, z], 0.2, paint.shaded, { seg: 5 });
    for (const side of sides) c.b.box(x, side * w, z + 0.4, 0.5, 0.5, 0.9, paint.pale);
  }
  c.b.box(top[0], 0, top[2] + 0.2, 0.6, 0.6, 0.6, paint.alarm, 2.4);
}

/** The smaller one below. */
export function lowerTower(c: Ctx) {
  const S = 120;
  keep(
    c,
    [
      { z: -1, s0: S - 22, s1: S + 22, w: 14, cut: 4.6 },
      { z: 3, s0: S - 21, s1: S + 20, w: 13, cut: 4.4 },
      { z: 3.3, s0: S - 20.6, s1: S + 19.6, w: 12.4, cut: 4.2 },
    ],
    paint.haze,
  );
  const house = keep(
    c,
    [
      { z: 3.2, s0: S - 15, s1: S + 16.6, w: 13.4, cut: 5.4 },
      { z: 12, s0: S - 11.8, s1: S + 9.6, w: 10.2, cut: 4.4 },
      { z: 12.4, s0: S - 12.4, s1: S + 10.4, w: 11.2, cut: 4.7 },
      { z: 15, s0: S - 12, s1: S + 9.6, w: 10.4, cut: 4.4 },
      { z: 16.2, s0: S - 10.6, s1: S + 6.6, w: 7.4, cut: 3 },
    ],
    (tier) => (tier === 1 ? paint.shaded : paint.haze),
  );
  for (const face of corners) radar(c, house(0, face).place, 5.5, 6.1);
  for (const face of [FRONT, FORE_PORT, FORE_STARBOARD]) panes(c, house(2, face), face === FRONT ? 2 : 4, [0.34, 0.74]);
  dome(c, S - 2, 0, 16, 2.5);
  for (const side of sides) whip(c, [at(S - 9), side * 2, 16], [at(S - 15), side * 3, 22.5]);
}
