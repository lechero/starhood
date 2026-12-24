import { apron, lift, liftTop } from './airframes';
import { halfBeam, stations, surface } from './profile';

// Wells let into the crown plating, each over a span of the keel and of one
// side: the apron and the recovery lift. A well without a depth keeps the
// camber of its aft edge as its floor. The lift shaft goes down to B deck.
// The apron is a painted deck, the shaft dark. The launch tubes are cut
// through the laid plating afterwards: see shell.ts.
export const wells: { from: number; to: number; inner: number; outer: number; deck?: boolean; depth?: number }[] = [
  { from: apron.aft, to: apron.fore, inner: 0, outer: apron.half, deck: true },
  { from: lift.x - lift.half, to: lift.x + lift.half, inner: lift.y - lift.half, outer: lift.y + lift.half, depth: liftTop },
];

// Frames of the full hull, stern to bow. Each well begins and ends on one.
export const ribs = (() => {
  const xs = stations.flatMap(([x], i) => {
    if (!i) return [x];
    const start = stations[i - 1][0],
      // Spend subdivisions on the tight bow and stern.
      n = Math.ceil((x - start) / (x > 88 || x < -100 ? 1.8 : 2.9));
    return Array.from({ length: n }, (_, k) => start + ((x - start) * (k + 1)) / n);
  });
  const breaks = wells.flatMap((w) => [w.from, w.to]);
  for (const x of breaks) {
    const near = xs.findIndex((v) => Math.abs(v - x) < 0.6);
    if (near > 0 && !breaks.includes(xs[near])) xs[near] = x;
    else if (near < 0) xs.push(x);
  }
  return xs.sort((a, b) => a - b);
})();

// The plating as built, between frames: its height over a point of the
// plan and its half breadth at a height. Fittings sit on these.
function between(x: number, at: (rib: number) => number) {
  const i = Math.min(ribs.length - 1, Math.max(1, ribs.findIndex((v) => v >= x)));
  const t = (x - ribs[i - 1]) / (ribs[i] - ribs[i - 1]);
  return at(ribs[i - 1]) * (1 - t) + at(ribs[i]) * t;
}
export const plating = (x: number, y: number, under = false) => between(x, (rib) => surface(rib, Math.abs(y), under));
export const breadth = (x: number, z: number) => between(x, (rib) => halfBeam(rib, z));
