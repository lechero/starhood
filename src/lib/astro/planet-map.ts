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
