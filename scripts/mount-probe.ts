// Run with node --import tsx scripts/mount-probe.ts <hull ...> [sizes ...].
// Looks for places on a hull where a turret could stand: a level patch as wide
// as its base ring, with a clear sweep round it. Prints the best few above,
// below and on the port side, in hull units, for the lists of mounts in
// src/engine/fitting/fleet-frames.ts and src/lib/fitting/class-frames.ts.
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { bodyOf } from '../src/engine/fitting/bodies';
import { ringRadius } from '../src/engine/fitting/shapes';
import { sizes, type Size } from '../src/lib/fitting/hardpoints';

const args = process.argv.slice(2);
const wanted = args.filter((a): a is Size => (sizes as readonly string[]).includes(a));
for (const hull of args.filter((a) => !wanted.includes(a as Size))) {
  const body = bodyOf(hull);
  if (!body) throw new Error(`No hull called ${hull}`);
  const { mesh, metres } = body;
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  console.log(
    `${hull}: ${metres} m, y ${min.y.toFixed(0)} to ${max.y.toFixed(0)}, z ${min.z.toFixed(0)} to ${max.z.toFixed(0)}`,
  );
  const target = new Mesh(mesh, new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  const cast = (from: Vector3, way: Vector3, far = 800) => {
    ray.set(from, way);
    ray.far = far;
    return ray.intersectObject(target)[0];
  };
  for (const size of wanted.length ? wanted : (['S', 'M'] as Size[])) {
    const radius = Math.max(1.2, (ringRadius[size] * 1.15 * 400) / metres);
    // A barrel reaches about four times the radius of its ring.
    const sweep = radius * 4;
    for (const [side, up] of [
      ['above', new Vector3(0, 0, 1)],
      ['below', new Vector3(0, 0, -1)],
      ['port', new Vector3(0, 1, 0)],
    ] as const) {
      const across = side === 'port' ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0);
      const [low, high] = side === 'port' ? [min.z, max.z] : [0, max.y];
      const found: { score: number; at: number[]; clear: number }[] = [];
      for (let x = 170; x >= -170; x -= 10)
        for (let c = low; c <= high; c += Math.max(3, (high - low) / 24)) {
          const origin = new Vector3(x, 0, 0).addScaledVector(across, c).addScaledVector(up, 300);
          const down = up.clone().negate();
          const hit = cast(origin, down);
          if (!hit) continue;
          const level = 300 - hit.distance;
          let flat = 0;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const rim = origin.clone().addScaledVector(across, radius * Math.sin(a));
            rim.x += radius * Math.cos(a);
            const at = cast(rim, down);
            flat = Math.max(flat, at ? Math.abs(300 - at.distance - level) : 99);
          }
          if (flat > radius * 0.25) continue;
          const eye = new Vector3(x, 0, 0).addScaledVector(across, c).addScaledVector(up, level + radius * 0.55);
          let clear = 0;
          for (let i = 0; i < 24; i++) {
            const a = (i * Math.PI) / 12;
            const way = new Vector3(Math.cos(a), 0, 0).addScaledVector(across, Math.sin(a));
            if (!cast(eye, way, sweep)) clear++;
          }
          if (clear < 14) continue;
          const at = new Vector3(x, 0, 0).addScaledVector(across, c).addScaledVector(up, level);
          found.push({ score: clear / 24 - flat / radius, at: at.toArray(), clear });
        }
      // Spread the answers along the hull.
      const kept: typeof found = [];
      for (const place of found.sort((a, b) => b.score - a.score))
        if (kept.length < 6 && kept.every((k) => Math.hypot(k.at[0] - place.at[0], k.at[1] - place.at[1]) > 45))
          kept.push(place);
      const show = kept.map(
        (k) => `[${k.at.map((v) => Math.round(v * 10) / 10).join(', ')}] ${Math.round((k.clear / 24) * 100)}%`,
      );
      console.log(`  ${size} ${side}: ${show.join('  ') || 'nothing level and clear'}`);
    }
  }
}
