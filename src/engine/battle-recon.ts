import type { Vec3 } from '../lib/astro/kepler';
import { PD_RANGE, reconCraft } from '../lib/flight/ranges';
import { clearance, shadowed } from '../lib/flight/sight';
import { subtract } from '../lib/flight/propagator';
import type { Course } from './battle-course';
import type { Instruction, OrderQuote } from './fleet-orders';
import type { Unit, VesselBattle } from './vessel-battle';

export type ReconKind = keyof typeof reconCraft;
export interface Mission {
  order: 'Move' | 'Patrol' | 'Hold' | 'Shadow' | 'Recall';
  target?: number;
  check: number;
}
interface Plan {
  kind: ReconKind;
  craft?: Unit;
  mission: Mission;
  quote: OrderQuote;
}

const distance = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));
const zero: Vec3 = [0, 0, 0];
export const drillDrones = 4;

/** A drone flies a priced course in the same frame as the flagship. Only
 * committing a launch or completing recovery changes the physical rack. */
export class Recon {
  stock = drillDrones;
  serial = { Scout: 0, Sensor: 0 };
  rack?: { count: () => number; change: (recover: boolean) => boolean };
  constructor(private game: VesselBattle) {}

  get available() {
    return this.rack?.count() ?? this.stock;
  }
  get active() {
    return this.game.units.some(u => u.hp && u.recon);
  }
  private name(kind: ReconKind) {
    return (kind === 'Scout' ? 'Recon ' : 'Sentry ') + (this.serial[kind] + 1);
  }

  plan(order: Instruction, members: Unit[]): Plan | string | undefined {
    const { game } = this;
    const deploy = 'deploy' in order ? order.deploy : undefined;
    if (!deploy && !members.some(u => u.recon)) return;
    if (!deploy && members.length !== 1) return 'Select one recon drone';
    const craft = deploy ? undefined : members[0];
    const kind = deploy ?? craft?.kind;
    if (kind !== 'Scout' && kind !== 'Sensor') return 'Select one recon drone';
    if (deploy && (!game.flag.hp || game.intercept || !this.available)) return 'Recon rack empty';
    if (game.result) return 'Battle over';
    const { g, deltaV } = reconCraft[kind];
    const unit = craft ?? { position: game.flag.position, velocity: game.flag.velocity, deltaV: deltaV * 1000 };
    let course: Course | string | undefined;
    const mission: Mission = { order: 'Hold', check: game.time };
    if (order.kind === 'Move') {
      if (!order.point.every(Number.isFinite)) return 'Pick a point on the chart';
      mission.order = order.patrol || deploy === 'Sensor' ? 'Patrol' : 'Move';
      course = game.nav.move(unit, order.point, g);
    } else if (order.kind === 'Attack') {
      const target = game.get(order.target);
      if (!target || target.friendly || target.kind !== 'Ship' || !game.tracks.known(target)) return 'Choose a known hostile ship';
      mission.order = 'Shadow';
      mission.target = target.id;
      course = this.shadow(unit, target, kind);
      mission.check += 120;
    } else if (order.kind === 'Hold') {
      course = game.nav.hold(unit, g);
    } else if (order.kind === 'Form up') {
      mission.order = 'Recall';
      course = this.home(unit, g);
    } else return 'Choose Move, Patrol, Shadow, Hold or Recall';
    if (typeof course === 'string') return course;
    const cost = course?.deltaV ?? 0;
    return {
      kind, craft, mission,
      quote: { id: craft?.id ?? game.flag.id, name: craft?.name ?? this.name(kind), course,
        seconds: (course?.arrive ?? game.time) - game.time, dv: cost, left: unit.deltaV - cost },
    };
  }

  send({ kind, craft, mission, quote }: Plan) {
    const { game } = this;
    let drone = craft;
    if (!drone) {
      if (this.rack && !this.rack.change(false)) return false;
      if (!this.rack) this.stock--;
      drone = game.create(this.name(kind), 'Drones', kind, true, [...game.flag.position], [...game.flag.velocity], 4);
      this.serial[kind]++;
      drone.driveG = reconCraft[kind].g;
      drone.deltaV = reconCraft[kind].deltaV * 1000;
    }
    drone.recon = mission;
    drone.course = quote.course;
    drone.posture = mission.order === 'Recall' || (kind === 'Sensor' && (drone.course || mission.order === 'Hold')) ? 'link' : 'radar';
    game.tracks.refreshLinks(game.units);
    game.commands.select([drone.id]);
    game.note('order', drone, drone.name + ' · ' + mission.order);
    return true;
  }

  private home(unit: Pick<Unit, 'position' | 'velocity' | 'deltaV'>, g: number) {
    const { game } = this;
    if (this.docked(unit)) return;
    return game.nav.meet(unit, game.flag, zero, g, 'Form up');
  }
  private docked(unit: Pick<Unit, 'position' | 'velocity'>) {
    const { flag } = this.game;
    return distance(unit.position, flag.position) < flag.length && distance(unit.velocity, flag.velocity) < 15;
  }
  private shadow(unit: Pick<Unit, 'position' | 'velocity' | 'deltaV'>, target: Unit, kind: ReconKind) {
    const { game } = this;
    const fix = game.tracks.estimate(target);
    const { host, at } = game.space.about(fix.position, game.origin);
    const v = host ? game.space.thrustIn(subtract(game.space.state(fix, game.origin).velocity,
      game.space.world(host, game.space.elapsed).velocity)) : fix.velocity;
    const along: Vec3 = Math.hypot(...v) > 1 ? v : [1, 0, 0];
    const { radar, g } = reconCraft[kind];
    const radius = Math.min(host ? 1.8 * Math.hypot(...at) : Infinity, radar * 0.84);
    const threats = game.picture(game.flag).filter(t => t.unit.kind === 'Ship');
    // Price both directions. Check the actual curved routes against the
    // coast of every known raider, including the leg between samples.
    let best: { course: Course; score: number } | undefined;
    let reason = 'No safe approach';
    for (const side of [-1, 1]) {
      const shift = along.map(x => side * x * radius * 1000 / Math.hypot(...along)) as Vec3;
      const course = game.nav.alongside(unit, fix, shift, g);
      if (typeof course === 'string') {
        reason = course;
        continue;
      }
      const duration = Math.max(0, course.arrive - game.time);
      const path = Array.from({ length: 13 }, (_, i) => game.nav.ahead({ ...unit, course }, duration * i / 12).position);
      let nearest = Infinity;
      for (const threat of threats) {
        let previous = subtract(path[0], game.space.state(threat, game.origin).position);
        for (let i = 1; i < path.length; i++) {
          const line = subtract(path[i], game.nav.ahead(threat, duration * i / 12).position);
          nearest = Math.min(nearest, clearance(previous, line));
          previous = line;
        }
      }
      const end = path.at(-1)!;
      const centre = host && game.space.world(host, game.space.elapsed + duration).position;
      const masked = centre && shadowed(subtract(end, centre),
        subtract(game.nav.ahead(game.flag, duration).position, centre), game.space.sightRadius(host!));
      const score = Math.min(nearest, PD_RANGE * 1.3) - (masked ? PD_RANGE : 0) - course.deltaV / 1000;
      if (!best || score > best.score) best = { course, score };
    }
    return best?.course ?? reason;
  }

  /** Run only on settled ticks. Previewing a fractional stride is reversible. */
  tend() {
    const { game } = this;
    for (const u of game.units) {
      const m = u.recon;
      if (!m || !u.hp) continue;
      if (game.result && m.order !== 'Recall') {
        m.order = 'Recall';
        m.check = game.time;
        u.course = undefined;
      }
      if (m.order === 'Recall' && this.docked(u)) {
        const stowed = this.rack?.change(true) ?? true;
        if (!this.rack) this.stock++;
        u.hp = 0;
        game.note('arrive', u, u.name + (stowed ? ' recovered' : ' lost · rack full'));
        if (game.commands.selected.has(u.id)) game.commands.select([game.flag.id]);
        continue;
      }
      if (m.order === 'Move' && !u.course) m.order = 'Hold';
      if (!u.course && m.order !== 'Recall')
        u.posture = u.kind === 'Sensor' && m.order === 'Hold' ? 'link' : 'radar';
      if (game.time < m.check || u.course) continue;
      m.check = game.time + 60;
      const g = u.driveG!;
      if (m.order === 'Recall') {
        u.posture = 'link';
        const home = this.home(u, g);
        if (typeof home !== 'string') u.course = home;
        else {
          game.note('order', u, u.name + ' · ' + home);
          if (game.result) u.hp = 0;
          else m.order = 'Hold';
        }
      } else if (m.order === 'Shadow') {
        const target = game.get(m.target!);
        if (!target || !game.tracks.known(target)) { m.order = 'Hold'; continue; }
        const fix = game.tracks.estimate(target);
        const danger = game.picture(u).some(t => t.unit.kind === 'Ship' && distance(u.position, t.position) < PD_RANGE * 1200);
        const radar = game.tracks.coverage(u, target.length).radar;
        if (!danger && (distance(u.position, fix.position) < radar * 950 || (!fix.lost && target.load > 0.01))) continue;
        const next = this.shadow(u, target, u.kind === 'Sensor' ? 'Sensor' : 'Scout');
        if (typeof next !== 'string') u.course = next;
      }
    }
    if (game.units.some(u => u.recon && !u.hp)) game.units = game.units.filter(u => !u.recon || u.hp);
  }
}
