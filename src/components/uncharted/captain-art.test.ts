import { expect, it } from 'vitest';
import { stations } from '~/lib/uncharted/stations';
import { DAY } from '~/lib/uncharted/types';
import { everyVisitor, visitsAt } from '~/lib/uncharted/visitors';
import { captainFace, captainPicture, captainPictures } from './captain-art';

const figure = (file: string) => file.replace(/^.*\/|-[abc](-small)?\.webp$/g, '');

it('gives every captain a painted face, and uses every face', () => {
  const all = everyVisitor();
  const used = new Set(all.flatMap((v) => [captainPicture(v), captainFace(v)]));
  expect([...used].sort()).toEqual([...captainPictures].sort());
  for (const v of all) expect(captainFace(v)).toBe(captainPicture(v).replace('.webp', '-small.webp'));
});

it('never seats the same figure twice in one Lounge', () => {
  for (const day of [0, 3, 11, 47, 130]) for (const s of stations) {
    const faces = visitsAt(s.key, day * DAY).map((v) => figure(captainPicture(v.visitor)));
    expect(new Set(faces).size, s.key + ' day ' + day).toBe(faces.length);
  }
});
