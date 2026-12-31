import type { Vec3 } from '../astro/kepler';
import { G } from '../flight/controls';
import { classMetres } from '../fitting/class-frames';
import { blocker, receiver, type Mask, type Report } from '../flight/orbit-sensors';
import { subtract } from '../flight/propagator';
import { BEARING_ERROR, QUIET_RANGE, frigateMetres, partReach, radarReach, reconCraft, silentRange, tacticalReach } from '../flight/ranges';
import { escort, inFormation } from './convoys';
import { fightPoints, runPoints } from './crew';
import { patrolAt } from './distress';
import { chinGun, instruments, loaded, probeLeft, pulse, rechargeIn, sweepLeft, sweepSeconds } from './equipment';
import { massOf } from './game';
import { magpie } from './ship';
import { answers, breakContact, hurt, LIMP_HULL, settleFight } from './raiders';
import { did, no, roll, type Did, type DistressRoute, type Game, type Skirmish } from './types';
import { sheet } from './upgrades';

export type Order = 'cold' | 'port' | 'starboard' | 'guard' | 'navy' | 'radar' | 'pulse' | 'launch' | 'advance' | 'gun' | 'salvo' | 'evade' | 'finish';
export interface Sky {
  masks: Mask[];
  drone?: Vec3;
  routes?: DistressRoute[];
}

export const escortDamage = 6;
const courier = classMetres.Courier;
const droneRadar = reconCraft.Sensor.radar * Math.sqrt(courier / frigateMetres);
const origin: Vec3 = [0, 0, 0];
const standOff = partReach.chainGun * 0.36;
const approach = radarReach(courier) * 0.9;
const firingArc = (g: Game) => 0.36 + 0.28 * roll(g.seed, g.meeting!.id, 'bearing');
export const relative = (km: number, angle: number): Vec3 => [km * Math.cos(angle), km * Math.sin(angle), 0];

function initial(g: Game, sky: Sky, gain: number): Skirmish {
  // Before shutting its radiators the courier is visible on the normal
  // passive band. A missed sighting goes straight to the old radio hail.
  const range = QUIET_RANGE * gain - 0.001;
  const seen = g.meeting!.early && !blocker(sky.masks, origin, relative(range, firingArc(g)));
  return {
    turn: 0, elapsed: 0, distance: seen ? range : approach, hull: g.meeting!.hull, startedHull: g.hull,
    volley: 'ready', shot: false, log: [seen ? 'Pip · Heat trace on a constant bearing.' : 'Toll demand received. Transponder silent.'],
  };
}

// Two 10 kg nitrogen charges, 620 m/s exhaust velocity. The separate
// manoeuvring bottle never draws on the transfer's reserved propellant.
function driftPlan(g: Game, t: Skirmish, seconds: number) {
  const { dryKg, cargoKg } = massOf(g);
  const impulse = 10 * 620 / (dryKg + cargoKg + (g.fuel ?? 0));
  const { speed, offset, charges } = t.drift ?? { speed: 0, offset: 0, charges: 2 };
  const error = QUIET_RANGE * BEARING_ERROR;
  const estimate = (direction: number) => {
    const miss = offset + (speed + direction * impulse) * seconds / 1000;
    const chance = Math.round(Math.min(95, 12 + runPoints(g) + 60 * Math.abs(miss) / error));
    return { miss, chance };
  };
  return { speed, offset, charges, impulse, port: estimate(-1), starboard: estimate(1), coast: estimate(0) };
}

/** A courier brakes to a close pass at its rated drive. Give an order at
 * each firing threshold, even if a long coast would have crossed it. */
function approachStep(distance: number, drive: number, gun: number, infrared: number, stopIn: number) {
  const braking = drive * G;
  const seconds = (d: number) => Math.sqrt(2 * Math.max(0, d - standOff) / braking);
  const left = seconds(distance);
  const toContact = Math.max(0, left - seconds(approach));
  if (toContact > 0) {
    const dt = Math.min(600, toContact, stopIn);
    return { dt, distance: dt === toContact ? approach : standOff + braking * (left - dt) ** 2 / 2,
      speed: left * braking, toContact };
  }
  // Put the projected fix just inside IR. Converting polar coordinates
  // back to a vector can round an exact threshold a fraction high.
  const stop = Math.max(standOff, ...[gun, infrared - 0.001, partReach.chainGun, partReach.laser].filter(km => km < distance - 0.01));
  const step = Math.min(distance <= partReach.chainGun ? 45 : 300, stopIn);
  const until = left ? left - seconds(stop) : Infinity;
  return {
    toContact, dt: Math.min(until, step),
    distance: until <= step ? stop : standOff + braking * Math.max(0, left - step) ** 2 / 2,
    speed: left * braking,
  };
}

/** A deployed scout has its own look angle. Flying it toward the demand's
 * bearing lets it acquire a silent contact before the freighter can. */
function scout(turn: Skirmish, bearing: number) {
  if (turn.droneAt === undefined) return;
  const seconds = turn.elapsed - turn.droneAt;
  const flight = 0.5 * reconCraft.Sensor.g * G * seconds ** 2;
  return relative(Math.min(turn.distance * 0.8, flight), bearing + 0.28);
}

export function skirmish(g: Game, sky: Sky, now: number) {
  const a = answers(g);
  if (!a || a.meeting.site) return;
  const fit = instruments(g, now);
  const t = a.meeting.skirmish ?? initial(g, sky, fit.gain);
  const early = t.distance > approach;
  const angle = firingArc(g) - Math.atan2(t.drift?.offset ?? 0, t.distance);
  const target = relative(t.distance, angle);
  const drone = scout(t, angle) ?? sky.drone;
  const pulseLeft = Math.max(0, (t.pulseUntil ?? sweepLeft(g, now)) - t.elapsed);
  fit.sweeping = pulseLeft > 0;
  const radio = receiver(fit, sky.masks, [], drone);
  const mask = blocker(sky.masks, origin, target);
  const spotted = !!drone && radio.droneLinked && !blocker(sky.masks, drone, target) &&
    Math.hypot(...subtract(target, drone)) <= droneRadar;
  const patrol = patrolAt(t, target, sky.masks, early, radarReach(courier));
  const report: Report | undefined = radio.read(target, courier, !early) ??
    (spotted ? { source: 'Drone', blockedBy: mask?.name } : undefined) ??
    (patrol?.tracking ? { source: 'Radar', via: patrol.ship, blockedBy: mask?.name } : undefined);
  const gun = chinGun(g);
  const ir = silentRange(courier) * fit.gain;
  const radar = radarReach(courier) * fit.gain;
  const call = t.distress;
  const replyIn = call && Math.max(0, call.sent + call.reply - t.elapsed);
  const arrivalIn = call && Math.max(0, call.sent + call.arrival - t.elapsed);
  // Stop on the reply, even if a long coast would carry us through it.
  const step = approachStep(t.distance, a.raider.drive, gun.km, ir, replyIn || arrivalIn || Infinity);
  const formation = inFormation(g);
  const screen = formation ? escort(formation) : undefined;
  const crew = fightPoints(g, sheet(g).hullPoints).reduce((sum, [, bonus]) => sum + bonus, 0);
  const lock = early ? 'Unidentified' : !report ? 'No lock' : mask ? mask.name + ' blocks fire' : undefined;
  const gunHold = lock ?? (t.distance > gun.km + 0.01 ? 'Out of range' : undefined);
  const missileHold = !loaded(g) ? 'Empty cells' : lock ?? (t.distance > tacticalReach.missile ? 'Out of range' : undefined);
  const aim = crew + (spotted ? 12 : 0) + (report?.source === 'Pulse' ? 14 : fit.radar ? 7 : 0);
  const chance = (value: number) => Math.round(Math.max(10, Math.min(98, value + aim)));
  const breakAt = Math.floor(a.meeting.hull * 0.65);
  const won = t.hull <= breakAt;
  const lost = !won && g.hull <= LIMP_HULL;
  const drift = driftPlan(g, t, step.toContact);
  return {
    cover: screen?.wing ?? (patrol?.cover ? patrol.partner : spotted ? 'Scout' : undefined),
    early, drift, replyIn, arrivalIn, patrol, signature: t.drift ? silentRange(magpie.metres) : QUIET_RANGE,
    t, angle, ownHull: g.hull, drone, droneLinked: radio.droneLinked, spotted, report, blocked: mask?.name,
    gun, gunHold, missileHold, gunChance: chance(82 - 25 * t.distance / gun.km), missileChance: chance(73),
    ir, radar, pulseLeft, screen, step, breakAt, won, lost, done: won || lost || !!t.escape, raider: a.raider,
    incoming: t.volley === 'incoming', close: !mask && t.distance <= partReach.chainGun + 0.01,
    droneReady: !!g.equipment?.drone && t.droneAt === undefined && !probeLeft(g, now),
    pulseReady: !!g.equipment?.pulse && !rechargeIn(g, now),
  };
}
export type Picture = NonNullable<ReturnType<typeof skirmish>>;

/** One order is one atomic save. Reopening the chart never rolls another
 * shot, repeats a payment or consumes ammunition. */
export function order(g: Game, action: Order, sky: Sky, now: number): Did {
  const p = skirmish(g, sky, now);
  if (!p) return no('No lane encounter in progress.');
  if (action === 'finish' && p.t.escape) return breakContact(g);
  if (action === 'finish') return p.done ? settleFight(g, p.won, p.t.startedHull - g.hull) : no('Still engaged.');
  if (p.done) return no('The engagement is over.');
  const m = g.meeting!;
  const t = { ...p.t };
  let next = g;
  const events: string[] = [];
  const save = () => {
    t.log = [...events, ...t.log].slice(0, 8);
    return did({ ...next, meeting: { ...m, skirmish: t } }, events.join(' '));
  };
  if (action === 'guard' || action === 'navy') {
    const route = sky.routes?.find(r => r.channel === action);
    if (!route || t.distress) return no('No open distress channel.');
    t.distress = { ...route, sent: t.elapsed };
    t.drift = undefined;
    events.push('Mayday sent to ' + route.ship + '. Our position is public.');
    return save();
  }
  if (action === 'cold') {
    if (!p.early || t.distress || t.drift || p.pulseLeft) return no('Cannot go cold now.');
    next = { ...g, radar: false };
    t.drift = { offset: 0, speed: 0, charges: 2 };
    events.push('Drive cut. Radar dark. Radiators sealed.');
    return save();
  }
  const jet = action === 'port' ? -1 : action === 'starboard' ? 1 : 0;
  if (jet) {
    if (!p.early || !t.drift?.charges) return no('No cold thrust available.');
    t.drift = { ...t.drift, speed: t.drift.speed + jet * p.drift.impulse, charges: t.drift.charges - 1 };
    events.push('Cold jet to ' + action + (t.drift.charges ? '. One charge left.' : '. Bottle empty.'));
  }
  if (p.early && action !== 'advance' && !jet) return no('Wait for identification.');
  if (action === 'radar') return did({ ...g, radar: !g.radar });
  if (action === 'pulse') {
    const scan = pulse(g, now);
    if ('no' in scan) return scan;
    next = scan.game;
    t.pulseUntil = t.elapsed + sweepSeconds;
    events.push('Pulse away. Two minutes of active search.');
    return save();
  }
  if (action === 'launch') {
    if (!p.droneReady) return no('No scout ready.');
    t.droneAt = t.elapsed;
    events.push('Drone away on the signal bearing.');
  }
  const draw = (key: string) => roll(g.seed, m.id, t.turn, key);
  const hit = (points: number, source: string) => {
    const damage = Math.min(t.hull, points);
    t.hull -= damage;
    events.push(source + ' hits for ' + damage + '.');
  };
  if (action === 'gun' || action === 'salvo') {
    const gun = action === 'gun';
    const hold = gun ? p.gunHold : p.missileHold;
    if (hold) return no(hold);
    const belt = gun && !!g.bench.belts;
    if (!gun) next = { ...next, salvos: g.salvos! - 1 };
    if (belt) next = { ...next, bench: { ...g.bench, belts: g.bench.belts - 1 } };
    t.shot = true;
    const label = gun ? p.gun.label : 'Missile salvo';
    if (100 * draw(action) < (gun ? p.gunChance : p.missileChance)) {
      const damage = gun ? (g.equipment?.rail ? 17 : 12) + (sheet(g).mounts - 2) * 2 + (belt ? 5 : 0) : 26;
      hit(damage + Math.floor(draw('damage') * 5), label);
    } else events.push(label + ' misses.');
  }
  if (p.screen && p.close && t.hull > p.breakAt) hit(escortDamage, p.screen.lead);
  t.patrolHit = undefined;
  if (p.patrol?.fire && t.hull > p.breakAt) {
    t.patrolHit = Math.min(t.hull, p.patrol.damage);
    hit(t.patrolHit, p.patrol.ship);
    if (t.hull <= p.breakAt) {
      t.escape = 'rescued';
      events.unshift(p.patrol.ship + ' drives the raider off.');
    }
  }
  // A decisive hit prevents another gun burst. An incoming salvo is already in flight.
  const evade = action === 'evade';
  if (evade && !p.incoming && !p.close) return no('No incoming fire.');
  const decoy = evade && !!g.bench.decoys && (p.close || !p.cover);
  if (decoy) next = { ...next, bench: { ...next.bench, decoys: g.bench.decoys - 1 } };
  let damage = 0;
  if (p.incoming) {
    t.volley = 'spent';
    if (p.cover === 'Scout') events.push('Scout guides PD. Both missiles stopped.');
    else if (p.cover) events.push('PD stops one. ' + p.cover + ' intercepts the other.');
    else if (evade) events.push(decoy ? 'PD stops one. Decoys draw off the other.' : 'PD stops one. We dodge the other.');
    else {
      damage += 8;
      events.push('One missile gets past our laser. 8 hull damage.');
    }
  }
  if (p.close && t.hull > p.breakAt) {
    const aim = 80 - runPoints(g) - (evade ? 45 : 0) - (p.spotted ? 10 : 0);
    if (!decoy && 100 * draw('return') < aim) damage += 9 + Math.floor(6 * draw('hit'));
    else events.push('Their burst goes wide.');
  }
  if (damage) {
    next = hurt(next, damage);
    events.push(g.name + ' loses ' + (g.hull - next.hull) + ' hull.');
  }
  t.turn++;
  t.elapsed += p.step.dt;
  t.distance = p.step.distance;
  if (t.drift) t.drift = { ...t.drift, offset: t.drift.offset + t.drift.speed * p.step.dt / 1000 };
  const hail = p.early && t.distance <= approach;
  if (hail) {
    if (t.drift && 100 * roll(g.seed, m.id, 'cold') < driftPlan(g, t, 0).coast.chance) {
      t.escape = 'slipped';
      events.unshift('They crossed our old track and kept going.');
    } else {
      events.unshift(t.drift ? 'They found us. Radiators reopening.' : 'Toll demand received. Transponder silent.');
      t.drift = undefined;
    }
  }
  const call = t.distress;
  if (call && t.hull > p.breakAt && next.hull > LIMP_HULL) {
    if (call.patrol) {
      if (p.arrivalIn && t.elapsed >= call.sent + call.arrival) {
        events.unshift(call.ship + ' on station. ' + call.patrol.wing + ' covering.');
      } else if (p.replyIn && t.elapsed >= call.sent + call.reply) {
        events.unshift(call.ship + ' and ' + call.patrol.wing + ' inbound.');
      }
    } else if (t.elapsed >= call.sent + call.arrival) {
      t.escape = 'rescued';
      events.unshift(call.ship + ' is on station. The raider turns away.');
    } else if (t.elapsed >= call.sent + call.reply && p.replyIn) {
      if (100 * roll(g.seed, m.id, 'challenge') < call.chance) {
        t.escape = 'warned';
        events.unshift(call.ship + ' orders them off. They comply.');
      } else events.unshift(call.ship + ' challenges them. Still closing.');
    }
  }
  if (!p.early && !t.escape && t.hull > p.breakAt && next.hull > LIMP_HULL && t.volley === 'ready' && !p.blocked &&
      (t.distance <= partReach.laser + 0.01 || g.radar || p.pulseLeft || call)) {
    t.volley = 'incoming';
    events.unshift('Two missiles inbound.');
  }
  if (!events.length && p.patrol) events.push(p.arrivalIn ? p.patrol.ship + ' closing on our position.' :
    p.early ? 'Patrol holding fire until identification.' : p.patrol.ship + ' waiting for a clear shot.');
  if (!events.length) events.push(t.drift ? 'Coasting dark across their search track.' : 'Holding course. The signal is closing.');
  return save();
}
