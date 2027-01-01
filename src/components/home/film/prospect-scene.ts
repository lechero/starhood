import {
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Vector3,
  Vector4,
  type BufferGeometry,
  type IUniform,
  type Object3D,
  type RawShaderMaterial,
  type Texture,
} from 'three';

import { scoutRounds } from '~/engine/uncharted/scouts';
import { shapeOf } from '../plain-shape';
import type { Ship } from '../windfall/deck';
import { GLASS_FRAGMENT, GLASS_VERTEX, PLOT_FRAGMENT, PLOT_VERTEX } from './film-shaders';
import { CLAIM, smooth, type V3 } from './flight-plan';
import { CANDIDATES, ground, POSTS, prospectAt, SAW, SIGNS, VEINS } from './prospect';
import type { Built } from './shapes';

// What is new between Mars and the logo: the Wren who fetches her drill at
// Occator, the sensors of Windfall in the Belt, and the scouts and drones at
// the rock. What happens when is in `prospect.ts`; this puts it in the picture.

const ICE = [0.5, 0.86, 1],
  WHITE = [0.92, 0.98, 1],
  GOLD = [1, 0.74, 0.34],
  SILVER = [0.78, 0.84, 0.92];
/** How far the plot of her sensors reaches, and how long a wave takes to get there. */
const REACH = 620,
  WAVE = 5.4;
/** Seconds from one blow of a drone to the next. They take turns. */
const BLOW = 2.4;
/** How many metres one unit is here, for the rounds of the scouts. */
const METRES = 6;

/** What the scene lends out. Every place is seen from the eye. */
export interface Hands {
  machines: Object3D;
  front: Object3D;
  keep: <T extends { dispose(): void }>(thing: T) => T;
  steelOf: (defines?: Record<string, unknown>, more?: Record<string, IUniform>) => RawShaderMaterial;
  added: (vertex: string, fragment: string, uniforms: Record<string, IUniform>) => RawShaderMaterial;
  glow: (
    a: Vector3,
    b: Vector3,
    wide: number,
    tone: readonly number[],
    strength: number,
    form?: number,
    least?: number,
  ) => void;
  /** A place of the world, seen from the eye. */
  from: (at: V3, to: Vector3) => Vector3;
  size: IUniform;
  depth: Texture;
  ship: Ship;
  /** Which way is right and which is up in the picture. */
  right: Vector3;
  up: Vector3;
}

export function stageProspect(hands: Hands, built: Pick<Built, 'drones' | 'ore' | 'claim'>, stone: BufferGeometry) {
  const { machines, front, keep, steelOf, added, glow, from, ship, right, up } = hands;
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    d = new Vector3(),
    turn = new Matrix4(),
    spin = new Quaternion();
  const vectors = () => [new Vector3(), new Vector3(), new Vector3()];

  /** What the stone has to know. */
  const uniforms = {
    saw: { value: 99 },
    hot: { value: 0 },
    scoutAt: { value: vectors() },
    scoutWay: { value: vectors() },
    postAt: { value: POSTS.map(({ at }) => new Vector3(...at)) },
    signOn: { value: new Vector3() },
    postOn: { value: new Vector3() },
    postBlow: { value: new Vector3() },
    scouting: { value: 0 },
    gone: { value: 0 },
    answer: { value: 0 },
  };
  /** And every other rock. */
  const heard = { pulse: { value: new Vector4() }, heard: { value: 0 } };

  const piece = (parent: Object3D, shape: BufferGeometry, material: RawShaderMaterial) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const site = new Group();
  machines.add(site);
  const paint = steelOf();
  const shapes = {
    scout: keep(shapeOf(built.drones.scout)),
    lander: keep(shapeOf(built.drones.lander)),
    hammer: keep(shapeOf(built.drones.hammer)),
  };
  const scouts = [0, 1, 2].map(() => piece(site, shapes.scout, paint));
  const landers = POSTS.map(({ at, up: out }) => {
    const root = new Group();
    site.add(root);
    piece(root, shapes.lander, paint);
    const foot = piece(root, shapes.hammer, paint);
    // Its feet are at zero, and it stands along y.
    a.set(...out);
    b.set(0, 0, 1).addScaledVector(a, -a.z).normalize();
    c.crossVectors(a, b);
    root.quaternion.setFromRotationMatrix(turn.makeBasis(c, a, b));
    return { root, foot, at: new Vector3(...at), out: new Vector3(...out) };
  });
  const veins = built.ore.map((shape) => {
    const grown = { value: 0 },
      now = { value: 0 };
    return { mesh: piece(site, keep(shapeOf(shape)), steelOf({ VEIN: '' }, { grown, now })), grown, now };
  });
  // Where the sound comes to the top of each vein.
  const heart = VEINS.map(({ sign, path }) => {
    const { way, k } = path.find(({ way }) => way[0] === SIGNS[sign][0])!;
    return new Vector3(...ground(way)).multiplyScalar(k);
  });

  const shared = { size: hands.size, depth: { value: hands.depth } };
  const glass = piece(
    front,
    stone,
    keep(
      added(GLASS_VERTEX, GLASS_FRAGMENT, {
        ...shared,
        postAt: uniforms.postAt,
        postOn: uniforms.postOn,
        postBlow: uniforms.postBlow,
        gone: uniforms.gone,
      }),
    ),
  );
  glass.material.side = DoubleSide;
  glass.renderOrder = 1;
  const plotUniforms = {
    ...shared,
    reach: { value: REACH },
    wave: { value: 0 },
    heard: heard.heard,
    dots: { value: 1 },
  };
  const plot = piece(front, keep(new PlaneGeometry(2, 2)), keep(added(PLOT_VERTEX, PLOT_FRAGMENT, plotUniforms)));
  plot.renderOrder = 1;

  // The scouts go round the upright axis of the rock. The game has that along z, and everything in metres.
  const upright = ([x, y, z]: V3, to = new Vector3()) => to.set(-y, z, -x);
  const rounds = scoutRounds({
    at: (x, y, z) => {
      const [u, v, w] = ground([-y, z, -x]);
      return [-w * METRES, -u * METRES, v * METRES];
    },
  });
  const roundAt = (i: number, seconds: number, to: Vector3) => {
    rounds(i, seconds, to);
    return upright([to.x, to.y, to.z], to).multiplyScalar(1.03 / METRES);
  };

  /** So many dots of the picture, as a size at some place. */
  let sharp = 1;
  const thin = (at: Vector3, pixels: number) => (at.length() * pixels) / sharp;
  /** Four corners round a place, drawn in the picture itself. */
  function bracket(at: Vector3, r: number, tone: readonly number[], strength: number, open: number) {
    if (strength < 0.01) return;
    const half = r * (1 + (1 - open) * 1.6),
      arm = r * 0.42,
      wide = thin(at, 1.5);
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        a.copy(at)
          .addScaledVector(right, x * half)
          .addScaledVector(up, y * half);
        glow(a, b.copy(a).addScaledVector(right, -x * arm), wide, tone, strength, 2);
        glow(a, b.copy(a).addScaledVector(up, -y * arm), wide, tone, strength, 2);
      }
  }

  /** Puts a small craft in her cradle, or on her way: `out` runs from 0 to 1. Gives the place seen from the eye. */
  function fly(mesh: Mesh, cradle: V3, out: number, to: Vector3, over: Vector3, face: Vector3) {
    // All of it is worked out in her own frame, as the cradle is there.
    const home = a.set(...cradle),
      t = out;
    const u = 1 - t;
    mesh.position
      .copy(home)
      .multiplyScalar(u * u * u)
      .addScaledVector(b.copy(home).add(over), 3 * u * u * t)
      .addScaledVector(b.copy(to).addScaledVector(face, -over.length() * 0.9), 3 * u * t * t)
      .addScaledVector(to, t * t * t);
    // Nose along the way, and level at both ends.
    const next = Math.min(1, t + 0.01),
      n = 1 - next;
    c.copy(home)
      .multiplyScalar(n * n * n)
      .addScaledVector(b.copy(home).add(over), 3 * n * n * next)
      .addScaledVector(b.copy(to).addScaledVector(face, -over.length() * 0.9), 3 * n * next * next)
      .addScaledVector(to, next ** 3)
      .sub(mesh.position);
    if (c.lengthSq() < 1e-8) c.copy(face);
    c.normalize().lerp(face, smooth(0.94, 1, t));
    c.lerp(d.set(0, 0, -1), 1 - smooth(0.02, 0.3, t)).normalize();
    d.set(0, 1, 0);
    b.crossVectors(d, c.negate()).normalize();
    d.crossVectors(c, b);
    mesh.quaternion.setFromRotationMatrix(turn.makeBasis(b, d, c));
  }
  /** Two small flames at her stern. */
  function burn(mesh: Mesh, aside: number, aft: number, push: number, tone: readonly number[] = ICE) {
    mesh.updateWorldMatrix(true, false);
    for (const s of [-1, 1]) {
      a.set(s * aside, 0.05, aft).applyMatrix4(mesh.matrixWorld);
      b.set(s * aside, 0.05, aft + 1 + 3.4 * push).applyMatrix4(mesh.matrixWorld);
      glow(a, b, 0.24, tone, push * 1.1, 1);
      glow(a, a, 0.5, WHITE, push * 0.8);
    }
  }

  const spots: Record<string, Vector3> = {};
  CANDIDATES.forEach((_, i) => (spots[`rock${i}`] = new Vector3()));
  POSTS.forEach((_, i) => (spots[`sign${i}`] = new Vector3()));
  // On her own frame: where the hall of the station is, as she lies at its arm.
  const hall = new Vector3(-44, -15, -40),
    hallWay = new Vector3(-0.85, 0.1, -0.5).normalize();
  const place = new Vector3(),
    way = new Vector3(0, 0, -1);

  return {
    uniforms,
    heard,
    spots,
    /** Everything for one picture. `focal` is how many dots of the page one unit takes at a distance of one, `dots` how fine the screen is. */
    step(beat: number, time: number, focal: number, dots: number) {
      const now = prospectAt(beat);
      sharp = focal;
      // ── At Occator: the Wren goes over to the outfitter, and is back with a drill. ──
      const gone = smooth(8.12, 8.46, beat),
        back = smooth(8.54, 8.94, beat),
        drilled = beat > 8.5;
      const { wren, drill, lark } = ship.boats;
      wren.visible = !drilled;
      drill.visible = drilled;
      const mine = drilled ? drill : wren,
        out = drilled ? 1 - back : gone;
      const [port, starboard] = ship.cradles;
      if (out > 0) {
        fly(mine, port, out, hall, place.set(9, -11, -7), hallWay);
        if (drilled) mine.rotateY(Math.PI * smooth(0.06, 0.3, out));
        burn(mine, 0.55, 1.6, out < 1 ? 0.35 + 0.5 * Math.sin(Math.PI * out) : 0);
      } else {
        mine.position.set(...port);
        mine.quaternion.identity();
      }
      mine.visible &&= !(out >= 1);

      // ── In the Belt: her sensors. ──
      const listening = now.listening;
      heard.heard.value = listening;
      plot.visible = listening > 0;
      const wave = ((time / WAVE) % 1) * REACH * 1.15;
      ship.root.getWorldPosition(place);
      heard.pulse.value.set(place.x, place.y, place.z, wave);
      if (plot.visible) {
        plot.position.copy(place).y -= 7;
        plotUniforms.wave.value = wave;
        plotUniforms.dots.value = dots;
        for (const s of [0, 1])
          glow(
            a.copy(place).addScaledVector(up, 3.2),
            a,
            1 + s * 2.4,
            s ? ICE : WHITE,
            listening * Math.exp(-((time / WAVE) % 1) * 9) * 0.8,
          );
      }
      const ring = wave - place.distanceTo(from(CLAIM.at, a));
      uniforms.answer.value =
        now.marked[0] * (beat < 11.2 ? 1 : 0) * (0.45 + 0.55 * Math.exp(-Math.max(0, ring) / 90) * (ring > 0 ? 1 : 0));
      CANDIDATES.forEach(({ at, r }, i) => {
        const on = now.marked[i],
          spot = from(at, spots[`rock${i}`]);
        if (on < 0.01) return;
        const mine = i === 0,
          lively = mine ? 0.75 + 0.25 * now.chosen * Math.sin(time * 4) : 0.7;
        bracket(c.copy(spot), r * 1.45, mine ? GOLD : SILVER, on * lively, beat > 11 ? 1 : on);
        if (mine && now.chosen > 0)
          bracket(c.copy(spot), r * (1.72 + 0.06 * Math.sin(time * 4)), GOLD, now.chosen * on * 0.6, 1);
        // A stem down to the plane, as on a chart.
        if (plot.visible) {
          b.copy(spot);
          b.y = plot.position.y;
          glow(
            a.copy(spot).addScaledVector(up, -r * 1.1),
            b,
            thin(spot, 1),
            mine ? GOLD : SILVER,
            on * 0.4 * listening,
            2,
          );
          glow(b, b, 1.6, mine ? GOLD : SILVER, on * 0.5 * listening);
        }
        // The label stands over the corners.
        spot.addScaledVector(up, r * 1.5);
      });

      // ── The Lark goes ahead to the rock, and back at the end. ──
      const ahead = now.lark * (1 - now.larkHome);
      if (ahead > 0) {
        // The rock, as she sees it from her own cradle.
        from(CLAIM.at, a)
          .sub(place)
          .add(c.set(15, 9, 17));
        fly(
          lark,
          starboard,
          ahead,
          d.copy(a).applyQuaternion(spin.copy(ship.root.quaternion).invert()).clone(),
          c.set(9, -3, -16).clone(),
          way,
        );
        burn(lark, 0.6, 1.9, ahead < 1 ? 0.3 + 0.7 * Math.sin(Math.PI * ahead) : 0.06);
      } else {
        lark.position.set(...starboard);
        lark.quaternion.identity();
      }

      // ── At the rock. ──
      site.visible = glass.visible = beat > 11.4 && beat < 13.5;
      uniforms.saw.value = beat < 13.3 ? 99 : now.saw;
      uniforms.hot.value = Math.abs(now.saw) < SAW - 0.1 && beat > 13.3 ? 1 : 0;
      if (beat > 13.88) uniforms.saw.value = -99;
      uniforms.signOn.value.set(now.signs[0], now.signs[1], now.signs[2]);
      uniforms.gone.value = now.glass;
      uniforms.scouting.value = now.scan;
      if (!site.visible) {
        uniforms.postOn.value.set(0, 0, 0);
        return now;
      }
      glass.visible = now.glass > 0.01;
      from(CLAIM.at, site.position);
      glass.position.copy(site.position);
      site.updateMatrixWorld();

      scouts.forEach((mesh, i) => {
        mesh.visible = now.scouts > 0;
        if (!mesh.visible) return;
        roundAt(i, time * 2.3, a);
        roundAt(i, time * 2.3 + 0.1, b);
        way.copy(b).sub(a).normalize();
        uniforms.scoutAt.value[i].copy(a);
        uniforms.scoutWay.value[i].copy(way);
        // Belly to the rock, nose along the round.
        b.copy(a).normalize();
        c.crossVectors(way.negate(), b).negate().normalize();
        d.crossVectors(c, b).normalize();
        mesh.quaternion.setFromRotationMatrix(turn.makeBasis(c, b, d.negate().crossVectors(c, b)));
        // They come from the ship, and go back to her.
        const far = (1 - now.scouts) ** 1.5;
        mesh.position.copy(a).addScaledVector(c.set(-0.5, 0.35, 0.8), far * (150 + 20 * i));
        d.copy(mesh.position).add(site.position);
        glow(d, d, Math.max(0.9, thin(d, 9)), ICE, 0.6 * now.scouts);
        glow(d, d, 0.3, WHITE, 0.9 * now.scouts);
        // The fan of its light.
        if (now.scan > 0) {
          b.copy(a).multiplyScalar(0.86).add(site.position);
          glow(d, b, 1.1, ICE, 0.3 * now.scan, 1);
        }
      });
      way.set(0, 0, -1);

      const blows = uniforms.postBlow.value,
        struck = uniforms.postOn.value;
      landers.forEach(({ root, foot, at, out: outward }, i) => {
        const fall = now.down[i],
          high = (1 - fall) ** 1.6 + now.off ** 2;
        root.visible = fall > 0.001 && now.off < 1;
        const blow = (time / BLOW + i / 3) % 1;
        blows.setComponent(i, blow);
        struck.setComponent(i, now.strikes[i]);
        spots[`sign${i}`].copy(at).addScaledVector(outward, 0.6).add(site.position);
        if (!root.visible) return;
        root.position
          .copy(at)
          .addScaledVector(outward, high * 24)
          .addScaledVector(c.set(-0.5, 0.35, 0.8), high * high * 30);
        // The hammer is drawn up slowly and comes down at once.
        foot.position.y = now.strikes[i] > 0.5 ? 0.15 * Math.max(0, blow - 0.35) : 0.04;
        d.copy(root.position).addScaledVector(outward, 0.7).add(site.position);
        glow(d, d, Math.max(0.8, thin(d, 7)), GOLD, 0.55 + 0.3 * now.strikes[i] * Math.exp(-blow * 7));
        const moving = smooth(0.002, 0.03, high);
        if (moving > 0) {
          a.copy(root.position).addScaledVector(outward, 0.3).add(site.position);
          glow(
            a,
            b.copy(a).addScaledVector(outward, -2.6),
            0.5,
            ICE,
            moving * (0.8 + 0.2 * Math.sin(time * 47 + i)),
            1,
          );
        }
        // Dust where it sets down.
        const dust = smooth(0.82, 0.95, fall) * (1 - smooth(0.95, 1, fall));
        if (dust > 0) glow(a.copy(at).add(site.position), a, 3.4, [0.9, 0.82, 0.72], dust * 0.5);
        if (now.strikes[i] > 0 && blow < 0.12)
          glow(a.copy(at).add(site.position), a, 1.6, GOLD, now.strikes[i] * (1 - blow / 0.12), 3);
      });

      veins.forEach(({ mesh, grown, now: clock }, i) => {
        mesh.visible = now.glass > 0.02 && now.veins[i] > 0;
        grown.value = now.veins[i];
        clock.value = time;
        if (!mesh.visible) return;
        // The sound on its way down to the vein, and what comes back.
        const post = landers[VEINS[i].sign].at,
          blow = blows.getComponent(VEINS[i].sign);
        a.copy(post).add(site.position);
        b.copy(heart[i]).add(site.position);
        glow(a, b, 0.07, i ? [0.35, 0.95, 0.85] : GOLD, 0.5 * now.glass, 2, 1);
        const t = blow < 0.25 ? blow / 0.25 : Math.max(0, 1 - (blow - 0.25) / 0.25);
        if (blow < 0.5) glow(c.copy(a).lerp(b, t), c, 0.7, blow < 0.25 ? WHITE : GOLD, now.glass * 0.9);
        glow(b, b, 3.2, i ? [0.3, 0.9, 0.8] : GOLD, 0.35 * now.glass * now.veins[i]);
      });
      return now;
    },
  };
}
export type Prospecting = ReturnType<typeof stageProspect>;
