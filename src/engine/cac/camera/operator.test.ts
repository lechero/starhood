import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../lib/astro/kepler';
import { castOf, exerciseById } from '../../battle-scenarios';
import { practice } from '../../battle-trials';
import { airFilm, airPicture } from '../picture';
import type { AirFilm, AirPicture } from '../types';
import { isRoundKind, makeCast } from './cast';
import { add, dot, long, unit } from './lens';
import { makeOperator, type Look, type Take } from './operator';
import type { CameraId } from './shots';

function fight(id: string) {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return game;
}
type Battle = ReturnType<typeof fight>;
const ten = 1 / 10;
/** Runs the camera over a battle at ten pictures a second. */
function film(
  game: Battle,
  seconds: number,
  each: (take: Take, air: AirPicture, film: AirFilm, now: number) => void,
  over: Partial<Look> = {},
) {
  const operator = makeOperator();
  for (let i = 0; i < seconds * 10; i++) {
    if (i) game.advance(ten);
    const air = airPicture(game),
      shown = airFilm(game);
    const take = operator.look({
      air,
      film: shown,
      now: i * ten,
      dt: i ? ten : 0,
      camera: 'Auto',
      aspect: 1.6,
      calm: false,
      perch: () => undefined,
      bay: () => undefined,
      ...over,
    });
    each(take, air, shown, i * ten);
  }
}
const offAxis = ({ frame: { eye, look } }: Take, at: Vec3) =>
  Math.acos(Math.min(1, dot(unit(add(look, eye, -1)), unit(add(at, eye, -1))))) * (180 / Math.PI);

describe.each(['scramble', 'falcon-screen'])('%s', (id) => {
  it.each(['Auto', 'Beside', 'Gun', 'Target'] as CameraId[])('%s always has a picture of somebody', (camera) => {
    for (const aspect of [1.6, 0.65]) {
      let cuts = 0;
      film(
        fight(id),
        30,
        (take) => {
          const { frame, hero, middle, cut } = take;
          for (const v of [...frame.eye, ...frame.look, ...frame.up, frame.fov]) expect(Number.isFinite(v)).toBe(true);
          if (take.fresh) cuts++;
          if (!middle || take.deck) return;
          // Never inside of her. The gun camera is bolted to her skin.
          if (cut.shot !== 'Gun') {
            expect(long(frame.eye), cut.shot).toBeGreaterThan(0.6 * middle.length);
            expect(offAxis(take, [0, 0, 0]), cut.shot).toBeLessThan(frame.fov);
          }
          expect(hero).toBeDefined();
        },
        { camera, aspect },
      );
      expect(cuts).toBeGreaterThan(0);
      expect(cuts).toBeLessThan(14);
    }
  });
});

it('cuts seldom for somebody who asked for less motion', () => {
  const times: number[] = [];
  film(fight('scramble'), 45, (take, _a, _f, now) => take.fresh && times.push(now), { calm: true });
  for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThan(2);
  expect(times.length).toBeLessThan(9);
});

it('goes to the camera somebody chooses, also while it looks at a wreck', () => {
  const game = fight('scramble'),
    operator = makeOperator();
  let now = 0,
    camera: CameraId = 'Auto',
    wreck = -1;
  for (let i = 0; i < 1200; i++) {
    game.advance(ten);
    now += ten;
    const { cut } = operator.look({
      air: airPicture(game),
      film: airFilm(game),
      now,
      dt: ten,
      camera,
      aspect: 1.6,
      calm: false,
      perch: () => undefined,
      bay: () => undefined,
    });
    if (camera === 'Gun') {
      expect(cut.shot).toBe('Gun');
      break;
    }
    if (cut.shot === 'Wreck') [wreck, camera] = [now, 'Gun'];
  }
  expect(wreck).toBeGreaterThan(0);
});

it('follows a flight from the catapult to the lift', () => {
  const game = fight('scramble');
  game.deck!.launch('eagles', false, 0);
  const shots = new Set<string>();
  film(
    game,
    14,
    ({ cut, hero, deck }) => {
      shots.add(cut.shot);
      if (cut.shot === 'Launch') expect(deck && hero?.deck?.stage).toMatch(/Catapult|Clear bow/);
    },
    { camera: 'Deck' },
  );
  expect(shots).toContain('Launch');
  expect(shots).toContain('Deck');
});

it('knows no more than the air picture does', () => {
  for (const id of ['scramble', 'falcon-screen']) {
    const game = fight(id);
    for (let i = 0; i < 60; i++) {
      game.advance(0.5);
      const air = airPicture(game),
        shown = airFilm(game),
        known = new Map(air.tracks.map((t) => [t.id, t]));
      for (const [body, { length, push, trigger, launcher }] of shown.bodies) {
        const track = known.get(body)!;
        expect(track, `${body} is not on the plot`).toBeDefined();
        if (launcher !== undefined) expect(known.has(launcher) || launcher === air.carrier.id).toBe(true);
        if (track.model !== 'unknown' || track.friendly || isRoundKind(track.kind)) continue;
        // A guess has no size, no flame and no gun of its own.
        expect([20, 200]).toContain(length);
        expect([push, trigger]).toEqual([0, 0]);
      }
      for (const { by } of shown.hits)
        if (by !== undefined)
          expect(known.has(by) || by === air.carrier.id || shown.wrecks.some((w) => w.id === by)).toBe(true);
    }
  }
});

it('gives no name to a contact nobody has told, until somebody does', () => {
  const game = fight('scramble'),
    cast = makeCast(),
    air = airPicture(game),
    film = airFilm(game),
    foe = air.tracks.find((t) => !t.friendly && !isRoundKind(t.kind))!,
    { name, model } = foe;
  foe.model = 'unknown';
  cast.update(air, film, 0, 0);
  expect(cast.actors.get(foe.id)).toMatchObject({ name: 'Unknown', model: 'unknown' });
  foe.model = model === 'unknown' ? 'falcon' : model;
  cast.update(air, film, 1, 1);
  expect(cast.actors.get(foe.id)!.name).toBe(name);
  // A lens does not forget what it has seen.
  foe.model = 'unknown';
  cast.update(air, film, 2, 1);
  expect(cast.actors.get(foe.id)!.name).toBe(name);
});
