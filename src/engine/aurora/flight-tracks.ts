import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three';
import type { Wing } from '../../lib/flight/aurora/grid';
import { eaglePose, localTime, petrelPose, ramp, type Craft, type Flights } from './sortie';

type View = Craft | 'formation';

// A short history in the carrier frame for Deck and Wide. Rebuild from
// flight time, so seeking has no stale samples or frame-rate dependence.
export function flightTracks(dot: Texture) {
  const root = new Group();
  const count = 36;
  const colors = new Float32BufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) {
    const fade = (1 - i / count) ** 2;
    colors.setXYZ(i, fade, fade, fade);
  }

  function track(craft: Craft, side: number, second: boolean) {
    const fighter = craft === 'eagles';
    const color = fighter ? 0x52deff : 0xffae51;
    const points = new Float32BufferAttribute(new Float32Array(count * 3), 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', points);
    geometry.setAttribute('color', colors);
    const line = new Line(
      geometry,
      new LineBasicMaterial({
        color,
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    line.frustumCulled = false;
    const light = new Sprite(
      new SpriteMaterial({
        map: dot,
        color,
        sizeAttenuation: false,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    root.add(line, light);
    return {
      update(flights: Flights, wing: Wing, selected: View) {
        const flight = flights[craft];
        const away = !fighter && (second ? flights.secondAway : flights.petrelAway);
        const t = localTime(flight, craft, second);
        const air = flight.outbound ? ramp(t, fighter ? 0.354 : 0.1, 0.44) : 1 - ramp(t, 0.61, fighter ? 0.86 : 0.82);
        light.visible = !away && air > 0;
        line.visible = selected !== 'formation' && light.visible && t > 0 && t < 1;
        if (!light.visible) return;
        const prominence = selected === 'formation' ? 0.64 : selected === craft ? 1 : 0.51;
        light.scale.setScalar((second ? 7 : 10) * prominence);
        light.material.opacity = air * 0.9;
        line.material.opacity = air * prominence;
        for (let i = 0; i < (line.visible ? count : 1); i++) {
          const u = Math.max(flight.outbound && fighter ? 0.35 : 0, t - (i * 0.16) / count);
          const p = fighter ? eaglePose(side, !second, u, flight.outbound, wing) : petrelPose(side, u, flight.outbound);
          points.setXYZ(i, p.x, p.y, p.z);
          if (!i) light.position.set(p.x, p.y, p.z);
        }
        points.needsUpdate = true;
      },
      dispose() {
        geometry.dispose();
        line.material.dispose();
        light.material.dispose();
      },
    };
  }
  const tracks = [-1, 1].flatMap((side) => [
    track('eagles', side, false),
    track('eagles', side, true),
    track('petrels', side, side > 0),
  ]);
  return {
    root,
    update(flights: Flights, wing: Wing, selected?: View) {
      root.visible = !!selected;
      if (selected) for (const t of tracks) t.update(flights, wing, selected);
    },
    dispose() {
      for (const t of tracks) t.dispose();
    },
  };
}
