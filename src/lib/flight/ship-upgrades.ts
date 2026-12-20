import { legSeconds, handlingTime, capacity } from './ship-freight';
import { beltSite, type Mine } from './ship-belt';
import { callSign, type Fleet, type Petrel } from './ship-dispatch';
import { account, recordEntry, driveSpeed, transferSpeed, shieldRate } from './ship-economy';
import { extractionRate, storageLimit, survey, type Mining } from './ship-mining';

export type Asset = 'aurora' | Petrel | Mine['id'];
export const equipment = {
  lift: { name: 'Magnetic lifters', description: 'Speed up pod transfers to and from F deck.', cost: 1000 },
  shield: {
    name: 'Shield capacitors',
    description: 'Recharge Aurora’s field faster while the shield circuit is online.',
    cost: 1800,
  },
  drive: { name: 'Transfer drive', description: 'Reduce flight time on every leg, including recovery.', cost: 900 },
  handler: { name: 'Cargo servos', description: 'Load and unload faster at bases, mines and ports.', cost: 600 },
  drill: { name: 'Rotary cutters', description: 'Extract more ore each hour of flight time.', cost: 750 },
  silo: { name: 'Storage silos', description: 'Keep the rig running longer before the bin fills.', cost: 500 },
};
export type Part = keyof typeof equipment;
export const partsFor = (asset: Asset): readonly Part[] =>
  asset === 'aurora' ? ['lift', 'shield'] : typeof asset === 'number' ? ['drive', 'handler'] : ['drill', 'silo'];
export const assetName = (asset: Asset) =>
  asset === 'aurora' ? 'Aurora' : typeof asset === 'number' ? callSign(asset) : beltSite(asset)!.name;
function system(asset: Asset, part: Part) {
  if (part === 'lift' || part === 'shield') return part;
  if (typeof asset === 'number' && (part === 'drive' || part === 'handler')) return `${part}${asset}` as const;
}
export function rank(fleet: Fleet, mining: Mining, asset: Asset, part: Part) {
  if (typeof asset === 'string' && asset !== 'aurora' && (part === 'drill' || part === 'silo'))
    return mining[asset]?.[part] ?? 0;
  const key = system(asset, part);
  return key ? (fleet.exchange.upgrades[key] ?? 0) : 0;
}
export function performanceAt(asset: Asset, part: Part, level: number) {
  switch (part) {
    case 'shield':
      return shieldRate(level) + '% / s';
    case 'drill':
      return extractionRate(beltSite(String(asset))!, level) + ' kg/h';
    case 'silo':
      return storageLimit(level) + ' kg';
    case 'drive':
      return +(legSeconds / driveSpeed(level)).toFixed(1) + ' s / leg';
    case 'handler':
      return +(handlingTime(capacity, false) / transferSpeed(level)).toFixed(1) + ` s / ${capacity} pods`;
    case 'lift':
      return +(handlingTime(capacity, true) / transferSpeed(level)).toFixed(1) + ` s / ${capacity} pods`;
  }
}
export const priceFor = (part: Part, level: number) => equipment[part].cost * (level + 1);
export type Purchase = { asset: Asset; part: Part; level: number };

// Charge the displayed tier only. A stale confirmation cannot purchase
// another level. Settle the old production rate before replacing a rig.
export function purchase(fleet: Fleet, mining: Mining, elapsed: number, request: Purchase): Fleet {
  const { asset, part, level } = request;
  if (!partsFor(asset).includes(part) || rank(fleet, mining, asset, part) !== level || level >= 2) return fleet;
  const cost = priceFor(part, level);
  if (cost > account(fleet, mining).balance) return fleet;
  const tier = level === 0 ? 1 : 2;
  const key = system(asset, part);
  const e = fleet.exchange;
  let upgrades = e.upgrades;
  if (key) upgrades = { ...upgrades, [key]: tier };
  else {
    const site = beltSite(String(asset));
    if (!site || (part !== 'drill' && part !== 'silo')) return fleet;
    const before = survey(mining, site, elapsed);
    if (!before.remaining) return fleet;
    mining[site.id] = {
      sold: 0,
      ...mining[site.id],
      extracted: before.total,
      started: before.active ? elapsed : null,
      [part]: tier,
    };
  }
  const exchange = recordEntry(
    { ...e, spent: e.spent + cost, upgrades },
    { kind: 'Upgrade', change: -cost, text: assetName(asset) + ' · ' + equipment[part].name + ' ' + tier },
  );
  return { ...fleet, exchange };
}
