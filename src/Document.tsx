import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';
import letters from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';

// The document shell (the index.html replacement), picked up by the
// src/Document.* convention. It renders the full <html> and ships no client JS.
export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#030b18" />
        <meta
          name="description"
          content="Captain a freighter in Void Mogul. Trade cargo, plot orbits and stake a claim in the asteroid belt. Play Uncharted in your browser."
        />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {/* With the styles, so that the first words are not drawn twice. */}
        <link rel="preload" as="font" type="font/woff2" crossorigin="anonymous" href={letters} />
        <title>Void Mogul</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
