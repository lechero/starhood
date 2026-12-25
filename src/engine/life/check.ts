import { bake } from './bake';
import type { Body } from './body';

/** What is wrong with a sculpted body, in words, and what it costs. `rough` checks a coarse one, which is quick. */
export function check(body: Body, height: number | undefined, rough = 1) {
  const problems: string[] = [];
  const start = performance.now(),
    skins = bake(body, undefined, rough),
    ms = Math.round(performance.now() - start);
  let top = -Infinity,
    low = Infinity;
  const { lo, hi } = body.box;
  const layers = skins.map(({ layer, position: p, normal: n, index }) => {
    const { name, cell } = body.layers[layer];
    if (!index.length) problems.push(`${name}: nothing was made`);
    const out = [0, 1, 2].filter((a) => {
      for (let i = a; i < p.length; i += 3) if (p[i] < lo[a] - cell || p[i] > hi[a] + cell) return true;
      return false;
    });
    if (out.length) problems.push(`${name}: reaches out of the box along ${out.map((a) => 'xyz'[a]).join(', ')}`);
    for (let i = 1; i < p.length; i += 3) {
      top = Math.max(top, p[i]);
      low = Math.min(low, p[i]);
    }
    if (n.some((v) => !Number.isFinite(v))) problems.push(`${name}: a normal is not a number`);
    return { name, triangles: index.length / 3 };
  });
  if (height !== undefined && Math.abs(body.height - height) > 0.001)
    problems.push(`height: ${body.height} m here and ${height} m on the page`);
  if (Math.abs(top - body.height) > 0.02 + 0.01 * rough)
    problems.push(`the crown is at ${top.toFixed(3)} m and not at ${body.height} m`);
  if (Math.abs(low) > 0.01 + 0.01 * rough)
    problems.push(`the lowest place is at ${low.toFixed(3)} m, not on the floor`);
  const names = new Set(Object.keys(body.joints));
  Object.entries(body.joints).forEach(([name, { parent }], i) => {
    if (parent !== undefined && !Object.keys(body.joints).slice(0, i).includes(parent))
      problems.push(`joint ${name}: its parent ${parent} must come first`);
  });
  for (const name of [
    ...body.idle.map((i) => i.joint),
    ...body.eyes.map((e) => e.joint),
    ...Object.keys(body.stance ?? {}),
  ])
    if (!names.has(name)) problems.push(`no joint is called ${name}`);
  if (names.size > 255) problems.push('more than 255 joints');
  if (body.views.length < 2 || body.views.length > 5) problems.push('two to five close looks, please');
  return { problems, layers, ms };
}
