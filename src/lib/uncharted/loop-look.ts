// A line as a drawing: a long ring with its stops on it, 320 by 104. The ship
// goes round it clockwise, out along the top and back along the foot.

export const LOOP = { w: 320, h: 104, left: 22, right: 298, top: 32, foot: 72 };
const r = (LOOP.foot - LOOP.top) / 2, flat = LOOP.right - LOOP.left - 2 * r, bend = Math.PI * r, all = 2 * (flat + bend);
export const loopPath = `M${LOOP.left + r} ${LOOP.top}H${LOOP.right - r}A${r} ${r} 0 0 1 ${LOOP.right - r} ${LOOP.foot}H${LOOP.left + r}A${r} ${r} 0 0 1 ${LOOP.left + r} ${LOOP.top}Z`;

/** A point on it, by how far along: nought is the left end, half is the right one. */
export function onLoop(part: number) {
  // From the left end up the bend, along the top, round the right bend and home along the foot.
  let s = ((((part % 1) + 1) % 1) * all) % all;
  const arc = (cx: number, from: number, by: number) => ({ x: cx + r * Math.cos(from + by / r), y: LOOP.top + r + r * Math.sin(from + by / r) });
  if (s < bend / 2) return arc(LOOP.left + r, Math.PI, s);
  s -= bend / 2;
  if (s < flat) return { x: LOOP.left + r + s, y: LOOP.top };
  s -= flat;
  if (s < bend) return arc(LOOP.right - r, -Math.PI / 2, s);
  s -= bend;
  if (s < flat) return { x: LOOP.right - r - s, y: LOOP.foot };
  return arc(LOOP.left + r, Math.PI / 2, s - flat);
}
/** Where each stop sits, and where its name is written: at the ends inside the ring, along it above and below. */
const places: Record<number, readonly number[]> = { 2: [0, 0.5], 3: [0, 0.36, 0.64], 4: [0.14, 0.36, 0.64, 0.86] };
export function stopsOn(n: number) {
  return (places[n] ?? places[4]).slice(0, n).map((part) => {
    const { x, y } = onLoop(part), end = part === 0 || part === 0.5;
    return end
      ? { part, x, y, tx: part ? x - 13 : x + 13, ty: y + 4, anchor: part ? ('end' as const) : ('start' as const) }
      : { part, x, y, tx: x, ty: y === LOOP.top ? y - 13 : y + 22, anchor: 'middle' as const };
  });
}
/** Where a ship is that is so many stops round, with a fraction for the leg she is on. */
export function shipOn(n: number, at: number) {
  const stops = stopsOn(n), i = Math.floor(at) % n, a = stops[i].part, b = stops[(i + 1) % n].part;
  return onLoop(a + (at - Math.floor(at)) * ((((b - a) % 1) + 1) % 1 || 1));
}
