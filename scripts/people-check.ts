// Run with node --import tsx scripts/people-check.ts [people ...].
// Sculpts the peoples in src/engine/life/bodies.ts and says what each one
// costs and what is wrong with it. Without a name it takes them all. A name is
// the end of its id, such as urakari.
import { species } from '../src/data/new-species/species';
import { bodies, type BodyId } from '../src/engine/life/bodies';
import { check } from '../src/engine/life/check';
import { live } from '../src/engine/life/bake.worker';

const asked = process.argv.slice(2);
for (const id of Object.keys(bodies) as BodyId[]) {
  if (asked.length && !asked.some((a) => id.endsWith('-' + a))) continue;
  const body = await bodies[id](),
    page = species.find((s) => 'tns-' + s.id === id);
  const { problems, layers, ms } = check(body, page?.height?.metres);
  const loose = live(
    body,
    body.layers.filter((l) => l.surface === 'fur' || l.surface === 'feathers').map((l) => l.name),
  ).coats.reduce((sum, c) => sum + c.index.length / 3, 0);
  const total = layers.reduce((sum, l) => sum + l.triangles, 0);
  console.log(`${id}: ${ms} ms, ${total} triangles and ${loose} in loose hair or feathers`);
  console.log('  ' + layers.map((l) => `${l.name} ${l.triangles}`).join(', '));
  console.log(problems.length ? problems.map((p) => '  PROBLEM ' + p).join('\n') : '  No problems.');
}
