import { existsSync, readdirSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { encyclopedia } from '~/engine/encyclopedia';
import { thumb } from './Thumb';

const folder = 'public/encyclopedia/index';
const wanted = encyclopedia.flatMap((entry) => thumb(entry) ?? []);

it('has a small picture for every page with a model', () => {
  expect(new Set(wanted).size).toBe(wanted.length);
  expect(wanted.filter((src) => !existsSync('public' + src))).toEqual([]);
});

it('keeps no picture of a page that is gone, and keeps them small', () => {
  const files = readdirSync(folder);
  expect(files.filter((file) => !wanted.includes(`/encyclopedia/index/${file}`))).toEqual([]);
  expect(files.filter((file) => statSync(`${folder}/${file}`).size > 16_000)).toEqual([]);
});
