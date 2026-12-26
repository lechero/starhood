import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { HELM_BURN_RATE } from '../lib/flight/hand-helm';
import { Propagator } from '../lib/flight/propagator';
import { burnTime, countdown, swingCard, type SwingPicture } from './helm-swing';
import { ShipSession } from './ship-session';

// Aurora adrift off the yard, on a deck that draws sixty frames a second.
function deck(rate = 1000) {
  let ms = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => ms);
  // Every step of a flight ahead takes a twentieth of a ms, and nothing else any.
  let session!: ShipSession;
  const step = Propagator.prototype.step;
  const steps = vi.spyOn(Propagator.prototype, 'step').mockImplementation(function (this: Propagator, ...given) {
    if (this !== session?.ship.gravity) ms += 0.05;
    return step.apply(this, given);
  });
  onTestFinished(() => {
    clock.mockRestore();
    steps.mockRestore();
  });
  session = new ShipSession(() => {}, J2000);
  session.castOff();
  session.ship.clock.rate = rate;
  let frames = 0;
  const took: number[] = [];
  const frame = () => {
    ms = Math.max(ms, ++frames * (1000 / 60));
    const from = ms;
    session.advance(1 / 60);
    const ink = session.helmInk();
    const picture = session.swing();
    took.push(ms - from);
    return { picture, ink };
  };
  /** Frames until something is so. */
  const until = (done: (picture: SwingPicture) => boolean, most = 6000) => {
    for (let n = 0; n < most; n++) {
      const { picture, ink } = frame();
      if (picture && done(picture)) return { picture, ink, frames: n + 1 };
    }
    const { picture } = frame();
    throw new Error('Never came: ' + picture?.phase + ' ' + JSON.stringify({ ...picture, plan: undefined }));
  };
  /** Up to a moment in strides, where the frames between tell nothing new. */
  const skip = (elapsed: number, stride: number) => {
    const { ship } = session;
    while (ship.clock.elapsed < elapsed) {
      ship.clock.elapsed = Math.min(elapsed, ship.clock.elapsed + stride);
      ship.sync();
    }
  };
  const card = () => swingCard(session.swing()!, session.ship.state.elapsed);
  return { session, frame, until, skip, card, took };
}
const settled = (picture: SwingPicture) => picture.phase === 'plan' && !picture.seeking;

describe('a slingshot from the helm', () => {
  it('is planned while the deck runs, with no frame held up, and drawn on the chart', () => {
    const { session, until, card, took } = deck(1);
    expect(session.swing()).toBeUndefined();
    session.planSwing({ world: 'moon', side: 'behind', altitude: 10_000 });
    expect(session.swing()).toMatchObject({ phase: 'seek', seeking: true });
    const { picture, ink, frames } = until(settled);
    // A second or two of it, a few ms at a time.
    expect(frames).toBeLessThan(240);
    expect(Math.max(...took.slice(1))).toBeLessThan(3.6);
    expect(picture.plan).toMatchObject({ kind: 'depart', reached: true, lap: 0 });
    expect(ink!.plan).toMatchObject({ host: 'earth', flown: false, burn: { text: expect.stringMatching(/^Burn in \d/) } });
    expect(ink!.plan!.ahead.legs[0]).toMatchObject({ name: 'Moon', flyby: expect.anything() });
    expect(session.swingReach()).toBeGreaterThan(300_000);
    expect(card()).toMatchObject({
      side: 'behind',
      altitude: 10_000,
      leave: { lap: 0, text: expect.stringMatching(/^in [\d.]+ (h|min)$/) },
      burn: { text: '3 min 35 s' },
      pass: { text: expect.stringMatching(/^Passes at [\d,]+ km in \d\.\d d$/), detail: expect.stringMatching(/^turns \d\d° · gains 0\.\d\d km\/s$/), tone: 'gain' },
      go: '2.11 km/s',
      note: undefined,
    });
    // Close up, that world goes to the right and she passes left of it.
    const { points, low, radius, reach } = card().pass!.close!;
    expect(points.length).toBeGreaterThan(8);
    expect(Math.hypot(...low)).toBeCloseTo(radius + picture.plan!.pass.altitude, -3);
    expect(low[0]).toBeLessThan(0);
    expect(reach).toBeGreaterThan(Math.hypot(...low));
  });

  it('is worked out with the clock held too, and leaves her where she is', () => {
    const { session, until } = deck();
    session.ship.clock.paused = true;
    const before = structuredClone(session.ship.state);
    session.planSwing({ altitude: 20_000, side: 'ahead' });
    const { picture } = until(settled);
    expect(picture.plan!.pass.gain).toBeLessThan(0);
    expect(session.ship.state).toEqual(before);
  });

  it('comes down to the burn, counts it out, and brings her to the pass', () => {
    const { session, frame, until, skip, card } = deck();
    const { ship } = session;
    session.planSwing({ altitude: 10_000 });
    const { plan } = until(settled).picture;
    session.flySwing(true);
    expect(frame().picture!.phase).toBe('wait');
    expect(card().flight).toMatchObject({ tone: 'wait', head: expect.stringMatching(/^1:\d\d:\d\d$/), what: 'Prograde · Full · 3 min 35 s' });
    // At a thousand times the clock slows of itself, so the burn is not flown by:
    // however far off it is, six seconds of it are left.
    const far = frame().picture!;
    expect(session.effectiveRate).toBeLessThan(ship.clock.rate);
    expect(session.effectiveRate).toBeCloseTo(far.toStart / 6, -1);
    skip(plan!.start - 60, 40);
    const near = until((it) => it.toStart <= 30);
    expect(near.picture.toStart).toBeGreaterThan(25);
    expect(session.effectiveRate).toBeCloseTo(HELM_BURN_RATE, 0);
    until((it) => it.toStart <= 0.2);
    expect(session.burn(plan!.burn)).toBeUndefined();
    until((it) => it.lit);
    expect(session.effectiveRate).toBeCloseTo(HELM_BURN_RATE, 0);
    skip(plan!.start + plan!.seconds - 100, 1);
    const lit = until((it) => it.lit && it.left < 90);
    expect(lit.picture.phase).toBe('burn');
    // Held to the cut the dotted line is the course of the plan.
    expect(lit.ink!.whatIf!.note).toMatch(/^held to the cut · /);
    expect(Math.abs(lit.picture.off!)).toBeLessThan(2500);
    expect(card().flight).toMatchObject({ head: expect.stringMatching(/^Cut in \d+ s$/), offTone: expect.any(String) });
    // The last of it goes by slowly enough for a hand.
    skip(ship.clock.elapsed + lit.picture.left - 6, 1);
    const last = until((it) => it.left < 2);
    expect(session.effectiveRate).toBeLessThan(1.6);
    expect(last.picture.done).toBeGreaterThan(0.98);
    until((it) => it.left <= 0);
    expect(card().flight).toMatchObject({ tone: 'now', head: 'Cut the drive' });
    session.burn();
    // Let go of within a frame or two of it she is near the plan. What is left is a touch.
    let rounds = 0;
    for (; rounds < 5; rounds++) {
      const { picture } = until((it) => !it.seeking && (it.phase === 'set' || it.phase === 'touch'));
      if (picture.phase === 'set') break;
      expect(picture.plan!.deltaV).toBeLessThan(0.1);
      expect(card().flight).toMatchObject({ tone: 'off', head: 'Touch it up' });
      // There is time to give it, however fast the clock was set.
      expect(session.effectiveRate).toBeLessThan((picture.plan!.pass.elapsed - ship.state.elapsed) / 50);
      expect(session.burn(picture.plan!.burn)).toBeUndefined();
      until((it) => it.phase !== 'burn' || it.left <= 0);
      session.burn();
    }
    expect(rounds).toBeLessThan(5);
    const set = frame().picture!;
    expect(Math.abs(set.off!)).toBeLessThan(set.slack);
    expect(set.real!.gain).toBeGreaterThan(0.3);
    expect(card().flight).toMatchObject({ tone: 'good', offTone: 'good' });
    ship.clock.rate = 20_000;
    const { elapsed } = set.real!;
    skip(elapsed - 1200, 300);
    const past = until((it) => it.phase === 'past');
    expect(past.picture.real!.gain).toBeGreaterThan(0.3);
    expect(card().flight!.head).toBe('Swung past the Moon');
    // The clock came down to the pass, and picks up again behind it.
    expect(session.effectiveRate).toBeLessThan(700);
    skip(elapsed + 80_000, 300);
    frame();
    expect(session.effectiveRate).toBeGreaterThan(5000);
  });

  it.each([
    [35_000, 3],
    [35_000, 6],
    [10_000, 3],
    [10_000, -4],
  ])('finds the touch for a pass at %i km after a cut %i s late', (altitude, late) => {
    // However fast the clock is set, the burn does not go by while it is planned.
    const { session, until, skip } = deck(50_000);
    session.planSwing({ altitude });
    const { plan } = until(settled, 400).picture;
    expect(plan!.start - session.ship.state.elapsed).toBeGreaterThan(0);
    session.flySwing(true);
    skip(plan!.start - 5, 40);
    until((it) => it.toStart <= 0.2);
    session.burn(plan!.burn);
    skip(plan!.start + plan!.seconds - 10, 1);
    until((it) => it.left <= -late);
    session.burn();
    const { picture } = until((it) => it.phase === 'touch' && !it.seeking);
    // Three seconds are thousands of km there, or no pass of the Moon at all.
    expect(Math.abs(picture.off ?? Infinity)).toBeGreaterThan(1500);
    expect(picture.plan!.deltaV).toBeLessThan(0.2);
    expect(Math.abs(picture.plan!.pass.altitude - altitude)).toBeLessThan(0.05 * (1737 + altitude));
  });

  it('offers the next time round when the burn is let go by', () => {
    const { session, until } = deck();
    session.planSwing({ altitude: 25_000 });
    const { plan } = until(settled).picture;
    session.flySwing(true);
    const next = until((it) => it.missed && !it.seeking, 20_000).picture;
    expect(next.phase).toBe('wait');
    expect(next.plan!.start).toBeGreaterThan(plan!.start + 3 * 3600);
  });

  it('plans again from the orbit another burn leaves her on, and is put by when she is', () => {
    const { session, until } = deck();
    session.planSwing({ altitude: 10_000 });
    const { plan } = until(settled).picture;
    session.burn({ axis: 'prograde', g: 1 });
    for (let n = 0; n < 300; n++) until(() => true);
    session.burn();
    const again = until((it) => settled(it) && it.plan !== plan).picture;
    // Another orbit, another moment to leave it.
    expect(again.plan!.kind).toBe('depart');
    expect(Math.abs(again.plan!.start - plan!.start)).toBeGreaterThan(300);
    session.dropSwing();
    expect(session.swing()).toBeUndefined();
    expect(session.helmInk()!.plan).toBeUndefined();
  });

  it('has nothing to plan about the Moon, and says so', () => {
    const session = new ShipSession(() => {}, J2000);
    session.castOff();
    session.planSwing({ world: 'venus' });
    const picture = session.swing()!;
    expect(picture.phase).toBe('none');
    expect(picture.worlds).toEqual([{ id: 'moon', name: 'Moon' }]);
  });
});

describe('the words of it', () => {
  it('counts down as a clock does, and gives a burn in what is held', () => {
    expect([5, 65, 3725, 90_061].map(countdown)).toEqual(['0:05', '1:05', '1:02:05', '1 d 01:01']);
    expect([0.42, 12.34, 45.6, 215.1].map(burnTime)).toEqual(['0.4 s', '12.3 s', '46 s', '3 min 35 s']);
  });
});
