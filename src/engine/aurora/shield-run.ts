import { resolveStrike, type Distribution, type Strike } from '../../lib/flight/aurora/grid';
import { ramp } from './sortie';

export const shieldDuration = 6;
export const defenseCameras = ['Hull', 'Impact', 'Approach'] as const;
export type DefenseCamera = (typeof defenseCameras)[number];
// The bearing is measured above the starboard waterline, in radians.
// Every impact has a fixed time in the replay, including intercepted ones.
type Approach = { time: number; x: number; bearing: number; counter?: 'pd' | 'ecm' };
export const approaches: Record<Strike, Approach[]> = {
  'Plasma hit': [{ time: 2.06, x: 64, bearing: 0.45 }],
  'Rail strike': [
    { time: 1.55, x: 19, bearing: 0.19 },
    { time: 2.29, x: 1, bearing: 0.32 },
  ],
  'Missile salvo': [
    { time: 1.29, x: -57, bearing: 0.51, counter: 'pd' },
    { time: 1.68, x: -91, bearing: 0.25, counter: 'ecm' },
    { time: 2.26, x: -86, bearing: 0.52 },
    { time: 2.73, x: -66, bearing: 0.22 },
    { time: 3.26, x: -101, bearing: 0.19 },
  ],
};
type RunOptions = { reduced?: boolean; review?: boolean; bypass?: boolean; camera?: DefenseCamera; weakened?: boolean };
export function shieldRun(before: Distribution, kind: Strike, options: RunOptions = {}) {
  const { reduced = false, review = false, bypass = false, camera = 'Hull', weakened = false } = options;
  const hit = resolveStrike(weakened ? { ...before, shield: Math.min(25, before.shield) } : before, kind, bypass);
  const tracks = approaches[kind];
  const active = tracks.filter(({ counter }) => !counter || !hit[counter]).length;
  let n = 0,
    remaining = hit.field,
    loss = 0;
  const { limit } = hit;
  const contacts = tracks.map((shot) => {
    const intercepted = shot.counter ? hit[shot.counter] : 0;
    // Spread integer damage over contacts without rounding away hit points.
    const share = (value: number) =>
      intercepted ? 0 : Math.floor((value * (n + 1)) / active) - Math.floor((value * n) / active);
    const absorbed = Math.min(remaining, share(limit));
    remaining -= absorbed;
    const beforeLoss = loss;
    loss += share(hit.energy - hit.pd - hit.ecm) - absorbed;
    const armor = Math.min(hit.armor, Math.ceil(loss * 0.5)) - Math.min(hit.armor, Math.ceil(beforeLoss * 0.5));
    if (!intercepted) n++;
    return { ...shot, intercepted, absorbed, armor };
  });
  const first = contacts.find((c) => !c.intercepted)!;
  return {
    before,
    kind,
    review,
    bypass,
    weakened,
    hit,
    contacts,
    camera,
    paused: reduced,
    time: reduced ? first.time + 0.21 : 0,
  };
}
export type ShieldRun = ReturnType<typeof shieldRun>;

export function shieldReadout(play: ShieldRun) {
  let field = play.hit.field,
    hull = play.before.rows.armor.health,
    stopped = 0,
    absorbed = 0,
    loss = 0;
  let stage = 'Inbound contact',
    collapse = 0;
  for (const shot of play.contacts) {
    const age = play.time - shot.time;
    if (age < 0) break;
    stopped += shot.intercepted;
    if (shot.intercepted) {
      stage = shot.counter === 'pd' ? 'Point defense intercept' : 'Guidance spoofed';
      continue;
    }
    const before = field;
    field -= shot.absorbed;
    absorbed += shot.absorbed;
    if (!shot.absorbed || age >= 0.13) {
      loss += shot.armor;
      hull -= shot.armor;
    }
    if (before > 0 && field <= 0) collapse = 1 - ramp(age, 0.06, 0.65);
    stage = before <= 0 ? 'Hull impact' : field <= 0 ? 'Field collapse' : 'Shield impact';
    if (age > 0.91) stage = field > 0 ? 'Field stabilizing' : 'Damage assessed';
  }
  return {
    field,
    loss,
    hull,
    stopped,
    absorbed,
    collapse,
    stage: play.time >= shieldDuration ? 'Review complete' : stage,
  };
}
