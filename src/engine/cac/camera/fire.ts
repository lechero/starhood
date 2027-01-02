import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  TetrahedronGeometry,
  Vector3,
} from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { random } from '../../../lib/world/random';
import { craftPlans, isCraftId } from '../../craft/plans';
import { flightOf, isRoundKind, type Actor, type News } from './cast';
import { add, clamp, cross, ease, long, scale, unit } from './lens';
import { line, lightLines, lightSpots, spot } from './light';
import type { Shape } from './shapes';

// Guns, drives, hits and the end of a craft. Each thing that burns is a start
// and a place on somebody, and its picture is worked out from its age alone.

type Rgb = [number, number, number];
const rgb = (hex: number) => new Color(hex).toArray() as Rgb;
const ours: Rgb = [0.16, 0.55, 1],
  theirs: Rgb = [1, 0.25, 0.06],
  amber: Rgb = [1, 0.5, 0.14],
  hot: Rgb = [1, 0.86, 0.6],
  white: Rgb = [1, 1, 1];
const jungShot = { color: 0xff5a2c, volleys: 4, gap: 0.14 };

/** Seconds from the first flash until the hull is hidden by its own fire. */
const HIDES = 0.09;
const SHIP_ENDS = 2.1;

type Shot = { by: number; to: number; gun: number; start: number; miss: Vec3; color: Rgb; lands: boolean };
type Burn = {
  to?: number;
  /** In metres from the carrier, for what is no longer on anybody. */
  at: Vec3;
  /** On her hull, in shares of her length. */
  off: Vec3;
  start: number;
  size: number;
  kill: boolean;
  ship: boolean;
  seed: number;
};

/** What the fire has to ask about the picture. */
export type Place = {
  actors: ReadonlyMap<number, Actor>;
  /** Where somebody is drawn, and what her hull is like, when it is built. */
  seat: (a: Actor) => Vec3;
  spot: (at: Vec3) => Vec3;
  shape: (a: Actor) => Shape | null | undefined;
  /** Still in the bay she leaves from. */
  hidden: (a: Actor) => boolean;
  hero?: number;
  /** The way the picture streams by, in metres a second, or none beside a ship. */
  stream?: Vec3;
  eye: Vec3;
  look: Vec3;
};

const turned = new Vector3();
const on = (a: Actor, p: Vec3): Vec3 =>
  turned
    .set(...p)
    .applyQuaternion(a.turn)
    .toArray();
/** The same spread of ways for the same number, so that a fire does not jump. */
function ways(seed: number, count: number) {
  const roll = random('fire:' + seed),
    near = () => 2 * roll() - 1;
  return Array.from({ length: count }, () => ({
    way: unit([near(), near(), near()] as Vec3),
    a: roll(),
    b: roll(),
    c: roll(),
  }));
}
const out = (t: number) => 1 - (1 - clamp(t)) ** 3;

export function makeFire({ phone }: { phone: boolean }) {
  const time = { value: 0 };
  const lines = lightLines(phone ? 260 : 460, time),
    spots = lightSpots(phone ? 150 : 260);
  const metal = new MeshStandardMaterial({ color: 0x6d7785, metalness: 0.5, roughness: 0.55, flatShading: true }),
    chip = new TetrahedronGeometry(1),
    scrap = new InstancedMesh(chip, metal, phone ? 48 : 96);
  scrap.instanceMatrix.setUsage(DynamicDrawUsage);
  scrap.frustumCulled = false;
  const lamp = new PointLight(0xffffff, 0, 0, 2);

  let shots: Shot[] = [],
    burns: Burn[] = [],
    flares: { by: number; start: number; seed: number }[] = [],
    serial = 1,
    shake = 0;
  const spread = new Map<number, ReturnType<typeof ways>>();
  const waysOf = (seed: number, count: number) => {
    let list = spread.get(seed);
    if (!list) spread.set(seed, (list = ways(seed, count)));
    return list;
  };
  const dust = ways(7, phone ? 40 : 80);
  const place = new Matrix4(),
    at = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3(),
    axis = new Vector3();

  let seen: Vec3 = [0, 0, 0],
    soft = 1;
  /** Light that never fills the picture, however near it goes off. */
  const flare = (kind: number, p: Vec3, size: number, color: Rgb, alpha: number, share: number) =>
    spots.add(kind, p, Math.min(size, share * long(add(p, seen, -1))), color, alpha * soft, 0, 0, 1);

  const flash = { at: [0, 0, 0] as Vec3, power: 0, color: hot };
  const shine = (p: Vec3, power: number, color: Rgb) => {
    if (power > flash.power) Object.assign(flash, { at: p, power, color });
  };

  /** Takes in what has just happened. */
  function happen(news: News, now: number, world: Place) {
    const { actors, seat } = world;
    const way = (by: number | undefined, to: number) => {
      const a = by === undefined ? undefined : actors.get(by),
        b = actors.get(to);
      return a && b ? flightOf(long(add(seat(b), seat(a), -1))) : 0;
    };
    for (const { by, to, hit } of news.bursts) {
      const a = actors.get(by),
        b = actors.get(to);
      if (!a || !b) continue;
      const plan = isCraftId(a.model) ? craftPlans[a.model] : undefined,
        { color, volleys, gap } = plan?.weapon ?? jungShot,
        guns = world.shape(a)?.guns.length ?? 2;
      const roll = random(`burst:${serial++}`);
      for (let v = 0; v < volleys; v++)
        for (let gun = 0; gun < guns; gun++) {
          // A burst that goes by goes by on one side, and close.
          const wide = hit ? 0.16 : 1.1 + 0.9 * roll();
          const miss: Vec3 = [(roll() - 0.5) * wide, (roll() - 0.5) * wide, (hit ? roll() - 0.5 : 0.7 + roll()) * wide];
          shots.push({
            by,
            to,
            gun,
            start: now + v * gap * 0.55 + (guns > 2 ? 0.03 * (gun >> 1) : 0),
            miss: scale(miss, b.length * 0.6),
            color: rgb(color),
            lands: hit,
          });
        }
    }
    for (const hit of news.strikes) {
      const victim = actors.get(hit.to);
      const wait = hit.weapon === 'Guns' ? way(hit.by, hit.to) + (hit.kill ? 0.3 : 0.05) : 0;
      const roll = random(`strike:${serial}`);
      const round = victim && isRoundKind(victim.kind);
      burns.push({
        to: victim?.id,
        at: hit.at,
        off: [(roll() - 0.5) * 0.5, (roll() - 0.5) * 0.14, 0.05],
        start: now + wait,
        size: victim ? (round ? 9 : Math.min(victim.length, 600)) : 12,
        kill: hit.kill,
        ship: victim?.kind === 'Ship',
        seed: serial++,
      });
    }
    for (const by of news.flares) flares.push({ by, start: now, seed: serial++ });
  }

  function end({ off, start, size: L, kill, ship, seed }: Burn, p: Vec3, now: number, hero: boolean) {
    const t = now - start;
    if (t < 0) return;
    if (!kill) {
      // A hit: a spark of a second, and plating that flies off.
      const s = Math.min(L, 40);
      flare(spot.star, p, s * 1.1 * (1 - ease(t, 0, 0.2)), hot, 1, 0.3);
      flare(spot.glow, p, s * (0.22 + 0.3 * out(t / 0.3)), amber, 0.85 * (1 - ease(t, 0, 0.5)), 0.16);
      for (const [i, { way, a, b }] of waysOf(seed, 14).entries()) {
        const far = s * (0.3 + 1.3 * a) * out(t / 0.8),
          tail = s * (0.3 + 1.3 * a) * out((t - 0.06) / 0.8);
        lines.add(
          line.spark,
          add(p, way, tail),
          add(p, way, far),
          amber,
          1 - ease(t, 0.25 + 0.3 * b, 0.9),
          0.03 + 0.003 * s,
        );
        if (i < 3)
          spots.add(
            spot.fire,
            add(p, way, s * 0.16 * out(t)),
            s * (0.04 + 0.08 * out(t / 0.7)),
            white,
            1,
            a,
            clamp(t / 0.8),
          );
      }
      shine(p, 2.2 * (1 - ease(t, 0, 0.3)), hot);
      if (hero) shake = Math.max(shake, 0.5 * (1 - ease(t, 0, 0.5)));
      return;
    }
    if (ship) {
      // A ship dies from one end to the other before her reactor goes.
      const places = waysOf(seed + 0.5, 7);
      for (const [i, { a, b }] of places.entries()) {
        const u = t - i * 0.28;
        if (u < 0 || u > 1.3) continue;
        const where = add(p, off, (a - 0.5) * 1.7 * L),
          s = L * (0.05 + 0.07 * b);
        flare(spot.star, where, s * 5 * (1 - ease(u, 0, 0.25)), hot, 1, 0.3);
        for (let k = 0; k < 4; k++) {
          const w = places[(i + k) % 7];
          spots.add(spot.fire, add(where, w.way, s * out(u)), s * (0.5 + 1.1 * out(u)), white, 1, w.a, clamp(u / 1.3));
        }
        shine(where, 3 * (1 - ease(u, 0, 0.5)), amber);
      }
    }
    const u = t - (ship ? SHIP_ENDS : 0);
    if (u < 0) return;
    const k = ship ? 0.42 : 1,
      S = L * k;
    flare(spot.star, p, S * 6 * (1 - ease(u, 0, 0.34)), hot, 0.9, 0.42);
    flare(spot.glow, p, S * (1.7 + 1.3 * out(u / 0.5)), amber, 0.6 * (1 - ease(u, 0.05, 1.4)), 0.34);
    flare(spot.glow, p, S * 1.1, hot, 0.9 * (1 - ease(u, 0, 0.35)), 0.2);
    // Only the heart of a ship throws a shell of gas that can be seen.
    if (ship) spots.add(spot.ring, p, S * (0.8 + 4.5 * out(u / 1.2)), [1, 0.5, 0.2], 0.4 * (1 - ease(u, 0.1, 1)));
    const list = waysOf(seed, phone ? 26 : 40);
    for (const [i, { way, a, b, c }] of list.entries()) {
      if (i < (phone ? 11 : 17)) {
        const far = S * (0.1 + 0.95 * a) * out(u / (1.1 + c));
        spots.add(
          spot.fire,
          add(p, way, far),
          S * (0.22 + 0.34 * b) * (0.45 + 0.9 * out(u / 1.1)),
          white,
          1,
          c,
          clamp(u / (1.2 + 1.3 * c)),
        );
      }
      const speed = S * (1.6 + 4.6 * a),
        head = speed * out(u / 2.4),
        tail = speed * out((u - 0.09) / 2.4);
      lines.add(
        line.spark,
        add(p, way, tail),
        add(p, way, head),
        b > 0.5 ? amber : hot,
        1 - ease(u, 0.3 + 0.8 * c, 1.7),
        0.012 * S,
      );
    }
    shine(p, 9 * (1 - ease(u, 0, 1.1)), amber);
    if (!ship || u < 1.5) shake = Math.max(shake, (hero ? 1.2 : 0.55) * (1 - ease(u, 0, 0.9)));
  }

  /** Torn plates, which fly on long after the fire is out. */
  function shards({ start, size: L, ship, seed }: Burn, p: Vec3, now: number, from: number) {
    const u = now - start - (ship ? SHIP_ENDS : 0);
    if (u < 0 || u > 4.4) return from;
    const S = ship ? 0.42 * L : L;
    let n = from;
    for (const { way, a, b, c } of waysOf(seed, phone ? 26 : 40)) {
      if (n >= scrap.instanceMatrix.count) break;
      const far = S * (0.15 + (0.45 + 1.15 * a) * u),
        where = add(p, way, far),
        big = S * (0.018 + 0.085 * b ** 3) * (1 - ease(u, 2.8, 4.4));
      axis.set(...(unit([way[1], way[2], way[0]]) as Vec3));
      place.compose(
        at.set(...where),
        turn.setFromAxisAngle(axis, u * (1 + 7 * c) + a * 6),
        size.set(big * (1 + 1.6 * c), big, big * 0.4),
      );
      scrap.setMatrixAt(n++, place);
      // The large ones burn as they go.
      if (b > 0.72) {
        const back = add(where, way, -Math.min(far, S * 0.7));
        lines.add(line.trail, back, where, amber, 0.75 * (1 - ease(u, 0.6, 2.6)), 0.3 * big, 1.1 * big, a);
        spots.add(spot.glow, where, 2.1 * big, amber, 0.8 * (1 - ease(u, 0.8, 2.8)));
      }
    }
    return n;
  }

  function drive(a: Actor, p: Vec3, shape: Shape | null | undefined) {
    const round = isRoundKind(a.kind),
      color = a.friendly ? ours : theirs;
    if (round) {
      if (a.kind === 'Slug') return;
      const back = on(a, [-1, 0, 0]),
        tail = add(p, back, a.length / 2),
        power = 0.25 + 0.75 * a.push;
      const warm: Rgb = a.friendly ? [0.45, 0.75, 1] : [1, 0.5, 0.2];
      lines.add(line.flame, tail, add(tail, back, a.length * (1 + 2.6 * power)), warm, power, 0.3, 0.55, a.id % 1);
      lines.add(line.trail, add(tail, back, a.length * (6 + 16 * power)), tail, warm, 0.5 * power, 0.1, 0.34);
      spots.add(spot.glow, tail, 2.4 * power, warm, 0.9);
      return;
    }
    if (!shape) return;
    const power = clamp(0.1 + 0.9 * a.push);
    for (const [i, { at: n, r }] of shape.nozzles.entries()) {
      const from = add(p, on(a, n)),
        reach = r * (1.5 + 17 * power);
      lines.add(
        line.flame,
        from,
        add(p, on(a, [n[0] - reach, n[1], n[2]])),
        color,
        0.35 + 0.65 * power,
        r * 0.92,
        r * (1 + 0.9 * power),
        0.37 * i + a.id,
      );
      spots.add(
        spot.glow,
        add(p, on(a, [n[0] - 0.3 * r, n[1], n[2]])),
        r * (1.5 + 2.1 * power),
        color,
        0.3 + 0.55 * power,
        0,
        0,
        0.3,
      );
    }
  }

  return {
    parts: [lines.mesh, spots.mesh, scrap, lamp] as const,
    happen,
    /** Her own fire hides her, and after it there is nothing left to show. */
    burnt(a: Actor, now: number) {
      if (a.gone === undefined) return false;
      const end = burns.find((b) => b.to === a.id && b.kill);
      return end ? now > end.start + (end.ship ? SHIP_ENDS : 0) + HIDES : now > a.gone + 0.2;
    },
    /** Light from somebody else's flames, in this picture. */
    shine,
    /** How hard the camera is shaken, from 0. */
    get shake() {
      return shake;
    },
    get busy() {
      return shots.length + burns.length + flares.length > 0;
    },
    draw(now: number, world: Place, still: boolean, carrier?: { at: Vec3; shape: Shape; push: number; nose: Vec3 }) {
      time.value = now;
      shake = 0;
      lines.begin();
      spots.begin();
      const { actors, seat, shape, hero, stream, eye, look } = world;
      [seen, soft] = [eye, still ? 0.5 : 1];

      for (const a of actors.values()) {
        if (world.hidden(a)) continue;
        const p = seat(a);
        if (a.model === 'unknown') {
          spots.add(
            spot.haze,
            p,
            Math.max(7, a.length * 0.9),
            a.friendly ? [0.4, 0.8, 1] : [1, 0.42, 0.3],
            0.85,
            0,
            still ? 0 : now * 0.5,
          );
          continue;
        }
        if (a.gone === undefined) drive(a, p, shape(a));
      }

      if (carrier) {
        const [c, s] = carrier.nose;
        for (const [i, { at: n, r }] of carrier.shape.nozzles.entries()) {
          const from = add(carrier.at, [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]]),
            power = clamp(0.12 + 0.88 * carrier.push);
          lines.add(
            line.flame,
            from,
            add(from, [-c, -s, 0], r * (2 + 14 * power)),
            ours,
            0.4 + 0.6 * power,
            r * 0.9,
            r * 1.5,
            i,
          );
          spots.add(spot.glow, from, r * (1.7 + power), ours, 0.5 + 0.4 * power, 0, 0, 0.2);
        }
      }

      shots = shots.filter((s) => {
        const a = actors.get(s.by),
          b = actors.get(s.to);
        if (!a || !b) return false;
        const gun = shape(a)?.guns[s.gun] ?? [a.length * 0.45, 0, 0],
          from = add(seat(a), on(a, gun)),
          aim = add(seat(b), s.miss),
          line_ = add(aim, from, -1),
          far = long(line_),
          way = unit(line_),
          t = now - s.start,
          last = flightOf(far) * (s.lands ? 1 : 1.9);
        if (t < 0) return true;
        if (t < 0.07) {
          const k = 1 - t / 0.07,
            mouth = add(from, on(a, [0.03 * a.length, 0, 0]));
          spots.add(spot.glow, mouth, 0.075 * a.length * (0.6 + 0.6 * k), s.color, k, 0, 0, 0.2);
          spots.add(spot.star, mouth, 0.2 * a.length * k, s.color, 0.8 * k, 0, 0, 0.2);
          shine(mouth, 0.9 * k, s.color);
        }
        const head = (far * t) / flightOf(far),
          tail = Math.max(0, head - clamp(far * 0.14, 4, 24));
        if (t > last) return t < 0.07;
        lines.add(
          line.shot,
          add(from, way, tail),
          add(from, way, head),
          s.color,
          1 - ease(t, 0.8 * last, last),
          0.045 * a.length ** 0.7,
          0.06 * a.length ** 0.7,
        );
        return true;
      });

      let n = 0;
      burns = burns.filter((b) => {
        const a = b.to === undefined ? undefined : actors.get(b.to);
        // On somebody who is still there it moves with her.
        if (a) b.at = a.at;
        const middle = a ? seat(a) : world.spot(b.at),
          p = a && !b.kill ? add(middle, on(a, scale(b.off, Math.min(a.length, 300)))) : middle;
        if (b.kill && b.ship && a) b.off = on(a, [1, 0, 0]);
        end(b, p, now, b.to !== undefined && b.to === hero);
        if (b.kill) n = shards(b, p, now, n);
        return now - b.start < (b.kill ? (b.ship ? 6.6 : 4.4) : 1);
      });
      scrap.count = n;
      scrap.visible = n > 0;
      scrap.instanceMatrix.needsUpdate = n > 0;

      flares = flares.filter(({ by, start, seed }) => {
        const a = actors.get(by),
          t = now - start;
        if (!a || t > 3.4) return false;
        const p = seat(a);
        for (const [i, { way, a: u, b: v }] of waysOf(seed, 16).entries()) {
          const age = t - 0.11 * (i >> 1);
          if (age < 0 || age > 2.4) continue;
          // Two at a time, out to both sides and down, and then they fall behind.
          const side = i % 2 ? 1 : -1,
            far = (k: number): Vec3 =>
              add(
                add(
                  p,
                  on(a, [-0.3 - 0.4 * u - 0.7 * k * k, side * (0.55 + 0.3 * v) * out(k * 1.6), -0.1 - 0.5 * k]),
                  1.5 * a.length * Math.min(1, 3 * k + 0.1),
                ),
                way,
                0.16 * a.length * k,
              ),
            here = far(age / 2.4),
            light = (1 - ease(age, 1.5, 2.4)) * (0.88 + 0.12 * Math.sin(age * 23 + i));
          lines.add(line.trail, far(Math.max(0, age - 0.5) / 2.4), here, [1, 0.72, 0.42], 0.55 * light, 0.5, 0.35);
          spots.add(spot.glow, here, 2.3 * light, [1, 0.78, 0.45], light);
          flare(spot.star, here, 4.6 * light, hot, light, 0.1);
          shine(here, 1.1 * light, hot);
        }
        return true;
      });

      // Motes in the sunlight, which say how fast she goes when nothing else near her moves.
      if (stream && !still) {
        const speed = long(stream),
          way = unit(stream),
          side = unit(cross(way, [0.2, 0.1, 1])),
          up = cross(way, side),
          room = Math.max(50, 1.5 * long(add(look, eye, -1)));
        for (const { a, b, c, way: w } of dust) {
          const s = ((((a * 7 + (now * speed * (0.7 + 0.6 * c)) / (2 * room)) % 1) + 1) % 1) * 2 - 1,
            here = add(add(add(look, way, s * room), side, (b * 2 - 1) * room * 0.7), up, w[2] * room * 0.55),
            near = long(add(here, eye, -1));
          if (near < 5) continue;
          lines.add(
            line.spark,
            add(here, way, -speed * 0.03),
            here,
            [0.75, 0.86, 1],
            0.2 * (1 - s * s) * ease(near, 5, 20),
            0.014,
          );
        }
      }
      lines.end();
      spots.end();
      lamp.position.set(...flash.at);
      lamp.color.setRGB(...flash.color);
      lamp.intensity = 900 * flash.power;
      flash.power = 0;
      if (shots.length + burns.length + flares.length === 0) spread.clear();
    },
    dispose() {
      lines.dispose();
      spots.dispose();
      chip.dispose();
      metal.dispose();
      scrap.dispose();
      lamp.dispose();
    },
  };
}
export type Fire = ReturnType<typeof makeFire>;
