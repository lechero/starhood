import { lanes, roundState } from './ordnance-flight';

export const weapons = ['Railguns', 'Defense', 'Torpedoes', 'Missiles', 'Plasma', 'Flak'] as const;
export type Weapon = (typeof weapons)[number];
export const drillDuration = 6;
export const patterns = ['Ripple', 'Salvo'] as const;
export type Pattern = (typeof patterns)[number];
export type Exercise = { weapon: Weapon; pattern: Pattern; time: number; paused: boolean; camera: WeaponCamera };
export const exerciseTitle: Record<Weapon, string> = {
  Railguns: 'Quad railguns',
  Defense: 'Mini railguns',
  Torpedoes: 'Torpedo tubes',
  Missiles: 'Quad missile launcher',
  Plasma: 'Bow plasma cannons',
  Flak: 'Railgun canisters',
};
const previewTime: Partial<Record<Weapon, number>> = { Railguns: 0.83, Plasma: 0.8, Flak: 1.04 };
export function training(weapon: Weapon, reduced: boolean): Exercise {
  return {
    weapon,
    pattern: 'Ripple',
    time: reduced ? (previewTime[weapon] ?? 1.55) : 0,
    paused: reduced,
    camera: 'Track',
  };
}
export function drillStage({ weapon, time, pattern }: Exercise) {
  if (time >= drillDuration) return 'Drill complete';
  if (weapon === 'Flak') return time < 0.7 ? 'Setting burst range' : time > 5.32 ? 'Safing mounts' : 'Fragment screen';
  if (weapon === 'Railguns' || weapon === 'Defense') {
    if (time < 0.4) return 'Tracking';
    if (time > 5.33) return 'Safing mounts';
    return pattern === 'Salvo' ? 'Synchronized salvo' : weapon === 'Defense' ? 'Point defense sweep' : 'Ripple fire';
  }
  if (weapon === 'Plasma') {
    if (time < plasmaStart(0, pattern)) return 'Charging collars';
    if (time > 5.45) return 'Venting heat';
    return pattern === 'Salvo' ? 'Plasma salvo' : 'Alternating pulses';
  }
  const age = time - launchAt(0, weapon === 'Missiles', pattern);
  if (age < 0) return weapon === 'Missiles' ? 'Opening cells' : 'Tubes armed';
  return 'Lead · ' + roundState(lanes[weapon][0], age).phase;
}

export const weaponCameras = ['Track', 'Range', 'Wide'] as const;
export type WeaponCamera = (typeof weaponCameras)[number];
export const rail = { period: 1.58, travel: 0.49, spacing: 0.125, reach: 112, count: 3 };
export const flak = { split: 0.27, travel: 0.54, reach: 54, fan: 34 };
export const mini = { period: 0.62, travel: 0.26, reach: 64, count: 8 };
export const railStart = (i: number, p: Pattern) => 0.44 + (p === 'Salvo' ? 0 : (i % 2) * 0.34);
export const barrelDelay = (i: number, p: Pattern) => (p === 'Salvo' ? 0 : i * rail.spacing);
export const miniStart = (i: number, p: Pattern) => 0.4 + (p === 'Salvo' ? 0 : (i % 8) * 0.063);
export const plasma = { period: 1.74, travel: 0.74, reach: 138, count: 3 };
export const plasmaStart = (i: number, p: Pattern) => 0.72 + (p === 'Salvo' ? 0 : i * 0.44);
export const launchAt = (index: number, vertical: boolean, p: Pattern = 'Ripple') =>
  0.44 + (p === 'Salvo' ? 0 : vertical ? index * 0.45 : (index % 3) * 0.65);

// The final barrel of each quad burst breaks one target. A launch or
// point-defense shot has one target of its own. Replay is a pure seek.
export function drillReport(play: Exercise, docked: boolean) {
  let fired = 0,
    hits = 0,
    total = 0;
  const { time, weapon, pattern } = play;
  const count = (start: number, travel: number, shots = 1) => {
    total++;
    for (let i = 0; i < shots; i++) if (time >= start + barrelDelay(i, pattern)) fired++;
    if (time >= start + travel + barrelDelay(shots - 1, pattern)) hits++;
  };
  if (weapon === 'Railguns' || weapon === 'Defense') {
    const quad = weapon === 'Railguns';
    const profile = quad ? rail : mini;
    const start = quad ? railStart : miniStart;
    const banks = (quad ? 2 : 8) * (docked ? 1 : 2);
    for (let i = 0; i < banks; i++)
      for (let j = 0; j < profile.count; j++)
        count(start(i, pattern) + j * profile.period, profile.travel, quad ? 4 : 1);
  } else if (weapon === 'Flak') {
    for (let i = 0; i < (docked ? 2 : 4); i++)
      for (let j = 0; j < rail.count; j++)
        for (let k = 0; k < 4; k++)
          count(railStart(i, pattern) + j * rail.period + barrelDelay(k, pattern), flak.travel);
  } else if (weapon === 'Plasma') {
    for (let i = 0; i < (docked ? 1 : 2); i++)
      for (let j = 0; j < plasma.count; j++) count(plasmaStart(i, pattern) + j * plasma.period, plasma.travel);
  } else {
    const vertical = weapon === 'Missiles';
    const shots = lanes[weapon];
    for (const [i, shot] of shots.entries()) {
      if (!docked || shot.allowedAtBerth) count(launchAt(i, vertical, pattern), shot.impact);
    }
  }
  return { fired, hits, total };
}
