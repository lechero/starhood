import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { Mark } from '../../battle-art';
import type { BattleKind } from '../../vessel-battle';
import type { AirFilm, AirPicture, AirTrack, FilmBody } from '../types';
import type { Crew, Moment } from './director';
import { add, clamp, cross, long, unit } from './lens';

// Everybody who can be in the picture, from one look at the battle to the next:
// where she is, how she sits, how her drive burns, and what has just happened.
// It reads the air picture and nothing else, so whoever our sensors do not have
// is not here either.

export type Actor = {
  id: number;
  name: string;
  /** Her hull, or 'unknown' for a contact that is a guess. */
  model: Mark;
  kind: BattleKind;
  friendly: boolean;
  length: number;
  /** Metres from the carrier, in the axes of the plot, and metres she can be away from there. */
  at: Vec3;
  velocity: Vec3;
  error: number;
  turn: Quaternion;
  /** The way she is turning to. */
  heading: Vec3;
  push: number;
  target?: number;
  /** When she was lost, in the seconds of whoever looks. Her hull goes when the fire reaches it. */
  gone?: number;
  deck?: FilmBody['deck'];
  launcher?: number;
  /** When she was first seen. */
  born: number;
};
/** One pull of a trigger. It strikes somebody, or goes by. */
export type Burst = { by: number; to: number; hit: boolean; at: number };
/** Something that struck. `wait` is for shots that are still on their way in the picture. */
export type Strike = {
  to: number;
  by?: number;
  at: Vec3;
  weapon: 'Missile' | 'Torpedo' | 'Guns';
  kill: boolean;
  time: number;
};
export type News = { bursts: Burst[]; strikes: Strike[]; flares: number[]; launches: { by: number; round: number }[] };

const craft = new Set<BattleKind>(['Fighter', 'Shuttle', 'Scout']);
export const isRoundKind = (kind: BattleKind) =>
  kind === 'Missile' || kind === 'Torpedo' || kind === 'Slug' || kind === 'Drone';
/** Seconds a craft stays in the cast after she was lost, for the fire and what flies off. */
export const lingers = (kind: BattleKind) => (kind === 'Ship' ? 7 : 4);
/** Seconds a shot takes across the picture, however far it has to go in truth. */
export const flightOf = (drawn: number) => clamp(drawn / 420, 0.16, 0.62);
/** A craft this near to another is in a dogfight. */
const MERGE = 9000;

const facing = new Matrix4(),
  none = new Vector3(),
  ahead = new Vector3(),
  over = new Vector3();
/** Her pose when she points along `nose` and rolls by `bank`. */
export function poseOf(nose: Vec3, bank: number, out = new Quaternion()) {
  const forward = unit(nose),
    // Straight up and down there is no level, so she keeps her belly to the south.
    side = unit(cross(Math.abs(forward[2]) > 0.98 ? [-1, 0, 0] : [0, 0, 1], forward), [0, 1, 0]),
    top = cross(forward, side);
  facing.makeBasis(ahead.set(...forward), none.set(...side), over.set(...top));
  out.setFromRotationMatrix(facing);
  return bank ? out.multiply(roll.setFromAxisAngle(bow, bank)) : out;
}
const roll = new Quaternion(),
  bow = new Vector3(1, 0, 0),
  euler = new Euler();
const turned = new Vector3();
export const noseOf = ({ turn }: Pick<Actor, 'turn'>): Vec3 => turned.set(1, 0, 0).applyQuaternion(turn).toArray();
export const headOf = ({ turn }: Pick<Actor, 'turn'>): Vec3 => turned.set(0, 0, 1).applyQuaternion(turn).toArray();

/** The way she points: at whom she fights, else the way she burns, else the way she flies. */
export function headingOf(t: AirTrack, body: FilmBody | undefined, prey?: Vec3): Vec3 {
  if (prey && t.friendly && craft.has(t.kind)) return unit(add(prey, t.at, -1), t.nose);
  if (body?.way && body.push > 0.12 && t.kind !== 'Ship') return body.way;
  return t.nose;
}

/** What she is called. The plot's own name for her would give away what nobody has told yet. */
const nameOf = (t: { model: string; name: string }) => (t.model === 'unknown' ? 'Unknown' : t.name);

export function makeCast() {
  const actors = new Map<number, Actor>(),
    triggers = new Map<number, number>(),
    flares = new Map<number, number>(),
    banks = new Map<number, number>(),
    merged = new Map<number, number>();
  const seen = new Set<number>();
  let moments: Moment[] = [],
    primed = false,
    time = -Infinity;
  const to = new Quaternion(),
    wasAhead = new Vector3();

  function seat(actor: Actor, t: AirTrack, body: FilmBody | undefined, dt: number, still: boolean) {
    const deck = body?.deck;
    // On the catapult, on the lift and round the ship her pilot says how she sits.
    if (deck && (t.held || (t.range < 4000 && !t.target))) {
      to.setFromEuler(euler.set(deck.bank, -deck.pitch, deck.yaw, 'ZYX'));
      actor.heading = noseOf({ turn: to });
      if (t.held || !primed) actor.turn.copy(to);
      else actor.turn.slerp(to, 1 - Math.exp(-dt * 6));
      return;
    }
    const prey = t.target === undefined ? undefined : actors.get(t.target);
    const nose = headingOf(t, body, prey && !prey.gone ? prey.at : undefined);
    const first = actor.born === time;
    actor.heading = nose;
    wasAhead.set(1, 0, 0).applyQuaternion(actor.turn);
    // She leans into a turn, and is never quite at rest.
    const swing = first || !dt ? 0 : wasAhead.x * nose[1] - wasAhead.y * nose[0];
    const before = banks.get(t.id) ?? 0,
      lean = craft.has(t.kind)
        ? clamp(-2.4 * swing, -1.1, 1.1) + (still ? 0 : 0.07 * Math.sin(time * 0.7 + t.id * 1.7))
        : 0,
      bank = before + (lean - before) * (1 - Math.exp(-dt * 2));
    banks.set(t.id, bank);
    poseOf(nose, bank, to);
    if (first) actor.turn.copy(to);
    else actor.turn.slerp(to, 1 - Math.exp(-dt * (t.kind === 'Ship' ? 0.6 : craft.has(t.kind) ? 2.4 : 8)));
  }

  return {
    actors,
    get moments() {
      return moments;
    },
    /** Takes in a new look at the battle. `now` and `dt` are in the seconds of whoever looks. */
    update(air: AirPicture, film: AirFilm, now: number, dt: number, still = false): News {
      time = now;
      const news: News = { bursts: [], strikes: [], flares: [], launches: [] };
      const here = new Set<number>();
      for (const t of air.tracks) {
        if (t.lost && t.source === 'Unseen') continue;
        here.add(t.id);
        const body = film.bodies.get(t.id);
        let actor = actors.get(t.id);
        if (!actor) {
          actor = {
            id: t.id,
            name: nameOf(t),
            model: t.model,
            kind: t.kind,
            friendly: t.friendly,
            length: body?.length ?? 20,
            at: [...t.at],
            velocity: t.velocity,
            error: t.error,
            turn: new Quaternion(),
            heading: t.nose,
            push: body?.push ?? 0,
            born: now,
          };
          actors.set(t.id, actor);
          // A round that leaves while somebody looks. Those of the first look are old.
          if (body?.launcher !== undefined && primed) {
            actor.launcher = body.launcher;
            news.launches.push({ by: body.launcher, round: t.id });
            const from = actors.get(body.launcher);
            if (from?.friendly && craft.has(from.kind))
              moments.push({ kind: 'Missile', hero: from.id, target: t.target, at: now });
          }
        }
        // What a sensor says jumps about. What is not sure to a hundred metres may glide there.
        const glide = t.friendly || t.error < 50 ? 1 : 1 - Math.exp(-dt * 3.2);
        actor.at = long(add(t.at, actor.at, -1)) > 40_000 ? [...t.at] : add(actor.at, add(t.at, actor.at, -1), glide);
        actor.velocity = t.velocity;
        actor.error = t.error;
        // Once she has been told, a lens does not forget what she is.
        if (t.model !== 'unknown') [actor.model, actor.name] = [t.model, t.name];
        actor.length = body?.length ?? actor.length;
        actor.target = t.target;
        actor.deck = body?.deck;
        actor.gone = undefined;
        const push = body?.push ?? 0;
        actor.push += (push - actor.push) * (1 - Math.exp(-dt * 7));
      }
      for (const t of air.tracks) {
        const actor = actors.get(t.id);
        if (actor && here.has(t.id)) seat(actor, t, film.bodies.get(t.id), dt, still);
      }

      // ── What struck ──
      const fresh = film.hits.filter((h) => !seen.has(h.key));
      for (const hit of fresh) {
        seen.add(hit.key);
        if (!primed || hit.to === undefined) continue;
        news.strikes.push({ to: hit.to, by: hit.by, at: hit.at, weapon: hit.weapon, kill: hit.kill, time: now });
        const victim = actors.get(hit.to);
        if (victim?.friendly && craft.has(victim.kind) && !hit.kill)
          moments.push({ kind: 'Struck', hero: hit.to, at: now });
      }
      if (seen.size > 400) for (const key of [...seen].slice(0, 200)) seen.delete(key);

      // ── Who fired ──
      for (const [id, body] of film.bodies) {
        const before = triggers.get(id);
        triggers.set(id, body.trigger);
        const thrown = flares.get(id);
        if (body.flares !== undefined) {
          if (thrown !== undefined && body.flares !== thrown) news.flares.push(id);
          flares.set(id, body.flares);
        }
        const actor = actors.get(id);
        if (!primed || before === undefined || before === body.trigger || !actor) continue;
        const hit = fresh.find((h) => h.by === id && h.weapon === 'Guns');
        // Of theirs we only know whom she shot at when it strikes.
        const at = hit?.to ?? (actor.friendly ? actor.target : undefined);
        if (at !== undefined && actors.has(at)) news.bursts.push({ by: id, to: at, hit: !!hit, at: now });
      }

      // ── Who was lost ──
      for (const wreck of film.wrecks) {
        const actor = actors.get(wreck.id);
        if (!actor || here.has(wreck.id)) continue;
        actor.at = wreck.at;
        actor.velocity = wreck.velocity;
        if (actor.gone !== undefined) continue;
        actor.gone = now;
        const by = fresh.find((h) => h.to === wreck.id && h.kill)?.by;
        const ours = by === undefined ? undefined : actors.get(by);
        if (actor.friendly) moments.push({ kind: 'Loss', hero: actor.id, at: now });
        else if (ours?.friendly && craft.has(ours.kind))
          moments.push({ kind: 'Kill', hero: ours.id, target: actor.id, at: now });
        else if (ours?.friendly) {
          // The ship did it. Whoever of ours was after her has the best view.
          const near = [...actors.values()].find(
            (a) => a.friendly && craft.has(a.kind) && !a.gone && a.target === actor.id,
          );
          if (near) moments.push({ kind: 'Kill', hero: near.id, target: actor.id, at: now });
        }
      }
      for (const [id, actor] of actors) {
        if (here.has(id)) continue;
        // Gone without a wreck: below deck, or out of every sensor's sight.
        if (actor.gone === undefined || now - actor.gone > lingers(actor.kind)) {
          for (const map of [actors, triggers, banks, merged, flares]) map.delete(id);
        } else actor.push = 0;
      }

      // ── Who has met ──
      for (const a of actors.values()) {
        const b =
          a.friendly && !a.gone && craft.has(a.kind) && a.target !== undefined ? actors.get(a.target) : undefined;
        if (!b || b.gone || !craft.has(b.kind) || long(add(a.at, b.at, -1)) > MERGE) continue;
        if (now - (merged.get(a.id) ?? -Infinity) > 20) {
          merged.set(a.id, now);
          moments.push({ kind: 'Merge', hero: a.id, target: b.id, at: now });
        }
      }
      moments = moments.filter((m) => now - m.at < 8);
      primed = true;
      return news;
    },
    /** Ours that a camera can fly beside: a flight, or the whole wing when none is in hand. */
    crew(air: AirPicture, flight?: string): Crew[] {
      const list = air.tracks.filter(
        (t) => t.friendly && t.flight && (!flight || t.flight === flight) && actors.has(t.id),
      );
      return list
        .flatMap((t): Crew[] => {
          const body = actors.get(t.id)!,
            stage = body.deck?.stage;
          // In the bay and in the tube there is nothing to see.
          if (stage === 'Standby' || stage === 'Transfer rail' || stage === 'Strike below' || stage === 'Secured')
            return [];
          const deck =
            stage === 'Catapult' ||
            (stage === 'Clear bow' && long(add(body.at, air.carrier.nose, -0.5 * air.carrier.length)) < 110)
              ? 'Launch'
              : // High over the deck she is a dot. Her gear comes out when she is near enough to be looked at.
                (stage === 'Descent' && body.deck!.gear > 0.5) || (stage === 'Lift down' && body.deck!.phase < 0.805)
                ? 'Landing'
                : undefined;
          if (stage === 'Lift down' && !deck) return [];
          const prey = t.target === undefined ? undefined : actors.get(t.target);
          return [{ id: t.id, target: prey && !prey.gone ? prey.id : undefined, deck }];
        })
        .sort((a, b) => Number(b.target !== undefined) - Number(a.target !== undefined));
    },
  };
}
export type Cast = ReturnType<typeof makeCast>;

/** How far apart two of them are on the line between them, for the words on the picture. */
export const between = (a: Pick<Actor, 'at'>, b: Pick<Actor, 'at'>) => long(add(a.at, b.at, -1));
