import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// The server that the Solid plugin writes sends every public file in full, also
// to somebody who has it: 1.4 MB of pictures each time a captain came back. It
// has no setting for that, so the build changes those two lines of it.

const everyTime = `		res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
		res.setHeader("Last-Modified", stats.mtime.toUTCString());
`;

/** The server file with the visitor asked what they have. */
export function askFirst(server: string): string | undefined {
  if (server.split(everyTime).length !== 2) return;
  return (
    'import { unchanged } from "./keep-pictures.js";\n' +
    server.replace(everyTime, '\t\tif (await unchanged(req, res, file, stats)) return true;\n')
  );
}

export function keepPictures(): Plugin {
  return {
    name: 'keep-pictures',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const servers = ['node.js', 'node-runtime.js'].flatMap((name) => bundle[name] ?? []);
        if (!servers.length) return;
        for (const file of servers) {
          const changed = file.type === 'asset' && askFirst(String(file.source));
          if (!changed) continue;
          file.source = changed;
          this.emitFile({
            type: 'asset',
            fileName: 'keep-pictures.js',
            source: readFileSync(new URL('./keep-pictures-server.js', import.meta.url), 'utf8'),
          });
          return;
        }
        this.error(
          'scripts/keep-pictures.ts does not know the server file any more: compare it with dist/server/node.js.',
        );
      },
    },
  };
}
