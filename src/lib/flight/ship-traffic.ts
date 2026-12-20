import { buyers, podKg, sources, type Market, type Source } from './ship-freight';

// Each exchange has a rescue centre and a freight pier in the support orbit.
// The first eight slots are reserved for flight guidance.
export const hubs = [
  { world: 'earth', port: 'gateway', slot: 12, rescue: 'Helix Haven', pier: 'Crown Pier', line: 'Kestrel' },
  { world: 'moon', port: 'selene', slot: 10, rescue: 'Luna Watch', pier: 'Dawn Quay', line: 'Swift' },
  { world: 'mars', port: 'ares', slot: 8, rescue: 'Ember Point', pier: 'Argyre Dock', line: 'Osprey' },
] as const;
export type Hub = (typeof hubs)[number];
export const localHub = (world: string) => hubs.find((h) => h.world === world);

export const shiftMs = 120000;
export const shiftsPerCall = 3;
type Clock = { shift: number; nextMs: number; aided?: Partial<Record<Market, number>> };
export const cycleAt = (clock: Clock) => Math.floor(clock.shift / shiftsPerCall);
export const rescued = (clock: Clock, port: Market) => clock.aided?.[port] === cycleAt(clock);
export function trafficClock(clock: Clock, now: number) {
  const ms = Math.max(0, Math.min(shiftMs, clock.nextMs - now));
  const untilCall = ms + (shiftsPerCall - 1 - (clock.shift % shiftsPerCall)) * shiftMs;
  return { progress: 1 - ms / shiftMs, seconds: Math.ceil(ms / 1000), callSeconds: Math.ceil(untilCall / 1000) };
}

const incidents = [
  { title: 'Coolant failure', source: 'ice', reason: 'A ruptured cooling loop has shut down the habitat radiators.' },
  {
    title: 'Hull breach',
    source: 'quarry',
    reason: 'A debris strike tore through the outer shield. Crews need basalt for new panels.',
  },
  {
    title: 'Water emergency',
    source: 'shackleton',
    reason: 'A failed recycling pump has left the crew on emergency rations.',
  },
  {
    title: 'Stranded crew',
    source: 'tranquility',
    reason: 'A disabled ferry is sheltering in the service bay. Its food stores are empty.',
  },
  {
    title: 'Broken moorings',
    source: 'driver',
    reason: 'The cargo locks have sheared. The repair team needs metal for new clamps.',
  },
] as const satisfies readonly { title: string; source: Source; reason: string }[];

export function incident(port: Market, cycle: number) {
  const index = buyers.indexOf(port) + cycle;
  const pods = 2 + (index % 3);
  return { ...incidents[index % incidents.length], pods, kg: pods * podKg, reward: 950 + 250 * pods };
}

// One independent inbound shipment per terminal per shift. The previous
// manifest is part of the current shelf stock and is consumed within one
// shift (50–100 kg). No replay loop is needed after a long absence.
export function manifest(port: Market, shift: number) {
  const line = buyers.indexOf(port);
  return { source: sources[(shift + 2 * line) % sources.length], kg: (1 + ((shift + line) % 2)) * podKg };
}
