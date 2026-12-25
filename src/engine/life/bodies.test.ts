import { readFileSync } from 'node:fs';
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { standing } from '../../components/encyclopedia/pictures';
import { species } from '../../data/new-species/species';
import { linear } from './bake';
import { bodies, isSculpted, type BodyId } from './bodies';
import { check } from './check';

const ids = Object.keys(bodies) as BodyId[];
const pageOf = (id: BodyId) => species.find((s) => 'tns-' + s.id === id)!;
/** The size of a webp with a transparent ground, from its first bytes. */
const sizeOf = (file: Buffer) => [1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)];

it('reads a paint as three.js does', () => {
  for (const hex of [0x000000, 0x0a0b0c, 0x4d2028, 0xc9973f, 0xffffff])
    linear(hex).forEach((v, i) => expect(v).toBeCloseTo(new Color(hex).toArray()[i], 6));
});

describe('the sculpted peoples', () => {
  it('has one for every people of The New Species', () => {
    expect(species.filter((s) => !isSculpted('tns-' + s.id)).map((s) => s.name)).toEqual([]);
    expect(ids.filter((id) => !pageOf(id))).toEqual([]);
  });
  // Coarse, because the whole net takes seconds. `scripts/people-check.ts` makes that one.
  it.each(ids)('%s holds together and is as tall as its page says', async (id) => {
    const body = await bodies[id]();
    expect(check(body, pageOf(id).height?.metres, 2.5).problems).toEqual([]);
  });
  it.each(ids)('%s has a picture as tall as the body', async (id) => {
    const body = await bodies[id](),
      picture = standing('species/' + id)!;
    expect(sizeOf(readFileSync('public' + picture.src))).toEqual(
      [picture.wide * 200, picture.high * 200].map(Math.round),
    );
    expect(Math.abs(picture.high - body.height)).toBeLessThan(0.05);
  });
  it('says on the page that a body nobody described is ours, and gives it no height', () => {
    for (const { id, name, height, sections } of species) {
      if (height) continue;
      expect(sections[0].text.join(' '), name).toContain(`does not describe the ${name}`);
      expect(sections[0].text.join(' '), name).toContain('is ours');
      expect(isSculpted('tns-' + id)).toBe(true);
    }
  });
});
