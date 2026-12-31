// Run with node --import tsx scripts/uncharted-phone-pictures.ts
// Writes the small copies of pictures that a phone needs in the first minute, beside the ones they are made from:
//   people/<id>-card.webp     the officers on the first page of the story
//   speakers/<id>-small.webp  who leans out of a pod, in the pose of the door, and pods/<name>-small.webp, the pod itself
// Each has the pixels of a phone with a sharp screen (three to a CSS pixel), and no more.
import { readdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { officers } from '../src/lib/uncharted/crew';

const root = 'public/uncharted/';
const jobs: [from: string, to: string, height: number][] = officers.map(({ id }) => [
  'people/' + id,
  'people/' + id + '-card',
  500,
]);
for (const [folder, height] of [
  ['speakers', 400],
  ['pods', 300],
] as const)
  for (const file of readdirSync(root + folder).filter((name) => !/-(small|toast)\.webp$/.test(name))) {
    const name = folder + '/' + file.replace('.webp', '');
    jobs.push([name, name + '-small', height]);
  }

const kB = (name: string) => Math.round(statSync(root + name + '.webp').size / 1024);
for (const [from, to, height] of jobs) {
  await sharp(root + from + '.webp')
    .resize({ height })
    .webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toFile(root + to + '.webp');
  console.log(to.padEnd(36), kB(from), 'kB →', kB(to), 'kB');
}
