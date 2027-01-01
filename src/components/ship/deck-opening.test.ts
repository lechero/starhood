import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// `s()` is the last snapshot the deck published, and there is none until the
// first publish(). Reading it while the flight opens throws and takes the page
// down with it, on whichever deck gets that far: /vessel did, and the others
// did not. What the opening needs to know, it asks the session.
it('opens the flight without reading a snapshot that is not there yet', () => {
  const deck = readFileSync(join(__dirname, 'ShipDeck.tsx'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const from = deck.indexOf('session = store.open(', deck.indexOf('  onSettled(() => {'));
  const opening = deck.slice(from, deck.indexOf('\n    publish();', from));
  expect(opening).toMatch(/^session = store\.open\([\s\S]*setFlights\(securedFlights\)/);
  // The deck's own dockAt and inYard read it too. The session's are its own.
  expect(opening).not.toMatch(/(?<![.\w])(s|snapshot|inYard|dockAt)\(/);
});
