export const weapons = ['Railguns', 'Defense', 'Torpedoes', 'Missiles'] as const;
export type Weapon = (typeof weapons)[number];
export const drillDuration = 6;
export type Exercise = { weapon: Weapon; time: number; paused: boolean; wide: boolean };
export const exerciseTitle: Record<Weapon, string> = {
  Railguns: 'Quad railguns',
  Defense: 'Mini railguns',
  Torpedoes: 'Torpedo tubes',
  Missiles: 'Quad missile launcher',
};
export function training(weapon: Weapon, reduced: boolean): Exercise {
  return { weapon, time: reduced ? (weapon === 'Railguns' ? 0.83 : 1.55) : 0, paused: reduced, wide: false };
}
export function drillStage({ weapon, time }: Exercise) {
  if (time >= drillDuration) return 'Drill complete';
  if (weapon === 'Railguns' || weapon === 'Defense') {
    if (time < 0.4) return 'Tracking';
    if (time > 5.33) return 'Safing mounts';
    return weapon === 'Defense' ? 'Point defense sweep' : 'Ripple fire';
  }
  if (time < 0.44) return weapon === 'Missiles' ? 'Opening cells' : 'Tubes armed';
  if (time < 1.1) return 'Cold launch';
  if (time < 3.65) return 'Boost and turn';
  return 'Simulated intercept';
}
