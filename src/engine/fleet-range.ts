import { Group, type Material, type Texture } from 'three';
import { rangeEffects } from './aurora/range-effects';
import { arsenal, portTiming, portsFor, salvoDuration, type ArmedHull, type Profile } from './fleet-arsenal';

// Instantiate only when the inspector enters the range. A frigate, a
// fighter and a platform arm all use +X forward in their own frame.
export const fleetRange = (hull: ArmedHull, scale: number, dot: Texture, material: Material) =>
  firingRange(arsenal[hull], portsFor(hull), scale, dot, material, hull === 'ton-emora' ? 17 : undefined);

// The same range for any guns: a profile, and the ports that fire in order.
export function firingRange(
  profile: Profile,
  ports: ReturnType<typeof portsFor>,
  scale: number,
  dot: Texture,
  material: Material,
  drone?: number,
) {
  const kit = rangeEffects(dot, material);
  const root = new Group();
  root.name = 'Weapons range';
  const { range, size, bolt, color } = profile;
  const tracks: { angle: number; x: number; y: number; z: number; order: number }[] = [];
  const guns = ports.map(({ muzzle, angle, order }, index) => {
    const [x, y, z] = muzzle.map((v) => v * scale);
    const arm = new Group(),
      gun = new Group();
    arm.rotation.z = angle;
    root.add(arm);
    arm.add(gun);
    gun.position.set(x, y, z);
    gun.rotation.z = -Math.PI / 2;
    gun.name = 'Firing port ' + (index + 1);
    // Adjacent barrels on one mount share a target. The last impact
    // breaks its shield. Separate pods get independent target lanes.
    const prior = tracks.at(-1);
    if (prior && prior.angle === angle && Math.hypot(prior.y - y, prior.z - z) < 24) {
      prior.y = (y + prior.y) * 0.5;
      prior.order = order;
    } else tracks.push({ x, y, z, angle, order });
    return { fire: kit.shot(gun, color, bolt), order };
  });
  const drones = tracks.map(({ x, y, z, angle, order }) => {
    const arm = new Group();
    arm.rotation.z = angle;
    root.add(arm);
    const target = kit.target(arm, drone ?? 13.6 * size);
    target.root.rotation.z = -Math.PI / 2;
    return (time: number) => {
      const { travel, age, fired, count } = portTiming(profile, order, time);
      const sinceHit = age - travel;
      // The next target enters the lane after the last impact has faded.
      const decay = Math.min(0.46, profile.cycle - travel);
      const next = sinceHit > decay && fired < count;
      const t = next ? sinceHit - profile.cycle : sinceHit;
      const drift = Math.max(0, -t);
      target.root.position.set(x + range + drift * 44, y, z + drift * 33);
      target.update(t, Math.min(profile.cycle - decay, 0.9), decay);
    };
  });
  return {
    root,
    update(time: number) {
      root.visible = time >= 0 && time < salvoDuration;
      if (!root.visible) return;
      for (const { fire, order } of guns) {
        const { age, travel } = portTiming(profile, order, time);
        fire(age, travel, range, size);
      }
      for (const move of drones) move(time);
    },
  };
}
