import type { CameraId, ShotId } from './shots';

// Who is in the picture, from where, and for how long. Auto cuts to what
// matters next and stays long enough for somebody to understand it. All of it is
// counted in seconds of the person who looks: the clock of the battle can run
// sixty times as fast, and nobody wants sixty cuts.

/** One of ours that a camera can fly beside. */
export type Crew = {
  id: number;
  /** Whom she is after, if that one is on our plot. */
  target?: number;
  /** What the deck does with her. */
  deck?: 'Launch' | 'Landing';
};
export type Moment = {
  kind: 'Kill' | 'Loss' | 'Missile' | 'Merge' | 'Struck';
  hero: number;
  target?: number;
  /** When it happened, in the seconds of whoever looks. */
  at: number;
};
export type Cut = {
  shot: ShotId;
  hero: number;
  target?: number;
  since: number;
  /** The moment it is for, or none when it only shows how things are. */
  why?: Moment['kind'] | 'Launch' | 'Landing';
  /** Which step of the round comes next. */
  turn: number;
  /** The camera that was chosen at the time. */
  by: CameraId;
};
export type Scene = {
  camera: CameraId;
  crew: readonly Crew[];
  moments: readonly Moment[];
  /** Somebody asked for less motion. */
  calm: boolean;
};

/** Seconds a cut stays at least, seconds before something great may break in, and seconds of a quiet picture. */
export const holds = { least: 3.4, great: 1.5, quiet: 8 };
export const calmHolds = { least: 8, great: 4, quiet: 20 };
/** How long each moment is worth looking at, and what it is worth. */
const worth = {
  Kill: { shot: 'Gun', for: 3.6, weight: 4 },
  Loss: { shot: 'Wreck', for: 3.2, weight: 5 },
  // A bay needs its time to open, and nobody wants to miss what comes out of it.
  Missile: { shot: 'Bay', for: 6.4, weight: 6 },
  Struck: { shot: 'Lead', for: 2.4, weight: 1 },
  Merge: { shot: 'Target', for: 5, weight: 2 },
} as const satisfies Record<Moment['kind'], { shot: ShotId; for: number; weight: number }>;
const great = 4;

const round: readonly ShotId[] = ['Beside', 'Gun', 'Lead', 'Target'];
const alone: readonly ShotId[] = ['Beside', 'Lead'];

type Next = Omit<Cut, 'since' | 'turn' | 'by'>;
const same = (a: Cut, b: Next) => a.shot === b.shot && a.hero === b.hero && a.target === b.target;

/** The craft to stay with: the one in the picture while she flies, and then the next of her flight. */
function inHand(crew: readonly Crew[], cut?: Cut) {
  return (
    crew.find((c) => c.id === cut?.hero) ??
    crew.find((c) => c.target !== undefined && !c.deck) ??
    crew.find((c) => !c.deck) ??
    crew[0]
  );
}

/** What the picture shows now. Gives back the very same cut while nothing changes. */
export function direct(now: number, { camera, crew, moments, calm }: Scene, cut?: Cut): Cut {
  const hold = calm ? calmHolds : holds;
  const age = cut ? now - cut.since : Infinity;
  const to = (next: Next, turn = cut?.turn ?? 0): Cut =>
    cut && same(cut, next)
      ? cut.why === next.why && cut.by === camera
        ? cut
        : { ...cut, why: next.why, by: camera }
      : { ...next, since: now, turn, by: camera };
  const hero = inHand(crew, cut);

  // Whoever was in the picture is gone. Stay with what is left of her for a moment, but not when another camera is asked for.
  const left = cut?.why === 'Loss' && cut.by !== camera && !!hero;
  const loss = !left && moments.find((m) => m.kind === 'Loss' && m.hero === cut?.hero && now - m.at < worth.Loss.for);
  if (loss && camera !== 'Deck')
    // For somebody who asked for less motion that is no cut, unless the camera was bolted to her.
    return calm && cut && cut.shot !== 'Gun' && cut.shot !== 'Target' && cut.shot !== 'Bay'
      ? cut.why === 'Loss' && cut.by === camera
        ? cut
        : { ...cut, target: undefined, why: 'Loss', by: camera }
      : to({ shot: 'Wreck', hero: loss.hero, why: 'Loss' });
  if (!hero) return to({ shot: 'Deck', hero: 0 });

  if (camera === 'Deck') {
    const busy = crew.find((c) => c.id === cut?.hero && c.deck) ?? crew.find((c) => c.deck);
    return busy ? to({ shot: busy.deck!, hero: busy.id, why: busy.deck }) : to({ shot: 'Deck', hero: hero.id });
  }
  // On the catapult and on the lift there is one place to see her from.
  if (camera !== 'Auto') {
    if (hero.deck) return to({ shot: hero.deck, hero: hero.id, why: hero.deck });
    // A kill keeps its target in the picture until the fire is out.
    const kept = moments.find(
      (m) => m.kind === 'Kill' && m.hero === hero.id && m.target === cut?.target && now - m.at < worth.Kill.for,
    );
    const target = kept?.target ?? hero.target;
    // Beside her it only turns its head when she goes after the next one.
    if (camera === 'Beside' && cut?.shot === 'Beside' && cut.hero === hero.id && target !== undefined && !cut.why)
      return cut.target === target && cut.by === camera ? cut : { ...cut, target, by: camera };
    return to({ shot: camera === 'Target' && target === undefined ? 'Beside' : camera, hero: hero.id, target });
  }

  // ── Auto ──
  const present = new Set(crew.map((c) => c.id));
  let best: Moment | undefined;
  for (const m of moments) {
    const { for: lasts } = worth[m.kind];
    if (now - m.at > lasts || (m.kind !== 'Loss' && !present.has(m.hero))) continue;
    // A scratch is not worth a cut to somebody who wants few.
    if (calm && m.kind === 'Struck') continue;
    // Of two alike, the one that is in the picture already, or else the newer.
    const value = (one: Moment) =>
      worth[one.kind].weight +
      (one.hero === cut?.hero && one.target === cut?.target ? 0.5 : 0) +
      (1e-3 * one.at) / (now + 1);
    if (!best || value(m) > value(best)) best = m;
  }
  if (best) {
    const { shot, weight } = worth[best.kind];
    const next = { shot, hero: best.hero, target: best.target, why: best.kind };
    const mine = cut?.why && cut.why in worth ? worth[cut.why as Moment['kind']] : undefined;
    // A moment that is being watched is watched to its end.
    const watching = mine && age < mine.for && mine.weight >= weight;
    if (cut && same(cut, next)) return to(next);
    if (!watching && age >= (weight >= great ? hold.great : hold.least)) return to(next);
  } else {
    const busy = crew.find((c) => c.id === cut?.hero && c.deck) ?? crew.find((c) => c.deck);
    if (busy && (busy.id === cut?.hero || age >= hold.least))
      return to({ shot: busy.deck!, hero: busy.id, why: busy.deck });
  }

  const gone = !cut || !present.has(cut.hero);
  const ends = gone ? 0 : cut.why ? Math.max(hold.least, worth[cut.why as Moment['kind']]?.for ?? 0) : hold.quiet;
  if (cut && age < ends && !(cut.why && (cut.why === 'Launch' || cut.why === 'Landing') && !hero.deck)) {
    // Her prey changes under a camera that only looks at her.
    if (cut.why || cut.target === hero.target || hero.target === undefined) return cut;
    if (cut.shot === 'Beside' || cut.shot === 'Lead') return { ...cut, target: hero.target };
    if (age < hold.least) return cut;
  }
  // Once round all the places, and then the next of the flight.
  const turn = (cut?.turn ?? -1) + 1;
  const flying = crew.filter((c) => !c.deck);
  const pool = flying.length ? flying : crew;
  const after =
    pool[
      (Math.max(
        0,
        pool.findIndex((c) => c.id === hero.id),
      ) +
        1) %
        pool.length
    ];
  const next = !gone && turn % round.length === 0 && turn ? after : hero;
  const steps = next.target === undefined ? alone : round;
  let shot = steps[turn % steps.length];
  if (cut && cut.shot === shot && cut.hero === next.id) shot = steps[(turn + 1) % steps.length];
  return to({ shot, hero: next.id, target: next.target }, turn);
}
