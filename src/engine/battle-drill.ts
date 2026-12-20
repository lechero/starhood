import type { Vec3 } from '../lib/astro/kepler';
import { sol } from '../data/sol';
import { Propagator, subtract } from '../lib/flight/propagator';
import { Combat } from '../lib/flight/combat';
import { ordnance } from '../lib/flight/missile';
import { COMBAT_STEP } from '../lib/flight/salvo';
import type { Signal } from '../lib/flight/sensors';
import { ContactPlot } from '../lib/flight/tracks';
import { priorFix, type Trail } from '../lib/flight/history';
import { add, origin, type BattlePicture, type Blip } from './battle-map';

// Inclined circular exercise orbits. The scenario owns its clock, hulls,
// ammunition, observations and ephemeris, independent of the saved ship.
const units = [
  { id: 1, name: 'Aurora', r: 14900, phase: 3.72, inclination: 0.21 },
  { id: 2, name: 'Vigil', r: 18900, phase: 2.39, inclination: 0.6 },
  { id: 3, name: 'Wayfarer', r: 16700, phase: 4.61, inclination: -0.39 },
  { id: -1, name: '', r: 18800, phase: 5.54, inclination: -0.52 },
  { id: -2, name: '', r: 20100, phase: 0.84, inclination: -0.5 },
  { id: -3, name: '', r: 24000, phase: 0.14, inclination: 0.48 },
];
const nameOf = (id: number) => units.find((u) => u.id === id)!.name;
export const drillLimit = 1200;
type Order = 'missile' | 'battery' | 'salvo' | 'defense' | 'evade';
function history(trail?: Trail) {
  if (!trail) return [];
  return [...trail.samples, trail.latest]
    .filter((p) => p.section === trail.latest.section)
    .map((p) => subtract(p.position, p.earthAtFix));
}
function observedVelocity(trail: Trail) {
  const before = priorFix(trail);
  if (!before) return;
  const { latest } = trail;
  const offset = subtract(subtract(latest.position, latest.earthAtFix), subtract(before.position, before.earthAtFix));
  return offset.map((v) => v / (latest.time - before.time)) as Vec3;
}

export class BattleDrill {
  private gravity: Propagator;
  private index: number;
  private earth = origin;
  private drift = origin;
  private now = 0;
  private plot = new ContactPlot();
  private combat = new Combat(this.plot, nameOf);
  private allies: Signal[] = [];
  private hostiles: Signal[] = [];
  private lock: number | null = 1;
  private group = new Set([1, 2, 3]);
  private result = '';
  constructor(jd: number) {
    this.gravity = new Propagator(sol, jd);
    this.index = this.gravity.layout.indexOf('earth');
    this.observe();
    this.combat.raid(0, this.hostiles, this.allies[0]);
    // Enter at first contact with a visible missile fan, paused for orders.
    for (let t = 0; t < 285; t += COMBAT_STEP) this.step();
  }
  private orbit(id: number, time: number) {
    const { r, phase, inclination } = units.find((u) => u.id === id)!;
    const rate = Math.sqrt(this.gravity.mu[this.index] / r ** 3);
    const a = phase + rate * time;
    const axis = (x: number, y: number): Vec3 => [x, y * Math.cos(inclination), y * Math.sin(inclination)];
    return {
      position: axis(r * Math.cos(a), r * Math.sin(a)),
      velocity: axis(-r * rate * Math.sin(a), r * rate * Math.cos(a)),
    };
  }
  private velocity = (id: number) => add(this.drift, this.orbit(id, this.now).velocity);
  private observe() {
    const g = this.gravity;
    g.seek(this.now);
    this.earth = g.position(this.index * 3);
    this.drift = g.velocity(this.index * 3, this.now);
    this.allies = [];
    this.hostiles = [];
    for (const { id } of units) {
      const { hull, defense } = this.combat.unit(id);
      if (!hull) continue;
      const position = add(this.earth, this.orbit(id, this.now).position);
      (id > 0 ? this.allies : this.hostiles).push(
        defense.signal({ id, position, burn: 0, pulse: null, fleet: Math.sign(id) }, this.now),
      );
    }
    this.plot.observe(this.now, this.earth, this.allies, this.hostiles);
  }
  step() {
    if (this.result) return;
    this.now += COMBAT_STEP;
    this.observe();
    if (this.now === 480 || this.now === 860) this.combat.raid(this.now, this.hostiles, this.allies[0]);
    this.combat.step(this.now, this.gravity, this.earth, this.allies, this.hostiles, this.velocity);
    this.allies = this.allies.filter((a) => this.combat.unit(a.id).hull);
    this.group = new Set(this.allies.map((a) => a.id));
    if (this.lock !== null && !this.plot.find(this.lock)?.track.live) this.lock = null;
    if (!this.combat.unit(1).hull) this.result = 'Aurora disabled';
    else if (!this.plot.tracks.length) this.result = 'Sector clear';
    else if (this.now >= drillLimit) this.result = 'Flagship defended';
  }
  target(number: number) {
    if (this.plot.find(number)?.track.live) this.lock = number;
  }
  order(which: Order) {
    if (this.result) return false;
    const flag = this.allies[0];
    const defense = this.combat.unit(1).defense;
    if (which === 'defense') {
      defense.pd = !defense.pd;
      return true;
    }
    if (which === 'evade') return this.combat.evade(this.now, flag);
    if (this.lock === null) return false;
    const start = {
      elapsed: this.now,
      position: flag.position,
      velocity: defense.velocity(this.velocity(1), this.now),
      impact: null,
    };
    if (which === 'salvo')
      return this.combat.order(this.group, this.lock, this.now, this.allies, 1, true, this.earth, this.velocity);
    if (which === 'battery')
      return this.combat.fireBattery(1, this.lock, start, this.earth, (id) =>
        this.combat.unit(id).defense.velocity(this.velocity(id), this.now),
      );
    return this.combat.fire(1, this.lock, start, this.earth);
  }
  snapshot() {
    const now = this.now;
    const flag = this.allies.find((a) => a.id === 1);
    const report = this.combat.snapshot(1, this.lock, now, flag?.position ?? this.earth, false, this.gravity);
    const plan = this.combat.plan(this.group, this.lock, now, this.allies, 1, true);
    const contacts: Blip[] = [];
    for (const { id, name } of units) {
      const unit = this.combat.unit(id);
      if (!unit.hull && id !== 1) continue;
      const track = this.plot.trackFor(id);
      if (id < 0 && !track?.live) continue;
      const trail = track ? this.plot.detectedTrail(track.number) : this.plot.friendlyTrail(id);
      const past = history(trail);
      const position = track
        ? subtract(track.position, track.earthAtFix)
        : unit.defense.position(this.orbit(id, now).position, now);
      // Ten minutes of friendly orbital motion. Hostile vectors are estimates
      // from consecutive sensor fixes only, never from their scripted orbit.
      const velocity =
        track && trail ? observedVelocity(trail) : unit.defense.velocity(this.orbit(id, now).velocity, now);
      const future = [position];
      if (track) {
        if (velocity) future.push(position.map((n, i) => n + velocity[i] * 600) as Vec3);
      } else if (unit.hull) {
        for (let t = now + 30; t <= now + 600; t += 30)
          future.push(unit.defense.position(this.orbit(id, t).position, t));
      }
      contacts.push({
        id: id === 1 ? 'aurora' : track ? 'H' + track.number : 'wing/' + id,
        name: track ? 'H' + track.number : name,
        role: track ? 'Hostile ' + unit.fit.design.hull.toLowerCase() : id === 1 ? 'Flagship' : 'Escort',
        kind: track ? 'enemy' : id === 1 ? 'flag' : 'ship',
        number: track?.number,
        hull: unit.hull,
        position,
        velocity,
        past,
        future,
      });
    }
    for (const shot of report.missiles) {
      const past = shot.trail.map((p) => subtract(p.position, p.earth));
      const position = subtract(shot.position, this.earth);
      const id = 'M' + shot.number;
      contacts.push({
        id,
        name: id,
        role: ordnance[shot.kind] + (shot.incoming ? ' → ' + nameOf(shot.ship) : ' · ' + nameOf(shot.ship)),
        kind: shot.incoming ? 'incoming' : 'outgoing',
        past,
        position,
        velocity: subtract(shot.velocity, this.drift),
        future: [position, ...shot.forecast.map((p) => subtract(p.position, p.earth))],
      });
    }
    const impacts = report.events.flatMap((e) =>
      e.impact && now - e.time <= 40
        ? [
            {
              age: now - e.time,
              position: subtract(e.impact.position, e.impact.earth),
              beam: e.beam && subtract(e.beam, e.impact.earth),
            },
          ]
        : [],
    );
    const picture: BattlePicture = { host: 'Earth', radius: 6371, extent: 24600, contacts, impacts };
    return { picture, now, report, lock: this.lock, plan, result: this.result };
  }
}
export type BattleReport = ReturnType<BattleDrill['snapshot']>;
