import type { Vec3 } from '../../lib/astro/kepler';
import { metresPerUnit as unit } from '../aurora/profile';
import { releaseTime } from '../aurora/catapult';
import { burnState } from '../aurora/flight-physics';
import { DeckCraft, liftCycle, returnLift, type Rail } from '../aurora/live-sortie';
import { callSigns, type Seat, type Squadron } from '../aurora/squadrons';
import { fighters } from '../capital-table';
import { craftPlans, type CraftId } from '../craft/plans';
import type { DeckGear } from '../deck-gear';
import { bow, deck, floor, lift, muzzle, throat, tubes } from './ship';

// The Simurgh's flight deck in a battle: her wing, her thirty tubes and the
// mouth, and the lane down her back. Places are the ones of ship.ts, in
// metres from her middle. What a fight needs on top of that is ours.

const flightSize = 4;
// She is built for 236 craft. A battle steers and draws every one of them, so
// she brings as many as Aurora does, of four kinds. The Super Falcons are too
// wide for a tube and leave by the mouth, two at a time.
const wing: { craft: CraftId; flights: number }[] = [
  { craft: 'super-eagle', flights: 3 },
  { craft: 'corinari', flights: 3 },
  { craft: 'takaran', flights: 3 },
  { craft: 'super-falcon', flights: 2 },
];
/** The lane that stands for the mouth, after her fifteen tubes a side. */
export const mouth = tubes.side;
// Half a fighter with her gear out, over the deck she stands on.
const half = 3.4;
/** Where each of a squadron comes to rest on the lift: three rows of four, the
 * fore row first. Each place goes down by itself here. Ship.ts has one platform. */
const places = [36, 0, -36].flatMap((x) => [-9.5, 9.5, -28, 28].map((y): [number, number] => [lift.x + x, y]));

const plan = (() => {
  // How many wait behind each tube already.
  const line = new Map<string, number>();
  let stand = 0;
  const squadrons = wing.map(({ craft, flights }, index): Squadron => {
    const call = callSigns[index];
    const seats = Array.from({ length: flights }, (_, flight) =>
      Array.from({ length: flightSize }, (_, i): Seat => {
        const side = i % 2 ? 1 : -1;
        // A squadron has six tubes a side to herself, so all of her go at once,
        // and the next squadron has the next six.
        const lane = craft === 'super-falcon' ? mouth : (6 * index + 2 * flight + (i >> 1)) % tubes.side;
        const behind = line.get(side + ':' + lane) ?? 0;
        line.set(side + ':' + lane, behind + 1);
        const number = flight * flightSize + i + 1;
        const [x, y] = berth(side, lane, behind);
        return {
          stand: stand++,
          squadron: index,
          flight,
          number,
          side,
          lane,
          x: x / unit,
          y: y / unit,
          name: craftPlans[craft].name + ' ' + call + ' ' + number,
        };
      }),
    );
    return { index, call, name: call + ' Squadron', flights: seats, seats: seats.flat() };
  });
  return { squadrons, seats: squadrons.flatMap((s) => s.seats) };
})();
/** In the stall behind her tube, or in the gallery behind the lift. */
function berth(side: number, lane: number, behind: number): Vec3 {
  if (lane === mouth) return [lift.x - lift.length / 2 - 30 * (behind + 1), side * 21, floor + half];
  const [x, y, z] = muzzle(lane);
  return [x - tubes.run - tubes.lock - tubes.stall * (behind + 0.5), side * y, z];
}
// Aurora's door and Aurora's stroke. A tube is 90 m long, so it throws at 5 g
// and she leaves at 95 m/s. From the mouth it is 7 g and 130 m/s.
const doorTime = 0.9;
const strokeTime = releaseTime - doorTime;
const run = (lane: number) => (lane === mouth ? 124 : tubes.run);

/** The lane is open from stern to bow, so she flies in at speed and brakes on her way to the lift. */
const landSpeed = 140;

class SimurghCraft extends DeckCraft {
  private get place() {
    return (this.seat!.number - 1) % places.length;
  }
  private get pair() {
    return ((this.seat!.number - 1) % flightSize) >> 1;
  }
  override get line() {
    return this.place;
  }
  override get gateFix() {
    return 6;
  }
  protected override post(): Vec3 {
    const { squadron, flight } = this.seat!;
    const [x, z] = [
      [620, 200],
      [180, 290],
      [-260, 210],
      [1000, 110],
    ][squadron];
    const { side, pair } = this;
    return [x - 60 * flight - 26 * pair, side * (600 + 80 * flight + 45 * pair), z + 25 * pair + (side > 0 ? 38 : 0)];
  }
  protected override liftPoints(): [Vec3, Vec3] {
    const [x, y] = places[this.place];
    const top = deck + half;
    return [
      [x, y, top],
      [-bow - 60, y, top + 16],
    ];
  }
  // Astern, over the lane, clear of everybody else who waits there.
  override get stack(): Vec3 {
    const { squadron, flight } = this.seat!;
    const [x, , z] = this.home;
    return [x - 80 - 70 * flight - 35 * this.pair, this.side * (90 + 50 * this.pair), z + 110 + 45 * squadron];
  }
  protected override shot(age: number) {
    const { side } = this;
    const { lane } = this.seat!;
    const [x, y, z] = lane === mouth ? [bow + 4, throat.width / 4, floor + half] : muzzle(lane);
    return burnState(
      {
        position: [x - run(lane), side * y, z],
        velocity: [0, 0, 0],
        acceleration: [(2 * run(lane)) / strokeTime ** 2, 0, 0],
        ignition: doorTime,
        duration: strokeTime,
      },
      age,
    );
  }
  /** Ahead of her own tube and a little outboard. Nothing of the ship is in front of it. */
  override get bowGate(): Vec3 {
    const { position } = this.shot(releaseTime);
    return [position[0] + 300, position[1] + this.side * 40, position[2] + 20];
  }
  protected override rail(phase: number, outbound: boolean): Rail {
    const still = { vx: 0, vy: 0, vz: 0, gear: 1 };
    if (outbound) {
      const { lane, x, y } = this.seat!;
      return { ...still, x, y, z: (lane === mouth ? floor + half : muzzle(lane)[2]) / unit, internal: true };
    }
    // Down with the lift to the floor of the gallery.
    const t = Math.min(1, Math.max(0, (phase - returnLift) / (1 - returnLift)));
    const drop = floor - deck;
    const [x, y, z] = this.pad;
    return {
      ...still,
      x: x / unit,
      y: y / unit,
      z: (z + drop * t * t * (3 - 2 * t)) / unit,
      vz: (drop * 6 * t * (1 - t)) / liftCycle,
      internal: t > 0.25,
    };
  }
}

export const simurghGear: DeckGear = {
  plan,
  model: ({ squadron }) => fighters.find(({ hull }) => hull === wing[squadron].craft)!,
  rig: (craft, side, second, outbound, delay = 0, seat) =>
    new SimurghCraft(craft, side, second, 'eagle', outbound, undefined, delay, seat),
  // No shuttle stands in the way of her lane.
  petrels: [],
  // Twice what Aurora has in a bay: a whole squadron and one flight more.
  crews: 8,
  // One after another from the keel out, like feathers.
  stagger: (lane) => (lane === mouth ? 0 : 0.2 * (lane % 6)),
  land: landSpeed,
  recovery: { turn: 5, lines: places.length, lift: 32, liftNext: 20.5, apron: 0, apronNext: 0 },
};
