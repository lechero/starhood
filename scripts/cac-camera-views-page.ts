// The half of scripts/cac-camera-views.ts that runs in the browser.
import { castOf, exerciseById } from '../src/engine/battle-scenarios';
import { practice } from '../src/engine/battle-trials';
import { airFilm, airPicture } from '../src/engine/cac/picture';
import { flightCamera } from '../src/engine/cac/camera/scene';
import type { CameraId } from '../src/engine/cac/camera/shots';
import type { AirFilm, AirPicture } from '../src/engine/cac/types';
import { craftPlans } from '../src/engine/craft/plans';

const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
const jpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done) => {
    canvas.toBlob((blob) => done(blob!), 'image/jpeg', 0.88);
  });
const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
export type Ask = {
  exercise: string;
  cameras: CameraId[];
  from: number;
  every: number;
  count: number;
  flight?: string;
  launch?: string;
  recall?: number;
  missile?: number;
  flares?: number;
  craft?: string;
  guess?: number;
  size: [number, number];
  columns: number;
  phone: boolean;
  calm: boolean;
  speed: number;
};
/** What the battle does not do by itself yet: a missile from a bay, flares, and another hull. */
function stage(ask: Ask) {
  let by: number | undefined,
    away = 0;
  return (air: AirPicture, film: AirFilm, t: number) => {
    const ours = air.tracks.filter((a) => a.friendly && a.flight);
    // A contact that nobody can tell yet: somewhere within so many kilometres of where she is thought to be.
    if (ask.guess !== undefined)
      for (const a of air.tracks.filter((a) => !a.friendly)) {
        Object.assign(a, { model: 'unknown', error: ask.guess * 1000, stage: 'Track' });
        Object.assign(film.bodies.get(a.id) ?? {}, { push: 0, trigger: 0, way: undefined });
      }
    if (ask.craft)
      for (const a of ours) {
        a.model = ask.craft as 'falcon';
        film.bodies.get(a.id)!.length = craftPlans[ask.craft as 'falcon'].metres;
      }
    const from = ours.find((a) => a.id === by) ?? ours.find((a) => a.target !== undefined);
    if (from && ask.flares !== undefined) film.bodies.get(from.id)!.flares = Number(t >= ask.flares);
    const prey = air.tracks.find((a) => a.id === from?.target);
    if (ask.missile === undefined || t < ask.missile || !from || !prey) return;
    by = from.id;
    const age = t - ask.missile;
    away = 260 * age ** 2;
    const line = prey.at.map((v, i) => v - from.at[i]),
      whole = Math.hypot(...line),
      nose = line.map((v) => v / whole) as [number, number, number];
    if (away > whole) return;
    air.tracks.push({
      ...from,
      id: 9001,
      name: 'M90',
      model: 'Missiles',
      kind: 'Missile',
      flight: undefined,
      target: prey.id,
      at: from.at.map((v, i) => v + nose[i] * away) as typeof from.at,
      nose,
    });
    film.bodies.set(9001, { length: 6, push: 1, trigger: 0, launcher: by });
  };
}
/** Seconds of the camera between two looks at the fight. */
const STEP = 1 / 20;

export async function take(ask: Ask) {
  const { size, columns, count, every, from, phone, calm, speed } = ask,
    [wide, high] = size;
  try {
    for (const camera of ask.cameras) {
      const exercise = exerciseById(ask.exercise)!,
        { game } = practice(exercise.location);
      game.scenario = castOf(exercise);
      game.assemble();
      game.engage(exercise.start, 3);
      if (ask.launch) game.deck!.launch(ask.launch as 'eagles', false, 0);
      const canvas = document.createElement('canvas'),
        film = flightCamera(canvas, () => {}, { phone, here: true, keep: true });
      film.resize(wide, high);
      const extra = stage(ask);
      const draw = (dt: number, t = 0) => {
        const air = airPicture(game),
          more = airFilm(game);
        extra(air, more, t);
        return film.draw({ air, film: more, camera, flight: ask.flight, dt, calm });
      };
      // Every hull first, so that the sheet shows the fight and not the wait.
      const began = performance.now();
      for (let i = 0; i < 400; i++) {
        const { ready } = draw(0);
        await rest(20);
        if (i > 3 && ready && !film.waiting) break;
      }
      const waited = performance.now() - began;
      const sheet = document.createElement('canvas');
      [sheet.width, sheet.height] = [wide * columns, high * Math.ceil(count / columns)];
      const pen = sheet.getContext('2d')!;
      let slowest = 0,
        next = from,
        n = 0,
        called = false;
      const dark: string[] = [];
      for (let t = 0; n < count; t += STEP) {
        if (ask.recall !== undefined && !called && t * speed >= ask.recall) {
          called = true;
          game.deck!.recall(game.units.filter((u) => u.friendly && u.kind === 'Fighter'));
        }
        if (t + 1e-9 < next && next - t > 6) {
          game.advance(STEP * speed);
          continue;
        }
        const start = performance.now();
        const { take: shot, labels } = draw(STEP, t);
        slowest = Math.max(slowest, performance.now() - start);
        // Hulls are finished between two pictures.
        if (film.waiting || n % 2 === 0) await rest(0);
        if (t + 1e-9 >= next) {
          const left = (n % columns) * wide,
            top = Math.floor(n / columns) * high;
          pen.drawImage(film.renderer.domElement, left, top, wide, high);
          const { data } = pen.getImageData(left, top, wide, high);
          let sum = 0;
          for (let i = 0; i < data.length; i += 64) sum += data[i] + data[i + 1] + data[i + 2];
          if (sum / (data.length / 64) < 9) dark.push(`${t.toFixed(1)} s ${shot.cut.shot}`);
          pen.font = '11px system-ui';
          for (const l of labels) {
            pen.fillStyle = l.kind === 'ours' ? '#9fd4ff' : '#ffb09a';
            pen.fillText(
              `${l.name} ${(l.metres / 1000).toFixed(1)} km${l.short ? '*' : ''}`,
              left + l.words.from,
              top + l.words.top + 11,
            );
          }
          pen.fillStyle = '#fff';
          pen.font = '13px system-ui';
          pen.fillText(
            `${(t * speed).toFixed(1)} s · ${shot.cut.shot}${shot.cut.why ? ' (' + shot.cut.why + ')' : ''} · ${shot.hero?.name ?? 'the ship'}${shot.target ? ' → ' + shot.target.name : ''}`,
            left + 8,
            top + 18,
          );
          pen.strokeStyle = '#000';
          pen.strokeRect(left, top, wide, high);
          n++;
          next += every;
        }
        game.advance(STEP * speed);
      }
      const name = [
        ask.exercise,
        ask.craft,
        ask.launch && 'deck',
        ask.missile !== undefined && 'missile',
        camera,
        phone && 'phone',
        calm && 'calm',
        `${wide}x${high}`,
      ]
        .filter(Boolean)
        .join('-');
      await post(`name=${name}.jpg`, await jpeg(sheet));
      const { triangles, calls, geometries, textures, programs } = film.load;
      await post(
        'said=1',
        `${camera}: hulls after ${(waited / 1000).toFixed(1)} s, slowest picture ${slowest.toFixed(0)} ms, ${calls} calls, ${triangles} triangles in the last one, ${geometries} geometries, ${textures} textures, ${programs} programs${dark.length ? '. Dark: ' + dark.join(', ') : ''}`,
      );
      film.dispose();
    }
    await post('done=1', '');
  } catch (error) {
    await post('done=1', String((error as Error).stack ?? error));
  }
}
addEventListener('unhandledrejection', (e) => void post('done=1', String(e.reason?.stack ?? e.reason)));
addEventListener('error', (e) => void post('done=1', e.message));
