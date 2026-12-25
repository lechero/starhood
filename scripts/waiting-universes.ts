import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

// A universe that waits for its author is hidden on every page. That is not
// enough: a visitor can still read the scripts the site sends. So a production
// build leaves the universe out, and then searches its own output for it.
// docs/ENCYCLOPEDIA.md, "A universe can wait", tells how to use this.

type Kept = {
  /** What shared code gets instead: the same names, with nothing in them. */
  standIn: string;
  /** Names that only this universe has. Every page of it must hold at least
   * one, and nothing that any other universe says may. */
  names: RegExp;
};
export const keptOut: Record<string, Kept> = {
  'black-ship': {
    standIn: fileURLToPath(new URL('../src/lib/encyclopedia/stand-in.ts', import.meta.url)),
    names:
      /black[ -]ship|\btbs-|tbsu|Noir Navio|Ekhidna|Wyatt|Princess Clara|Astorian|House Astor|Drazzan|Ykanti|Cayston|Draymor|wood[ -]shaft|compost|\bhawk[ -]pod|missile-hawk|mine-tactical/i,
  },
};

const isText = /\.(js|mjs|css|html|json|svg|txt|xml|map|webmanifest|csv|md)$/;
const everyFile = (folder: string): string[] =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile())
        .map((file) => join(file.parentPath, file.name))
    : [];

/** The first name of a universe in a file, with the words around it. */
export function findName(id: string, file: string, text = ''): string | undefined {
  const { names } = keptOut[id];
  if (names.test(file)) return `${file}: the name of the file`;
  const at = text.search(names);
  if (at >= 0) return `${file}: …${text.slice(Math.max(0, at - 60), at + 60).replace(/\s+/g, ' ')}…`;
}

/**
 * Leaves the universes with these ids out of a build. Every import with the id
 * in its path gets the stand-in, so the real file is never read. The build
 * fails when one of their names is in the output all the same. It searches what
 * a visitor can download: the client, its workers and the public folder. The
 * server's own code is not searched, because it keeps our comments.
 *
 * The development server and the tests do not use it: `apply` is `build`.
 */
export function leaveOut(ids: readonly string[]): Plugin {
  for (const id of ids)
    if (!keptOut[id]) throw new Error(`"${id}" waits for its author, so scripts/waiting-universes.ts needs a row for it.`);
  let root = '',
    publicDir = '';
  return {
    name: 'leave-out-waiting-universes',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      ({ root, publicDir } = config);
    },
    resolveId(source) {
      // The folder of the whole project may have such a name too.
      const path = source.replace(root, '');
      const id = ids.find((each) => path.includes(each));
      return id && keptOut[id].standIn;
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        if (this.environment.config.consumer !== 'client') return;
        const found = ids.flatMap((id) => [
          ...Object.values(bundle).map((file) => {
            if (file.type === 'chunk') return findName(id, file.fileName, file.code);
            const { source } = file;
            const text = typeof source === 'string' ? source : Buffer.from(source).toString();
            return findName(id, file.fileName, isText.test(file.fileName) ? text : '');
          }),
          ...everyFile(publicDir).map((path) =>
            findName(id, path.slice(publicDir.length + 1), isText.test(path) ? readFileSync(path, 'utf8') : ''),
          ),
        ]);
        const leaks = found.filter((leak) => leak !== undefined);
        if (leaks.length)
          this.error(
            [
              `This build would send a universe that waits for its author (${ids.join(', ')}).`,
              ...leaks.slice(0, 20).map((leak) => '  ' + leak),
              ...(leaks.length > 20 ? [`  and ${leaks.length - 20} more files`] : []),
              'Move that text to a file with the universe in its path. docs/ENCYCLOPEDIA.md, "A universe can wait", tells how.',
            ].join('\n'),
          );
      },
    },
  };
}
