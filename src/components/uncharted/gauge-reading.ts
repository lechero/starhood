/** Compact dial notation. Keep the actual percentage on the gauge and in its title. */
export function gaugeReading(percent: number) {
  const whole = Math.max(0, Math.min(100, Math.round(percent)));
  return (whole / 100).toFixed(whole % 10 === 0 ? 1 : 2);
}
