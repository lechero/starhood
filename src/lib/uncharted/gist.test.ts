import { expect, it } from 'vitest';
import { gist } from './gist';

it('keeps a short word whole, and cuts a long one where its first thought ends', () => {
  const short = 'Two jobs for the Moon are waiting on Highport’s board, Captain.';
  expect(gist(short)).toEqual({ gist: short, rest: '' });
  expect(gist(short + ' We have room for both. I checked twice.')).toEqual({ gist: short, rest: 'We have room for both. I checked twice.' });
});
it('takes the next sentence too where the first says nothing by itself', () => {
  expect(gist('Here we are, Captain: Phobos Yard. I’ve checked the manifest, and nothing fell off. Let’s collect our 2,385 cr.'))
    .toEqual({ gist: 'Here we are, Captain: Phobos Yard. I’ve checked the manifest, and nothing fell off.', rest: 'Let’s collect our 2,385 cr.' });
});
it('does not stop at a point inside a figure, and leaves one long sentence as it is', () => {
  const one = 'The trip to Phobos Yard takes 5.8 t at 1.5 G and we carry 0.9 t, so we had better look for a pump before anything else';
  expect(gist(one)).toEqual({ gist: one, rest: '' });
});
