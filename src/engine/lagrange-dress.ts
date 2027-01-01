import { TAU } from '../lib/astro/constants';
import { designFor, hasModule, type Design, type Port } from '../lib/flight/ship-stations';
import { strobe, type P, type StationKit } from './station-kit';

// What a service hub at a balance point wears. All stations share one hub, and
// this says from afar what hers is for: tanks where things are kept, crates and
// a crane where they are made, a gallery where people live, and fins where
// something has to stay cool. And the houses of the Still Watch.

const white = 0xe4edf6,
  cream = 0xf1ede0,
  alloy = 0xc4d1df,
  steel = 0x647b93,
  dark = 0x1e2c43,
  signal = 0xf0661a,
  gold = 0xe8b24a,
  amber = 0xff9942,
  warm = 0xffc98a,
  lamp = 0x5c97ff,
  ice = 0x71edff,
  leaf = 0x229683,
  rust = 0x9a5b41;
const sides = [-1, 1];
const decks = { u: 1.6, v: 1.2 };
const around = (r: number, a: number, y: number): P => [r * Math.cos(a), y, r * Math.sin(a)];
// Between the avionics on her back and the sensors on her shoulders.
const bays = [-0.36, -1.06, Math.PI + 1.06, Math.PI + 0.36];

const dress: Partial<Record<Design, (k: StationKit, trim: number) => void>> = {};
for (const design of ['roadstead', 'bunker', 'shiplot', 'mothballs'] as const)
  dress[design] = (k, trim) => {
    bays.forEach((a, i) => {
      const at = around(49.5, a, 232);
      k.capsule(at, 'y', 11, 116, i % 3 ? white : trim, { head: 0.8 });
      for (const d of [-36, 0, 36]) {
        k.collar([at[0], at[1] + d, at[2]], 'y', 11, 1.8, 0.9, d ? steel : amber);
        k.tube(around(34, a, 232 + d), around(40, a, 232 + d), 3, steel, { sides: 6 });
      }
      k.pipe([around(49.5, a, 289), around(49.5, a, 298), around(42, a, 303), around(20, a, 307)], 1.5, warm, {
        sides: 5,
      });
    });
  };
for (const design of ['freeyard', 'hullworks'] as const)
  dress[design] = (k, trim) => {
    const tones = [rust, trim, alloy, amber, steel, white];
    bays.forEach((a, i) => {
      for (const r of [39, 66]) k.tube(around(r, a, 178), around(r, a, 288), 1.3, amber, { sides: 4 });
      for (let j = 0; j < 5; j++) {
        const y = 184 + j * 22;
        k.tube(around(34, a, y - 8), around(66, a, y - 8), 1, steel, { sides: 4 });
        if ((i * 3 + j * 2) % 7 === 3) continue;
        k.pod(...around(53, a, y), 22, 14, 15, tones[(i * 2 + j) % 6], { angle: a, round: 0.12 });
      }
    });
    // A crane that swings over the crates, with a hook on a line.
    k.turning(6, () => {
      k.hoop(18, 311, 2.2, amber, 0, 6);
      k.truss([0, 314, 0], [0, 330, 0], 12, amber, { bays: 1 });
      k.truss([-26, 330, 0], [84, 330, 0], 7, amber, { bays: 13 });
      k.pod(-28, 330, 0, 16, 11, 13, dark, { round: 0.3 });
      k.tube([72, 328, 0], [72, 302, 0], 0.5, alloy, { sides: 3 });
      k.pod(72, 300, 0, 6, 5, 6, trim, { round: 0.5 });
      k.ball(86, 330, 0, 2, 0xff5448, strobe(0.4));
    });
  };
for (const design of ['torus', 'raft', 'sunfarm'] as const)
  dress[design] = (k, trim) => {
    // Two glass galleries, and a garden on the roof of each.
    for (const y of [188, 254]) {
      k.lathe(
        [0, 0, 0],
        'y',
        [
          [35, y - 11, dark, 0],
          [47, y - 7, trim, 0],
          [50, y - 5, cream, -1.2],
          [50, y + 7, cream, 0],
          [48, y + 9, leaf, 0.42],
          [40, y + 12, white, 0],
          [35, y + 13],
        ],
        white,
        { cells: decks },
      );
      for (let i = 0; i < 12; i++)
        k.tube(around(50.4, (TAU * i) / 12, y - 5), around(50.4, (TAU * i) / 12, y + 7), 0.8, white, { sides: 4 });
      k.hoop(51, y + 8, 0.7, warm, 1.5, 4);
    }
  };
for (const design of ['deepwatch', 'collider', 'helios'] as const)
  dress[design] = (k, trim) => {
    bays.forEach((a, i) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (const r of [44, 66]) k.tube(around(r, a, 176), around(r, a, 292), 1, steel, { sides: 4 });
      for (let j = 0; j < 4; j++) {
        const y = 192 + j * 28;
        k.plate(around(58, a, y), [20 * c, 0, 20 * s], [0, 12.4, 0], j % 3 ? white : trim);
        k.tube(around(37, a, y), around(77, a, y), 0.9, ice, { sides: 4, glow: 0.5 });
      }
      k.ball(...around(79, a, 292), 1.6, ice, strobe(i / 4));
    });
  };

/** A house of the Watch: a drum on a boom, with its doors below, its fighters on the roof and a blue lamp on top. */
function watchHouse(k: StationKit) {
  const x = -78,
    y = 270;
  k.truss([-34, y, 0], [x + 20, y, 0], 11, steel, { bays: 3 });
  k.tube([-34, y, 0], [x + 20, y, 0], 3.6, cream, { sides: k.seg(10) });
  k.lathe(
    [x, y, 0],
    'y',
    [
      [0, -17, dark, 0],
      [17, -17],
      [21, -13, cream, 0],
      [21, -8, cream, -1.2],
      [21, -2, cream, 0],
      [21, 1, signal, 0],
      [21, 7, gold, 0],
      [21, 8.4, cream, 0],
      [21, 13],
      [18, 17, dark, 0],
      [0, 17],
    ],
    cream,
    { cells: decks },
  );
  // The roof is a deck for four. Lamps run along its edge.
  k.pod(x, y + 18.6, 0, 48, 2.6, 30, dark, { round: 0.25, bevel: 0.4 });
  for (const s of sides) {
    k.box(x, y + 18.6, s * 15.3, 44, 1, 0.5, gold, 0, 1.6);
    for (let i = 0; i < 3; i++) k.box(x - 10 + i * 10, y + 20, 0, 0.5, 0.3, 24, cream);
    // A cutter lies at either side, against a pad.
    k.pod(x, y - 9, s * 23, 9, 11, 7, dark, { round: 0.4 });
    k.box(x, y - 9, s * 26.8, 6, 7, 0.6, ice, 0, 1.3);
    k.tube([x + s * 21, y + 19, 12 * s], [x + s * 21, y + 33, 12 * s], 0.5, alloy, { sides: 4, r2: 0.2 });
  }
  k.tube([x + 22, y + 18, -11], [x + 22, y + 44, -11], 0.9, alloy, { sides: 5, r2: 0.4 });
  k.ball(x + 22, y + 45.5, -11, 2.4, lamp, strobe(0));
  k.dish([x + 22, y + 32, -11], [0.5, 0.2, -0.8], 5, 1.5, white, signal);
  // The lamp over the door, which never goes out.
  k.box(x, y - 18, 0, 9, 1.4, 3.4, lamp, 0, 2.6);
}

export function attachLagrangeDress(port: Port, k: StationKit) {
  if (port.slot === null) return;
  dress[designFor(port)]?.(k, port.color);
  if (hasModule(port, 'watchhouse')) watchHouse(k);
}
