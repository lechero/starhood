// How the helm says a distance, a time and a world, on the chart and on its card.

export function helmDistance(km: number) {
  const size = Math.abs(km);
  if (size >= 1e7) return (km / 1e6).toFixed(0) + ' M km';
  if (size >= 1e6) return (km / 1e6).toFixed(2) + ' M km';
  if (size >= 100) return Math.round(km).toLocaleString('en-US') + ' km';
  return km.toFixed(1) + ' km';
}

export function helmTime(seconds: number) {
  const s = Math.max(0, seconds);
  if (s < 90) return Math.round(s) + ' s';
  if (s < 5400) return Math.round(s / 60) + ' min';
  if (s < 2 * 86400) return (s / 3600).toFixed(1) + ' h';
  return (s / 86400).toFixed(1) + ' d';
}

/** A world as it is spoken of: the Sun and the Moon take their article. */
export const spoken = (name: string) => (name === 'Sun' || name === 'Moon' ? 'the ' + name : name);
