import { fileURLToPath } from 'node:url';
import { build, type Plugin, type Rolldown } from 'vite';
import { expect, it } from 'vitest';
import { findName, keptOut, leaveOut } from '../../../scripts/waiting-universes';
import { encyclopedia } from '../../engine/encyclopedia';

// A universe that waits for its author must not be in the scripts a visitor
// downloads. The build itself checks what it makes; these tests check the build.
const waiting = Object.keys(keptOut);
const source = fileURLToPath(new URL('../../', import.meta.url));
// The shared files that import something of The Black Ship, or lead to it.
const shared = ['engine/encyclopedia', 'engine/library-view', 'engine/fitting/bench-view', 'data/encyclopedia/outlines'];

/** Builds shared code as `vite build` does, and keeps the files in memory. */
async function made(plugins: Plugin[], input = shared.map((file) => source + file + '.ts')) {
  const made = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    resolve: { alias: { '~': source.slice(0, -1) } },
    plugins,
    build: {
      write: false,
      target: 'esnext',
      // Nothing imports these files here, so without this they would come out empty.
      rolldownOptions: { input, external: /^three/, preserveEntrySignatures: 'strict' },
    },
  });
  return (made as Rolldown.RolldownOutput).output;
}
const hold = (id: string, files: Awaited<ReturnType<typeof made>>) =>
  files.flatMap((file) => findName(id, file.fileName, file.type === 'chunk' ? file.code : String(file.source)) ?? []);

it('knows every page of a waiting universe by its names, and no other page', () => {
  for (const id of waiting) {
    const { names } = keptOut[id];
    // A page of a shared part has links to every ship that carries it, hers too.
    const said = encyclopedia.map((entry) => ({ ...entry, links: [] }));
    const ids = (list: typeof said) => list.map((entry) => entry.id);
    const own = said.filter((entry) => entry.universe === id);
    expect(ids(own), id).not.toEqual([]);
    expect(ids(said.filter((entry) => names.test(JSON.stringify(entry))))).toEqual(ids(own));
  }
});

it('leaves a waiting universe out of a build, and puts it back when it may be shown', async () => {
  const [without, whole] = await Promise.all([made([leaveOut(waiting)]), made([leaveOut([])])]);
  for (const id of waiting) {
    expect(hold(id, without)).toEqual([]);
    expect(hold(id, whole).length, id).toBeGreaterThan(0);
  }
  // What the other universes say is all still there.
  const text = (files: typeof whole) => files.map((file) => (file.type === 'chunk' ? file.code : '')).join('');
  const [less, all] = [text(without), text(whole)];
  const others = encyclopedia.filter((entry) => !waiting.includes(entry.universe) && all.includes(entry.name));
  expect(others.length).toBeGreaterThan(100);
  expect(others.filter((entry) => !less.includes(entry.name)).map((entry) => entry.id)).toEqual([]);
});

it('stops a build that has the text in a shared file, or in the name of one', async () => {
  const leak = (path: string, code: string): Plugin => ({
    name: 'leak',
    resolveId: (id) => (id === path ? '\0' + path : undefined),
    load: (id) => (id === '\0' + path ? code : undefined),
  });
  const text = leak('virtual:shared', 'export const text = "The Noir Navio strikes once out of the dark.";');
  await expect(made([leaveOut(waiting), text], ['virtual:shared'])).rejects.toThrow(/would send.*[\s\S]*Noir Navio/);
  await expect(made([leaveOut([]), text], ['virtual:shared'])).resolves.toHaveLength(1);

  const picture: Plugin = {
    name: 'picture',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'pictures/tbs-beak.webp', source: new Uint8Array(4) });
    },
  };
  const plain = leak('virtual:plain', 'export const text = "Nothing to see.";');
  await expect(made([leaveOut(waiting), plain, picture], ['virtual:plain'])).rejects.toThrow('tbs-beak.webp');
});

it('looks at the path inside the project, not at the folder the project is in', () => {
  const { configResolved, resolveId } = leaveOut(['black-ship']) as unknown as {
    configResolved(config: { root: string; publicDir: string }): void;
    resolveId(source: string): string | undefined;
  };
  configResolved({ root: '/work/starhood.black-ship-hulls', publicDir: '' });
  expect(resolveId('/work/starhood.black-ship-hulls/src/App.tsx')).toBeUndefined();
  expect(resolveId('/work/starhood.black-ship-hulls/src/engine/black-ship/hulls')).toBe(keptOut['black-ship'].standIn);
  expect(resolveId('./black-ship-fleet')).toBe(keptOut['black-ship'].standIn);
});

it('asks for names before it lets a new universe wait', () => {
  expect(() => leaveOut(['a-new-one'])).toThrow('a-new-one');
});
