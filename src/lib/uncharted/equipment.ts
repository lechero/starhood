import { magpieStart } from '../fitting/class-frames';
import { partById } from '../fitting/components';
import { HELM_HORIZON_KM } from '../flight/nav-plot';
import { type Instruments, type ProbeFlight, type RangeBand, sourceInk } from '../flight/orbit-sensors';
import { frigateMetres, gunReach, LINK_RANGE, partReach, QUIET_RANGE, radarReach, reconCraft, tacticalReach } from '../flight/ranges';
import { PULSE_COOLDOWN } from '../flight/sensors';
import { built, MOUNTS_GAIN, STORE_HOURS } from './engine-room';
import { pay } from './money';
import { towns } from './towns';
import { cr, did, equipmentIds, HOUR, no, type Did, type EquipmentId, type Game, type TownId } from './types';
import { span, spoken } from './readings';

const suite = partById('sensor-suite')!.effect;
const boost = suite.kind === 'sensor' ? suite.gain : 0;
const gun = (id: string) => {
  const part = partById(id)!;
  if (part.effect.kind !== 'gun') throw new Error('Expected a gun on the chin mount');
  return { label: part.name, km: gunReach(part.effect) };
};
const chain = gun(magpieStart.fit.chin!);
const rail = gun('rail-s');
export const chinGun = (g: Game) => g.equipment?.rail ? rail : chain;
export const km = (distance: number) => Math.round(distance).toLocaleString('en-US') + ' km';
export const sweepSeconds = 120;
/** Hours from a cold bank to a full one with the radiators sealed. */
export const sealedHours = (bank = false, store = false) => (bank ? 22 : 14) + (store ? STORE_HOURS : 0);
/** The same for her, with what she has fitted and what Engineering has built. */
export const sealedFor = (g: Pick<Game, 'equipment' | 'engineering'>) => sealedHours(!!g.equipment?.bank, built(g, 'store'));
export const droneReach = QUIET_RANGE * reconCraft.Sensor.passive;
export const radarKm = radarReach(frigateMetres);
export const equipment = {
  suite: { name: 'Sensor suite', price: 1050, hours: 3, mass: 45, detail: 'Infrared, radio and radar gain ' + Math.round(boost * 100) + '%.',
    performance: km(QUIET_RANGE) + ' → ' + km(QUIET_RANGE * (1 + boost)) },
  pulse: { name: 'Pulse scanner', price: 1650, hours: 4, mass: 70, detail: 'Active search for two minutes. Six hours to recharge. Raises raider risk for a day.',
    performance: 'Helm limit · ' + km(HELM_HORIZON_KM) },
  drone: { name: 'Sensor drone', price: 1250, hours: 3, mass: 90, detail: 'Scout for three station orbits from a berth, or launch during an intercept to spot targets and guide point defense.',
    performance: km(droneReach) + ' passive' },
  bank: { name: 'Heat bank', price: 1400, hours: 4, mass: 120, detail: 'A tank of wax that melts instead of the crew. Keep the radiators sealed for longer while a raider listens.',
    performance: span(sealedHours() * HOUR) + ' → ' + span(sealedHours(true) * HOUR) + ' sealed' },
  rail: { name: rail.label, price: 1900, hours: 6, mass: 110, detail: 'Replaces the chin chain gun. Hit harder and open fire before a raider can bring her guns to bear.',
    performance: km(chain.km) + ' → ' + km(rail.km) },
  rack: { name: 'Missile cells', price: 3200, hours: 12, mass: 260, detail: 'Includes one salvo. Fire on a tracked ship with clear line of sight. Fabricate replacements at the bench.',
    performance: km(tacticalReach.missile) + ' effective' },
};

export function equipmentMass(game: Pick<Game, 'equipment'>) {
  return equipmentIds.reduce((kg, id) => kg + (game.equipment?.[id] ? equipment[id].mass : 0), 0);
}

export function fitHold(g: Game, town: TownId, id: EquipmentId) {
  if (g.equipment?.[id]) return 'Installed';
  if (!g.inPort || g.call?.town !== town || towns[town].yard < 2) return 'Requires a full shipyard';
  if (id === 'rack' && (g.upgrades.mounts ?? 0) < 2) return 'Requires gun mounts at tier 2';
  if (g.purse < equipment[id].price) return cr(equipment[id].price - g.purse) + ' short';
}

export function fitEquipment(g: Game, town: TownId, id: EquipmentId): Did {
  const hold = fitHold(g, town, id);
  if (hold) return no(hold);
  const item = equipment[id];
  const paid = pay(g, 'Refit', item.name + ' · ' + towns[town].name, item.price);
  if ('no' in paid) return paid;
  return did({
    ...paid.game, equipment: { ...g.equipment, [id]: true },
    salvos: id === 'rack' ? (g.salvos ?? 0) + 1 : g.salvos,
    busy: { until: Math.max(g.at, g.busy?.until ?? 0) + item.hours * HOUR, what: 'Fitting ' + item.name },
    tally: { ...g.tally, refits: g.tally.refits + 1 },
  }, item.name + ' fitted for ' + cr(item.price) + '. Allow ' + spoken(item.hours * HOUR) + ' on the slip.');
}

export const installedParts = (g: Game) => ({
  ...magpieStart.fit,
  ...(g.equipment?.suite && { mast: 'sensor-suite' }),
  ...(g.equipment?.rail && { chin: 'rail-s' }),
  ...(g.equipment?.rack && { bay: 'cells-m' }),
});

export const rechargeIn = (g: Game, now: number) => g.lastSweep === undefined ? 0 : Math.max(0, g.lastSweep + PULSE_COOLDOWN - now);
export const sweepLeft = (g: Game, now: number) => g.lastSweep === undefined ? 0 : Math.max(0, g.lastSweep + sweepSeconds - now);
export const probeLeft = (g: Game, now: number) => g.probe ? Math.max(0, g.probe.since + g.probe.period * 3 - now) : 0;
export const loaded = (g: Game) => !!g.equipment?.rack && !!g.salvos;

export function instruments(g: Game, now: number): Instruments {
  const gain = (g.equipment?.suite ? 1 + boost : 1) + (built(g, 'mounts') ? MOUNTS_GAIN : 0);
  const radar = !!g.radar, sweeping = !!g.equipment?.pulse && sweepLeft(g, now) > 0;
  const gun = chinGun(g);
  const bands: RangeBand[] = [
    { label: 'Passive infrared', short: 'Infrared', km: QUIET_RANGE * gain, color: sourceInk.Infrared, dash: [6, 4] },
    { label: 'Passive radio', short: 'Radio', km: LINK_RANGE * gain, color: '#80dec8', dash: [2, 4] },
    { ...gun, short: g.equipment?.rail ? 'Rail gun' : 'Chain gun', color: '#ffac87', dash: [5, 5] },
    { label: 'Point-defense laser', short: 'PD laser', km: partReach.laser, color: '#f0d381', dash: [3, 5] },
  ];
  if (radar) bands.push({ label: 'Search radar vs frigate', short: 'Radar', km: radarKm * gain, color: sourceInk.Radar, dash: [4, 3] });
  if (sweeping) bands.push({ label: 'Active pulse', short: 'Pulse', km: HELM_HORIZON_KM, color: sourceInk.Pulse, dash: [9, 3] });
  if (loaded(g)) bands.push({ label: 'Missiles', short: 'Missiles', km: tacticalReach.missile, color: '#ffaf79', dash: [4, 6] });
  return { bands, gain, radar, sweeping, probe: g.equipment?.drone && probeLeft(g, now) ? g.probe : undefined };
}

export function pulse(g: Game, now: number): Did {
  if (!g.equipment?.pulse || rechargeIn(g, now)) return no('Scanner unavailable.');
  return did({ ...g, lastSweep: now }, 'Active sweep started.');
}

export function deploy(g: Game, probe: ProbeFlight): Did {
  if (!g.equipment?.drone || !g.inPort || g.world !== probe.world || probeLeft(g, probe.since))
    return no('Launch a ready drone at a station.');
  return did({ ...g, probe }, 'Sensor drone deployed.');
}
