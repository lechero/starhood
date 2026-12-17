import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

// The document shell (the index.html replacement), picked up by the
// src/Document.* convention. It renders the full <html> and ships no client JS.
export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#000000" />
        <meta
          name="description"
          content="A 3D map of the known universe, starting from our own solar system."
        />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <title>Starhood</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
