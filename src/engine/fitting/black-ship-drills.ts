import type { Vec3 } from '../../lib/astro/kepler';
import { battleOf } from '../../lib/fitting/battle';
import { beamMeets, courseMeets, screen, shareOut, strike, through, unready, whole } from '../../lib/fitting/clash';
import { partById, type Component } from '../../lib/fitting/components';
import { charges, firesHawks } from '../../lib/fitting/black-ship-drills';
import type { DrillId } from '../../lib/fitting/drills';
import type { Loadout } from '../../lib/fitting/hardpoints';
import { partReach } from '../../lib/flight/ranges';
import { random } from '../../lib/world/random';
import { libraryShip, type LibraryId } from '../library';
import type { Body } from './mount';
import { along, salvoPlan, type Light, type Prey, type SalvoPlan, type Shot } from './salvo';

// Drills on the range with something to hit. The rules in lib/fitting settle
// what happens and this shows it: distances and times are for the eye, and the
// words say the true ones. The same ship always has the same drill.

export type Drilled = { plan: SalvoPlan; said: string };

/** Kilometres. The near cruiser sees the beam charge, and nobody has told the far one. */
const NEAR = 30_000,
  FAR = 32_000;
/** From here a hidden cruiser is seen by a scout and gives no lock. As in the ambush of chapter 9, mines
 * have opened her side, and twenty of her turrets still fire. */
const DRAWN = 20_000,
  TURRETS = 20;
const WING = 12,
  FIGHTER = 20;

const only = ({ fit }: Loadout, wanted: (part: Component) => boolean): Loadout => ({
  fit: Object.fromEntries(Object.entries(fit).filter(([, id]) => wanted(partById(id ?? '')!))),
});
/** A ship of the library as a target, broadside on: how large she is beside the one who fires. */
function party(hull: LibraryId, body: Body) {
  const { frame, standard } = libraryShip(hull)!;
  const scale = frame.length / body.length;
  return { hull, frame, standard, battle: battleOf({ frame, standard }, standard), scale, long: 400 * scale };
}
const ends = (plan: Pick<SalvoPlan, 'shots' | 'lights'>, prey: readonly Prey[]) =>
  Math.max(
    ...plan.shots.map((s) => s.start + s.flight),
    ...plan.lights.map((l) => l.start + l.rise + l.fall),
    ...prey.map((p) => p.arrives),
  );
const flash = (at: Vec3, start: number, size: number, color: number, fall = 0.4): Light => ({ at, start, rise: 0.04, fall, size, color }); // prettier-ignore
const km = (n: number) => n.toLocaleString('en-US') + ' km';
const came = (hits: number, of: number) => `${hits || 'none'} of ${of} ${hits === 1 ? 'comes' : 'come'}`;
const STOPPED = 0x9fc4ff;

/** One shot at two cruisers. The near one rises out of its way and the far one behind her takes it. */
function beam(body: Body, loadout: Loadout): Drilled {
  const plan = salvoPlan(body, only(loadout, charges));
  const { frame, battle, scale, long, hull } = party('tbs-drazzan-cruiser', body);
  const [{ from, to, start, flight }] = plan.shots;
  const far = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const way = to.map((v, i) => (v - from[i]) / far) as Vec3;
  const heading = Math.atan2(way[1], way[0]) + Math.PI / 2;
  const first = along(from, way, 240 + 0.5 * long),
    second = along(first, way, 420 + 0.8 * long);
  const gun = partById(Object.values(only(loadout, charges).fit)[0]!)!.effect;
  if (gun.kind !== 'gun') throw new Error('A beam is a gun.');
  // Both have their fields down, because their hangars are open.
  const hurt = plan.shots.reduce((now) => strike(battle, now, gun), unready(whole(battle, frame.length)));
  const meets = beamMeets(frame.length, NEAR, undefined, true),
    dies = beamMeets(frame.length, FAR) === 1 && !hurt.hull;
  const at = start + flight;
  const prey: Prey[] = [
    { hull, scale, heading, from: first, to: [first[0], first[1], first[2] + 0.36 * long], sets: 0.3, arrives: start - 0.02 }, // prettier-ignore
    { hull, scale, heading, from: second, to: second, sets: 0, arrives: 0.01, ...(dies ? { gone: at + 0.3 } : {}) },
  ];
  const beside = (n: number): Vec3 => along(second, [-way[1], way[0], 0], n * long);
  const lights: Light[] = [
    ...plan.lights.filter(({ at }) => at === from || plan.shots.some((s) => s.from === at)),
    flash(second, at, 0.9 * long, 0x7fc4ff, 0.5),
    ...(dies
      ? [
          ...[-0.34, 0.27, -0.12, 0.41].map((n, i) => flash(beside(n), at + 0.1 + 0.09 * i, 0.7 * long, 0xffa367, 0.9)),
          flash(second, at + 0.28, 3 * long, 0xffb070, 2),
          flash(second, at + 0.28, 1.4 * long, 0xff7a3c, 2.6),
          { at: second, start: at + 0.28, rise: 0.1, fall: 2.4, size: 3 * long, color: 0xff9a55, wave: true as const },
        ]
      : []),
  ];
  // A thick blue stream, as the book has it.
  const shots = plan.shots.map((s): Shot => ({ ...s, width: 3 * s.width, to: second, by: s.from.map((v, i) => (v + second[i]) / 2) as Vec3 })); // prettier-ignore
  return {
    plan: { ...plan, shots, lights, drones: [], prey, seconds: ends({ shots, lights }, prey) },
    said:
      `The near cruiser, ${km(NEAR)} off, saw the beam charge and rose out of its way: ` +
      `${Math.round(meets * 100)} in 100 such shots would have met her. The far one, ${km(FAR)} off, had no warning` +
      (dies ? ', and she is gone.' : '. She is hit, and still there.'),
  };
}

/** Every Hawk aboard leaves its door. What becomes of it is up to the drill. */
function hawks(body: Body, loadout: Loadout) {
  const plan = salvoPlan(body, only(loadout, firesHawks));
  return { ...plan, lights: plan.lights.filter(({ at }) => plan.shots.some((s) => s.from === at)) };
}
const past = (from: Vec3, to: Vec3, n: number): Vec3 => to.map((v, i) => v + (v - from[i]) * n) as Vec3;

function shared(body: Body, loadout: Loadout): Drilled {
  const plan = hawks(body, loadout),
    roll = random('range');
  const wing = Array.from({ length: WING }, (_, i) => ({
    at: [470 + 34 * (i % 3), 58 * ((i % 4) - 1.5) + 14 * (i % 3), 46 * (Math.floor(i / 4) - 1) + 24] as Vec3,
    hit: Infinity,
  }));
  const rounds = shareOut(plan.shots.length, WING);
  // The first round of the lucky ones hits, and the others fly on into the dark.
  const kills = rounds.map((n) => through(roll, { rounds: n, stops: 0, metres: FIGHTER }) > 0);
  const lights = [...plan.lights];
  const shots = plan.shots.map((s, i): Shot => {
    const target = wing[i % WING],
      hits = i < WING && kills[i];
    if (!hits) return { ...s, to: past(s.from, along(target.at, [0, i % 2 ? 1 : -1, 0.6], 26), 0.35) };
    target.hit = s.start + s.flight;
    lights.push(flash(target.at, target.hit, 34, s.color));
    return { ...s, to: target.at };
  });
  const down = kills.filter(Boolean).length;
  return {
    plan: { ...plan, shots, lights, drones: wing, seconds: ends({ shots, lights }, []) + 0.6 },
    said:
      `${shots.length} Hawks share ${WING} fighters, and ${down} ${down === 1 ? 'is' : 'are'} shot down. ` +
      'A fighter outturns two Hawks of three. The whole volley at one of them would have brought down one.',
  };
}

/** Rounds that arrive on a hull from where they are, and those that her guns stop on the way. */
function arrive(shots: readonly Shot[], hits: number, on: (i: number) => Vec3, lights: Light[]): Shot[] {
  return shots.map((s, i) => {
    // Those that come through are spread over the volley.
    const lands = Math.floor(((i + 1) * hits) / shots.length) > Math.floor((i * hits) / shots.length);
    const to = lands ? on(i) : past(s.from, on(i), -0.22);
    lights.push(flash(to, s.start + s.flight, lands ? 40 : 12, lands ? s.color : STOPPED, lands ? 0.5 : 0.2));
    return { ...s, to };
  });
}

function course(body: Body, loadout: Loadout): Drilled {
  const plan = hawks(body, loadout),
    { frame, scale, long, hull } = party('tbs-impaler', body);
  const center: Vec3 = [430 + 0.3 * long, 0, 0];
  const rounds = plan.shots.length;
  const met = Math.round(rounds * courseMeets(frame.length, DRAWN)),
    hits = through(random('range'), { rounds: met, stops: TURRETS, metres: frame.length });
  const lights = [...plan.lights];
  const on = (i: number): Vec3 => [center[0] - 0.05 * long, 0.62 * long * ((i + 0.5) / rounds - 0.5), 0];
  // First the line is drawn, and then the Hawk flies along it.
  const flown = arrive(
    plan.shots.map((s): Shot => ({ ...s, start: s.start + 0.9, ease: 1 })),
    hits,
    on,
    lights,
  );
  const lines = flown.filter((_, i) => i % 5 === 2).map((s, i): Shot => ({ ...s, to: on(5 * i + 2), start: 0.1, flight: 0.7, tail: 3, width: 0.4, color: 0x5fb4e0 })); // prettier-ignore
  const shots = [...lines, ...flown];
  const later = lights.map((l) => (plan.lights.includes(l) ? { ...l, start: l.start + 0.9 } : l));
  const prey: Prey[] = [{ hull, scale, heading: Math.PI / 2, from: center, to: center, sets: 0, arrives: 0.01 }];
  return {
    plan: { ...plan, shots, lights: later, drones: [], prey, seconds: ends({ shots, lights: later }, prey) + 0.4 },
    said:
      `Nobody can lock on to a black cruiser ${km(DRAWN)} off, so the Hawks fly a drawn line. Mines have silenced most ` +
      `of her, and ${TURRETS} turrets still fire: ${came(hits, rounds)} through. A fighter would have slipped past them all.`,
  };
}

function sleeper(body: Body, loadout: Loadout): Drilled {
  const plan = hawks(body, loadout),
    { frame, standard, scale, long, hull } = party('tbs-drazzan-destroyer', body);
  const rounds = plan.shots.length,
    side: Vec3 = [-1, 0, 0];
  const volley = (beside: boolean) =>
    through(random('range'), { rounds, stops: screen(frame, standard, side, beside), metres: frame.length });
  const hits = volley(true),
    seen = volley(false);
  const x = 520 + 0.2 * long;
  const prey: Prey = { hull, scale, heading: Math.PI / 2, from: [x, -1.6 * long, 0], to: [x, 0, 0], sets: 1.2, arrives: 5 }; // prettier-ignore
  const WAKES = 4.7;
  const lights = [...plan.lights];
  const afloat = plan.shots.map((s, i): Shot => {
    const at: Vec3 = [
      x - 0.2 * long - 60 - 34 * (i % 3),
      0.7 * long * ((i + 0.5) / rounds - 0.5),
      22 * ((i % 5) - 2) + 10 * (i % 2),
    ];
    // It drifts without a light and warms up as she comes near.
    lights.push({ at, start: s.start + 1.7, rise: WAKES - s.start - 1.7, fall: 0.15, size: 7, color: 0x6d8aa0 });
    return { ...s, to: at, ease: 0.8, tail: 0.1 };
  });
  const woken = afloat.map((s, i): Shot => {
    const from = s.to;
    return { ...s, from, by: along(from, [1, 0, 0], 20), start: WAKES + 0.012 * i, flight: 0.45, ease: 1.9, tail: 0.3 };
  });
  const struck = arrive(woken, hits, (i) => [x - 0.04 * long, 0.62 * long * ((i + 0.5) / rounds - 0.5), 0], lights);
  const shots = [...afloat, ...struck];
  return {
    plan: { ...plan, shots, lights, drones: [], prey: [prey], seconds: ends({ shots, lights }, [prey]) + 0.4 },
    said:
      `${rounds} Hawks float cold until a destroyer passes within ${km(partReach.mine)}. Each of her turrets fires ` +
      `once, and ${came(hits, rounds)} through. Fired from afar it would have been ${seen || 'none'}.`,
  };
}

const plans: Record<Exclude<DrillId, 'all'>, (body: Body, loadout: Loadout) => Drilled> = {
  beam,
  shared,
  course,
  sleeper,
};
export const drill = (id: Exclude<DrillId, 'all'>, body: Body, loadout: Loadout) => plans[id](body, loadout);
