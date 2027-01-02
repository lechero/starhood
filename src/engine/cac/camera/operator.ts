import type { Vec3 } from '../../../lib/astro/kepler';
import type { AirFilm, AirPicture } from '../types';
import { berthsOf } from './berths';
import { headOf, makeCast, noseOf, type Actor, type Cast, type News } from './cast';
import { direct, type Cut } from './director';
import { aboutDeck, add, clamp, dot, lensFor, long, placeOf, scale, shortened, SIGHT, unit, type Lens } from './lens';
import {
  choose,
  deckFrame,
  draws,
  gunFrame,
  landingFrame,
  launchFrame,
  lenses,
  spoiled,
  targetFrame,
  bayShot,
  worth,
  type Ball,
  type CameraId,
  type Frame,
  type Perch,
  type Setting,
  type ShotId,
  type Stand,
} from './shots';

// The one behind the camera. From the air picture it makes one picture: who is
// in the middle, where everybody is drawn round her, and where the eye stands.
// The scene only has to draw it.

export type Look = {
  air: AirPicture;
  film: AirFilm;
  /** Seconds of whoever looks, and how many have gone by. They stand still with the clock of the battle. */
  now: number;
  dt: number;
  camera: CameraId;
  /** The flight in hand. Without one, the whole wing. */
  flight?: string;
  /** Whom the controller has marked. */
  mark?: number;
  aspect: number;
  /** Less motion: no drift, no shaking and few cuts. */
  calm: boolean;
  perch: (a: Actor) => Perch | undefined;
  bay: (a: Actor) => { at: Vec3; out: Vec3 } | undefined;
};
export type Take = {
  cut: Cut;
  /** The first picture after a cut. */
  fresh: boolean;
  news: News;
  frame: Frame;
  hero?: Actor;
  target?: Actor;
  /** Who stands at the middle of the picture. */
  middle?: Actor;
  /** Where the carrier is drawn. */
  carrier: Vec3;
  /** Where a place is drawn that is so many metres from the carrier. */
  spot: (at: Vec3, length?: number) => Vec3;
  seat: (a: Actor) => Vec3;
  /** How large she is drawn: one, and less for what would stand beyond the end of the stage. */
  sizeOf: (a: Actor) => number;
  /** Metres from whoever is in the middle, and whether she was brought nearer. */
  away: (a: Pick<Actor, 'at' | 'length'>) => { metres: number; short: boolean };
  /** Not in the picture at all: below deck, or on the other side of the world. */
  out: (a: Actor) => boolean;
  /** The picture is of the ship, where everything has its true place. */
  deck: boolean;
};

const nobody: Vec3 = [0, 0, 0];
const below = new Set(['Standby', 'Strike below', 'Secured']);

export function makeOperator(cast: Cast = makeCast()) {
  const used = new Map<ShotId, Stand>();
  let cut: Cut | undefined,
    stand: Stand | undefined,
    held: Frame | undefined,
    left: Vec3 = nobody;
  /** When the place was taken, and the way she was to fly then. */
  let taken = { at: 0, nose: nobody };

  return {
    cast,
    look({ air, film, now, dt, camera, flight, mark, aspect, calm, perch, bay }: Look): Take {
      const news = cast.update(air, film, now, dt, calm);
      const { actors } = cast;
      let crew = cast.crew(air, flight);
      // A flight that is gone leaves the camera to the rest of the wing, and so does one that is still below.
      if (!crew.length && flight) crew = cast.crew(air);
      if (mark !== undefined && actors.has(mark) && !actors.get(mark)!.friendly)
        crew = crew.map((c) => (c.target === undefined && !c.deck ? { ...c, target: mark } : c));
      const next = direct(now, { camera, crew, moments: cast.moments, calm }, cut);
      const fresh = next.since !== cut?.since || next.shot !== cut?.shot || next.hero !== cut?.hero;
      // What was only on for a moment was not seen.
      if (fresh && cut && stand && now - cut.since > 1.5) used.set(cut.shot, stand);
      cut = next;

      const hero = actors.get(cut.hero),
        target = cut.target === undefined ? undefined : actors.get(cut.target);
      const deck = cut.shot === 'Launch' || cut.shot === 'Landing' || cut.shot === 'Deck' || !hero;
      const ship = air.carrier;
      const middle = cut.shot === 'Target' && target ? target : deck && cut.shot === 'Deck' ? undefined : hero;
      // Whoever has gone for good leaves the camera looking at the place.
      const anchor: Vec3 = middle ? middle.at : deck ? nobody : left;
      left = anchor;

      const base = lenses[cut.shot],
        lens: Lens = deck ? base : aboutDeck(base, long(anchor), ship.length);
      const spot = (at: Vec3, length = 20): Vec3 => {
        const way = add(at, anchor, -1),
          far = long(way);
        return far < 1e-6 ? nobody : scale(way, placeOf(lens, far, length).metres / far);
      };
      const seats = new Map<number, Vec3>();
      const seat = (a: Actor) => {
        let place = seats.get(a.id);
        if (!place) seats.set(a.id, (place = spot(a.at, a.kind === 'Ship' ? a.length : 20)));
        return place;
      };
      const sizeOf = (a: Actor) => (a.kind === 'Ship' ? placeOf(lens, long(add(a.at, anchor, -1)), a.length).size : 1);
      const carrier = spot(nobody, ship.length);

      const nose = middle ? noseOf(middle) : ship.nose,
        length = middle?.length ?? ship.length;
      const others: Ball[] = [];
      for (const a of actors.values())
        if (
          a !== middle &&
          !(a.gone !== undefined && now - a.gone > 0.5) &&
          a !== (cut.shot === 'Target' ? hero : undefined)
        )
          others.push({ at: seat(a), radius: a.length * sizeOf(a) * (a.kind === 'Ship' ? 0.42 : 0.6) });
      // The ship is long and not very wide: a row of balls along her keel.
      if (!deck)
        for (let i = -3; i <= 3; i++)
          others.push({ at: add(carrier, ship.nose, i * 0.145 * ship.length), radius: 0.085 * ship.length });
      const setting: Setting = {
        nose,
        head: middle ? headOf(middle) : [0, 0, 1],
        length,
        target: target && target !== middle ? seat(target) : undefined,
        targetLength: target?.length,
        sun: film.sky.sun,
        worlds: film.sky.worlds.map(({ at, radius }) => {
          const way = add(at, anchor, -1);
          return { way: unit(way), half: Math.asin(clamp(radius / Math.max(radius, long(way)))) };
        }),
        others,
        aspect,
        seconds: calm ? 0 : now - cut.since,
      };

      const berths = berthsOf(ship.model, ship.length),
        home = (frame: Frame): Frame => ({
          ...frame,
          eye: add(frame.eye, anchor, -1),
          look: add(frame.look, anchor, -1),
        });
      const make = (place: Stand, scene = setting): Frame => {
        switch (cut!.shot) {
          case 'Target':
            return targetFrame(scene, place, hero ? seat(hero) : scale(nose, 100));
          case 'Bay':
            return bayShot(scene, place, (hero && bay(hero)) ?? { at: nobody, out: [0, 0, -1] });
          case 'Gun': {
            const sits = hero && perch(hero);
            return gunFrame(scene, sits ?? { x: 0.52 * length, z: 0.1 * length, tip: 0 });
          }
          case 'Launch':
            return home(launchFrame(berths, place, anchor, length, aspect));
          case 'Landing':
            return home(landingFrame(berths, place, anchor, length, aspect));
          case 'Deck':
            return deckFrame(scene, place);
          default:
            return draws[cut!.shot](scene, place);
        }
      };
      // A place is chosen for the way she will fly, and not for the half of a turn she is in.
      const soon: Setting = { ...setting, nose: middle?.heading ?? nose },
        from = (place: Stand) => make(place, soon);
      if (fresh || !stand) {
        // Auto shows something new each time. A camera that was asked for stays where it is good.
        stand = choose(cut.shot, from, soon, camera === 'Auto' ? { last: used.get(cut.shot) } : { before: stand });
        held = undefined;
        taken = { at: now, nose: soon.nose };
      } else if (
        (cut.shot === 'Beside' || cut.shot === 'Lead') &&
        dot(taken.nose, soon.nose) < 0.87 &&
        (now - taken.at < 0.6 || now - taken.at > (calm ? 14 : 5))
      ) {
        // She has gone another way, and what was behind her is not there any more.
        const other = choose(cut.shot, from, soon, { before: stand });
        if (other !== stand && worth(from(other), soon) > worth(from(stand), soon) + 0.4) {
          stand = other;
          held = undefined;
        }
        taken = { at: now, nose: soon.nose };
      } else if (!deck && cut.shot !== 'Gun' && now - cut.since > 1.2 && spoiled(make(stand), setting)) {
        // Somebody is in the way. Another place is better than her wing, and no place is worth two jumps.
        const other = choose(cut.shot, from, soon, { before: stand });
        if (!spoiled(make(other), setting)) {
          stand = other;
          held = undefined;
        }
      }
      let frame = make(stand);
      // A head of weight: it follows a turn and does not jump with it.
      if (held && !deck) {
        const k = 1 - Math.exp(-dt * (cut.shot === 'Gun' ? 9 : 3.4)),
          glide = (from: Vec3, to: Vec3): Vec3 => add(from, add(to, from, -1), k);
        // The gun camera is bolted to her.
        frame = {
          eye: cut.shot === 'Gun' ? frame.eye : glide(held.eye, frame.eye),
          look: glide(held.look, frame.look),
          up: unit(glide(held.up, frame.up)),
          fov: held.fov + (frame.fov - held.fov) * k,
        };
        // Never through her: a turn swings the eye round her and not across.
        const far = long(frame.eye),
          least = 0.72 * long(make(stand).eye);
        if (cut.shot !== 'Gun' && far < least) frame.eye = scale(frame.eye, least / Math.max(1e-6, far));
      }
      held = frame;

      return {
        cut,
        fresh,
        news,
        frame,
        hero,
        target,
        middle,
        carrier,
        spot,
        seat,
        sizeOf,
        away: (a) => {
          const metres = long(add(a.at, anchor, -1));
          return { metres, short: shortened(lensFor(lens, a.length), metres) };
        },
        out: (a) =>
          (a !== middle && a !== target && a !== hero && long(add(a.at, anchor, -1)) > SIGHT) ||
          (!!a.deck && below.has(a.deck.stage) && a !== hero),
        deck,
      };
    },
  };
}
export type Operator = ReturnType<typeof makeOperator>;
