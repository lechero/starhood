import { Raycaster, Vector3, type BufferGeometry, type Mesh } from 'three';
import { maxWounds } from '../aurora/mesh';
import type { Wound } from '../black-ship/wounds';
import type { Skin } from '../finish/finish';

// What a battle leaves of a ship: burned plating, and no light in any window.

/** Puts out every light a hull has in her own shape, and on again. Dark glass stays where they were. */
export function lightsOf(geometry: BufferGeometry) {
  const { glow, color } = geometry.attributes,
    [lit, paint] = [glow.array.slice(), color.array.slice()];
  return (on: boolean) => {
    glow.array.set(lit);
    color.array.set(paint);
    for (let i = 0; !on && i < glow.count; i++)
      if (glow.getX(i) > 0.02) {
        glow.setX(i, 0);
        color.setXYZ(i, 0.012, 0.016, 0.022);
      }
    glow.needsUpdate = color.needsUpdate = true;
  };
}

/** The plating at a wound, seen from outside her. */
export function plating(mesh: Mesh, [along, angle]: Wound) {
  const turn = (angle * Math.PI) / 180,
    out = new Vector3(0, Math.sin(turn), Math.cos(turn));
  const from = new Vector3(200 - 0.4 * along, 0, 0).addScaledVector(out, 500);
  return new Raycaster(from, out.negate()).intersectObject(mesh, false)[0]?.point;
}

/** Tells the paint where she burned. `mesh` is her own shape, before anything bent it. */
export function scar(mesh: Mesh, { uniforms }: Pick<Skin, 'uniforms'>, wounds: readonly Wound[], heat = 0) {
  mesh.updateMatrixWorld();
  wounds.slice(0, maxWounds).forEach((wound, i) => {
    const hit = plating(mesh, wound);
    if (hit) uniforms.wounds.value[i].set(...hit.toArray(), wound[2]);
    uniforms.woundHeat.value[i] = heat;
  });
}
