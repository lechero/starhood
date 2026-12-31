// Run with node --import tsx scripts/homepage-phone-pictures.ts
// An upright phone shows less than half of the Highport painting. This cuts out what it can show, so
// that the first picture of the site is half as large to fetch. Run it again when the painting changes:
//   highport-phone.webp        the still that stands before the scene does
//   highport-plate-phone.webp  the painting without its cranes, which the scene moves over
//   highport-sky-phone.webp    the sky above them, behind the title
import { statSync } from 'node:fs';
import sharp from 'sharp';
import { PHONE, PHONE_SKY } from '../src/components/home/highport/plate';

const cuts = [
  ['highport', 'highport-phone', PHONE],
  ['highport-plate', 'highport-plate-phone', PHONE],
  ['highport-plate', 'highport-sky-phone', PHONE_SKY],
] as const;
const kB = (name: string) => Math.round(statSync('public/' + name + '.webp').size / 1024);
for (const [from, to, { x, y, width, height }] of cuts) {
  await sharp('public/' + from + '.webp')
    .extract({ left: x, top: y, width, height })
    .webp({ quality: 82, effort: 6, smartSubsample: true })
    .toFile('public/' + to + '.webp');
  console.log(to.padEnd(24), kB(from), 'kB →', kB(to), 'kB');
}
