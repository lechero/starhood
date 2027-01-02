import type { Vec3 } from '../../lib/astro/kepler';
import { craftDrive } from '../aurora/flight-physics';
import type { BattleKind, Unit, VesselBattle } from '../vessel-battle';

// What the air wing has done in a fight, in numbers. The battle tells it of
// every hit and every round that was stopped. The calls take the newest deeds
// from it, and the debrief the sums.

/** One thing that happened, as the log of the wing keeps it. Nothing is in it
 * that our side did not see. */
export interface Deed {
  /** Counts up, so that nobody tells of the same one twice. */
  serial: number;
  time: number;
  kind: 'kill' | 'hit' | 'stop' | 'left';
  /** Whom it happened to. */
  id: number;
  name: string;
  what: BattleKind;
  friendly: boolean;
  /** Who did it: a craft, a ship or a round. */
  by?: number;
  byName?: string;
  /** The ship that sent the round, if it was one. */
  from?: number;
}
/** What became of one hostile craft. One that fired on a ship and was not
 * driven off it has got through. */
type Fate = 'Inbound' | 'Through' | 'Stopped' | 'Turned';
export interface Sums {
  /** Hostile craft shot down, and by whom. */
  kills: number;
  byWing: number;
  /** Rounds that were meant for us: how many were stopped, by our fighters and by the ships, and how many hit. */
  rounds: number;
  stoppedByWing: number;
  stoppedByShips: number;
  hits: number;
  /** Our fighters that did not come home. */
  lost: number;
  /** Metres from the carrier at which the farthest kill was made. */
  reach: number;
  /** Our fighters that flew, and the least any of them had in the tank, from 0 to 1. */
  flown: number;
  lowest: number;
  lowestName: string;
}
const kept = 60;
const craft = (u: Pick<Unit, 'kind'>) => u.kind === 'Fighter' || u.kind === 'Shuttle';
const round = (u: Pick<Unit, 'kind'>) =>
  u.kind === 'Missile' || u.kind === 'Torpedo' || u.kind === 'Drone' || u.kind === 'Slug';
const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Ledger {
  deeds: Deed[] = [];
  sums: Sums = {
    kills: 0,
    byWing: 0,
    rounds: 0,
    stoppedByWing: 0,
    stoppedByShips: 0,
    hits: 0,
    lost: 0,
    reach: 0,
    flown: 0,
    lowest: 1,
    lowestName: '',
  };
  private fates = new Map<number, Fate>();
  private flew = new Set<number>();
  private seen = new Set<number>();
  private shot = new Set<number>();

  private add(deed: Omit<Deed, 'serial'>) {
    this.deeds.push({ serial: (this.deeds.at(-1)?.serial ?? 0) + 1, ...deed });
    if (this.deeds.length > kept) this.deeds.shift();
  }
  /** How many hostile craft there have been, what became of them, and how many fired on a ship. */
  get raiders() {
    const count = { all: this.fates.size, fired: this.shot.size, through: 0, stopped: 0, turned: 0, inbound: 0 };
    for (const fate of this.fates.values())
      if (fate === 'Through') count.through++;
      else if (fate === 'Stopped') count.stopped++;
      else if (fate === 'Turned') count.turned++;
      else count.inbound++;
    return count;
  }
  /** Take stock of who is in the fight. The battle calls it after every stride. */
  tend(units: readonly Unit[]) {
    for (const u of units) {
      if (round(u)) {
        if (!u.friendly && !this.seen.has(u.id)) {
          this.seen.add(u.id);
          this.sums.rounds++;
        }
        continue;
      }
      if (u.kind !== 'Fighter') continue;
      if (!u.friendly) {
        if (!this.fates.has(u.id)) this.fates.set(u.id, 'Inbound');
        continue;
      }
      if (!this.flew.has(u.id)) {
        this.flew.add(u.id);
        this.sums.flown++;
      }
      const fuel = u.deltaV / craftDrive.eagles.deltaV;
      if (fuel < this.sums.lowest) {
        this.sums.lowest = Math.max(0, fuel);
        this.sums.lowestName = u.name;
      }
    }
  }
  /** Something was hit by a gun or by a round. */
  hit(game: VesselBattle, target: Unit, source: Unit) {
    const dead = target.hp <= 0;
    const shot = round(source);
    const shooter = shot ? game.get(source.launcher) : source;
    if (target.friendly && target.kind === 'Ship') {
      if (shot) this.sums.hits++;
      if (shooter) this.fired(shooter);
    }
    if (dead && craft(target)) {
      if (target.friendly) this.sums.lost++;
      else {
        this.sums.kills++;
        if (source.kind === 'Fighter' || shooter?.kind === 'Fighter') this.sums.byWing++;
        this.sums.reach = Math.max(this.sums.reach, gap(target.position, game.flag.position));
        if (target.kind === 'Fighter') this.fates.set(target.id, 'Stopped');
      }
    }
    // A cannon hits every few seconds. Only what it ends is news. And nobody
    // is told of a hostile that was never on the plot.
    const seen = (u: Unit) => u.friendly || game.tracks.known(u);
    if ((dead || shot) && seen(target))
      this.add({
        time: game.time,
        kind: dead ? 'kill' : 'hit',
        id: target.id,
        name: target.name,
        what: target.kind,
        friendly: target.friendly,
        by: seen(source) ? source.id : undefined,
        byName: seen(source) ? source.name : undefined,
        from: shot && shooter && seen(shooter) ? source.launcher : undefined,
      });
  }
  /** A hostile craft has fired on a ship. */
  fired(unit: Unit) {
    if (!unit.friendly && unit.kind === 'Fighter') this.shot.add(unit.id);
  }
  /** She did all she came for. */
  through(unit: Unit) {
    this.fates.set(unit.id, 'Through');
  }
  /** A round was shot down. */
  stop(game: VesselBattle, by: Unit, target: Unit) {
    if (target.friendly) return;
    if (by.kind === 'Fighter') this.sums.stoppedByWing++;
    else this.sums.stoppedByShips++;
    this.add({
      time: game.time,
      kind: 'stop',
      id: target.id,
      name: target.name,
      what: target.kind,
      friendly: false,
      by: by.id,
      byName: by.name,
    });
  }
  /** A raider gave it up and is on her way home. */
  turned(unit: Unit) {
    if (this.fates.get(unit.id) === 'Inbound') this.fates.set(unit.id, 'Turned');
  }
  /** She is out of it and off the plot. */
  left(game: VesselBattle, unit: Unit) {
    if (!unit.friendly && !game.tracks.known(unit)) return;
    this.add({ time: game.time, kind: 'left', id: unit.id, name: unit.name, what: unit.kind, friendly: unit.friendly });
  }

  checkpoint() {
    const { deeds, sums, fates, flew, seen, shot } = this;
    return structuredClone({ deeds, sums, fates: [...fates], flew: [...flew], seen: [...seen], shot: [...shot] });
  }
  restore(save: ReturnType<Ledger['checkpoint']>) {
    this.deeds = save.deeds;
    this.sums = { ...this.sums, ...save.sums };
    this.fates = new Map(save.fates);
    this.flew = new Set(save.flew);
    this.seen = new Set(save.seen);
    this.shot = new Set(save.shot);
  }
}
