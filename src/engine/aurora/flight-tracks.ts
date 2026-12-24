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
import type { Vec3 } from '../../lib/astro/kepler';
import { sampleBurn, type Burn } from './flight-physics';
import { metresPerUnit } from './profile';
import type { Wing } from '../../lib/flight/aurora/grid';
import { eaglePose, localTime, petrelPose, ramp, type Craft, type Flights } from './sortie';

type View = Craft | 'formation';

// A screen-space locator and fading history, shared by small craft and
// practice rounds. These stay readable without scaling up the solid mesh.
function trackMarker(dot: Texture, color: number) {
  const count = 36;
  const colors = new Float32BufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) {
    const fade = (1 - i / count) ** 2;
    colors.setXYZ(i, fade, fade, fade);
  }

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
  return { line, light, points };
}

// Draw past positions, separately from the exhaust. An incoming track
// can extend back before time zero (the instant of simulated contact).
export function burnTrack(parent: Group, dot: Texture) {
  const { line, light, points } = trackMarker(dot, 0xffffff);
  const position: Vec3 = [0, 0, 0];
  light.scale.setScalar(10);
  parent.add(line, light);
  return (burn: Burn | undefined, age: number, color: number, earliest = 0) => {
    line.visible = light.visible = !!burn;
    if (!burn) return;
    light.material.color.setHex(color);
    line.material.color.copy(light.material.color);
    for (let j = 0; j < points.count; j++) {
      const t = Math.max(earliest, age - (j * 1.25) / (points.count - 1));
      sampleBurn(burn, t, position);
      const [x, y, z] = position;
      points.setXYZ(j, x / metresPerUnit, y / metresPerUnit, z / metresPerUnit);
    }
    light.position.fromBufferAttribute(points, 0);
    points.needsUpdate = true;
  };
}

// A short history in the carrier frame for Deck and Wide. Rebuild from
// flight time, so seeking has no stale samples or frame-rate dependence.
export function flightTracks(dot: Texture) {
  const root = new Group();
  function track(craft: Craft, side: number, second: boolean) {
    const fighter = craft === 'eagles';
    const { line, light, points } = trackMarker(dot, fighter ? 0x52deff : 0xffae51);
    const count = points.count;
    root.add(line, light);
    return {
      update(flights: Flights, wing: Wing, selected: View) {
        const flight = flights[craft];
        const away = !fighter && (second ? flights.secondAway : flights.petrelAway);
        const live = flight.live?.member(side, second);
        const t = live?.phase ?? localTime(flight, craft, second);
        // A fighter's trail ends as it settles on the recovery lift.
        const air =
          (live?.outbound ?? flight.outbound)
            ? ramp(t, fighter ? 0.354 : 0.1, 0.44)
            : 1 - ramp(t, fighter ? 0.55 : 0.61, fighter ? 0.72 : 0.82);
        light.visible = (!live || (live.airborne && !live.lost)) && !away && air > 0;
        line.visible = (selected !== 'formation' || !!live) && light.visible && t > 0 && t < 1;
        if (!light.visible) return;
        const prominence = selected === 'formation' ? 0.64 : selected === craft ? 1 : 0.51;
        light.scale.setScalar((second ? 7 : 10) * prominence);
        light.material.opacity = air * 0.9;
        line.material.opacity = air * prominence;
        for (let i = 0; i < (line.visible ? count : 1); i++) {
          if (live) {
            const samples = live.trail;
            const [x, y, z] = i ? (samples[Math.max(0, samples.length - i)] ?? live.position) : live.position;
            points.setXYZ(i, x / metresPerUnit, y / metresPerUnit, z / metresPerUnit);
            if (!i) light.position.fromBufferAttribute(points, 0);
            continue;
          }
          const u = Math.max(flight.outbound && fighter ? 0.35 : 0, t - (i * 0.16) / count);
          const p = fighter ? eaglePose(side, !second, u, flight.outbound, wing) : petrelPose(side, u, flight.outbound);
          points.setXYZ(i, p.x, p.y, p.z);
          if (!i) light.position.set(p.x, p.y, p.z);
        }
        points.needsUpdate = true;
      },
      hide() {
        line.visible = light.visible = false;
      },
      dispose() {
        line.geometry.dispose();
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
  // A squadron is drawn one track per fighter in the air. The pool grows
  // to the largest number ever aloft and is hidden again as they land.
  const pool: ReturnType<typeof trackMarker>[] = [];
  function squadron(flights: Flights, selected: View) {
    const aloft = flights.eagles.wing
      ? (flights.eagles.live?.members.filter((m) => m.fighter && m.airborne && !m.lost) ?? [])
      : [];
    const prominence = selected === 'formation' ? 0.64 : selected === 'eagles' ? 1 : 0.51;
    for (let n = 0; n < Math.max(aloft.length, pool.length); n++) {
      const live = aloft[n];
      if (!pool[n]) {
        pool[n] = trackMarker(dot, 0x52deff);
        root.add(pool[n].line, pool[n].light);
      }
      const { line, light, points } = pool[n];
      line.visible = light.visible = !!live;
      if (!live) continue;
      // The flight leader carries the brighter light.
      light.scale.setScalar((live.seat && live.seat.number % 4 !== 1 ? 6 : 9) * prominence);
      light.material.opacity = 0.9;
      line.material.opacity = prominence;
      const samples = live.trail;
      for (let i = 0; i < points.count; i++) {
        const [x, y, z] = i ? (samples[Math.max(0, samples.length - i)] ?? live.position) : live.position;
        points.setXYZ(i, x / metresPerUnit, y / metresPerUnit, z / metresPerUnit);
      }
      light.position.fromBufferAttribute(points, 0);
      points.needsUpdate = true;
    }
  }
  return {
    root,
    update(flights: Flights, wing: Wing, selected?: View) {
      root.visible = !!selected;
      if (!selected) return;
      const all = !!flights.eagles.wing;
      for (const [i, t] of tracks.entries()) {
        // Slots 2 and 5 are the Petrels; the rest are the four duty fighters.
        if (all && i % 3 !== 2) t.hide();
        else t.update(flights, wing, selected);
      }
      squadron(flights, selected);
    },
    dispose() {
      for (const t of tracks) t.dispose();
      for (const t of pool) {
        t.line.geometry.dispose();
        t.line.material.dispose();
        t.light.material.dispose();
      }
    },
  };
}
