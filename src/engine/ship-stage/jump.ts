import { AdditiveBlending, Sprite, SpriteMaterial, type Texture } from 'three';

/** Seconds that a jump takes, and when in it the ship is there. */
const WHOLE = 1.25,
  THERE = 0.2;

/** She jumps in: a point of light, a flash, and the ship is there. */
export function jump(dot: Texture, color: number) {
  const flash = new Sprite(
    new SpriteMaterial({
      map: dot,
      color,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  let time = 0;
  return {
    flash,
    busy: () => time < WHOLE,
    /** How much of the light of her drives there is: 0 before she is here, then up to 1. */
    update(dt: number, still: boolean) {
      time = still ? WHOLE : time + dt;
      flash.visible = time < WHOLE;
      const swell = time < THERE ? (time / THERE) ** 2 : Math.exp(-(time - THERE) * 5.2);
      flash.scale.set(60 + 1500 * swell, 60 + (time < THERE ? 260 : 900) * swell, 1);
      flash.material.opacity = Math.min(1, 0.2 + swell);
      return still ? 1 : Math.min(1, Math.max(0, (time - THERE) * 1.6));
    },
    dispose: () => flash.material.dispose(),
  };
}
