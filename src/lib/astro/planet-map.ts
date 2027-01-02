// Equirectangular albedo and cloud decks. See docs/planet-atlas.md for
// source maps, the relief convention and illustrative surface treatments.
const atlas = new Set([
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'sun',
  'ceres',
  'vesta',
  'pallas',
  'psyche',
]);
export function planetMap(id: string, overview = false) {
  if (id === 'earth') return '/bluemarble-2048.webp';
  if (id === 'moon') return overview ? '/moon-overview.webp' : '/moon-lroc.webp';
  return atlas.has(id) ? '/worlds/' + id + (overview ? '-small' : '') + '.webp' : undefined;
}

// Drawn, not measured: the worlds beyond the belt that a ship can call at, and
// the moon that hangs over Pluto. scripts/far-world-maps.ts draws them, and only
// the game that flies there shows them.
const drawn = new Set(['callisto', 'titan', 'titania', 'triton', 'pluto', 'charon']);
/** A map for a globe to wear: the measured one, or else the drawn one. */
export const globeMap = (id: string, overview = false) =>
  planetMap(id, overview) ?? (drawn.has(id) ? '/worlds/' + id + (overview ? '-small' : '') + '.webp' : undefined);
