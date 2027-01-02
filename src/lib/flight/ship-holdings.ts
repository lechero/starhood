import * as v from 'valibot';
import { random } from '../world/random';
import type { Bill, Material } from './ship-industry';
import { localSites } from './ship-sites';
import { designFor, stationOf, type Design, type Port } from './ship-stations';

// Stations as property: what a share of one costs, what it pays, and what an
// owner can build there. All of it is game balance for the /ship save. A
// station keeps the market's clock, so running the voyage fast pays nothing.

// Full price and full takings a shift, before the world and the site count.
const book: Record<Design, { worth: number; takings: number; ore: number; needs: readonly Material[]; goods: string }> =
  {
    relay: { worth: 9000, takings: 150, ore: 15, needs: ['metal', 'pgm'], goods: 'Array spares' },
    research: { worth: 12000, takings: 190, ore: 15, needs: ['ice', 'pgm'], goods: 'Core samples' },
    rescue: { worth: 14000, takings: 200, ore: 15, needs: ['ice', 'hydrate'], goods: 'Medical kits' },
    depot: { worth: 15000, takings: 255, ore: 25, needs: ['ice', 'hydrate'], goods: 'Cryogen flasks' },
    habitat: { worth: 18000, takings: 300, ore: 15, needs: ['ice', 'basalt'], goods: 'Garden produce' },
    mining: { worth: 20000, takings: 330, ore: 40, needs: ['basalt', 'metal'], goods: 'Refined ingots' },
    terminal: { worth: 24000, takings: 400, ore: 20, needs: ['basalt', 'metal'], goods: 'Bonded freight' },
    logistics: { worth: 26000, takings: 440, ore: 20, needs: ['metal', 'basalt'], goods: 'Sorted parcels' },
    drydock: { worth: 30000, takings: 500, ore: 20, needs: ['metal', 'hydrate'], goods: 'Rebuilt thrusters' },
    foundry: { worth: 34000, takings: 570, ore: 35, needs: ['metal', 'basalt'], goods: 'Drive castings' },
    shipyard: { worth: 42000, takings: 700, ore: 20, needs: ['metal', 'basalt'], goods: 'Hull frames' },
    // None of these circles a world Aurora trades at, so nobody has sold a share of one yet.
    roadstead: { worth: 11000, takings: 180, ore: 15, needs: ['metal', 'ice'], goods: 'Mooring gear' },
    bunker: { worth: 19000, takings: 320, ore: 20, needs: ['ice', 'metal'], goods: 'Hydrogen flasks' },
    freeyard: { worth: 46000, takings: 760, ore: 20, needs: ['metal', 'basalt'], goods: 'Keel sections' },
    torus: { worth: 38000, takings: 620, ore: 15, needs: ['ice', 'basalt'], goods: 'Garden produce' },
    deepwatch: { worth: 15000, takings: 230, ore: 15, needs: ['metal', 'pgm'], goods: 'Mirror blanks' },
    raft: { worth: 7000, takings: 130, ore: 15, needs: ['ice', 'metal'], goods: 'Salvaged fittings' },
    collider: { worth: 52000, takings: 700, ore: 15, needs: ['metal', 'pgm'], goods: 'Magnet coils' },
    helios: { worth: 16000, takings: 240, ore: 15, needs: ['metal', 'pgm'], goods: 'Mirror blanks' },
    sunfarm: { worth: 28000, takings: 470, ore: 15, needs: ['ice', 'basalt'], goods: 'Garden produce' },
    shiplot: { worth: 12000, takings: 220, ore: 15, needs: ['metal', 'ice'], goods: 'Salvaged fittings' },
    mothballs: { worth: 9000, takings: 140, ore: 15, needs: ['metal', 'ice'], goods: 'Salvaged fittings' },
    hullworks: { worth: 36000, takings: 600, ore: 30, needs: ['metal', 'basalt'], goods: 'Hull frames' },
    buoy: { worth: 900, takings: 10, ore: 5, needs: ['metal', 'pgm'], goods: 'Spare lamps' },
    icehall: { worth: 30000, takings: 480, ore: 20, needs: ['ice', 'metal'], goods: 'Hydrogen flasks' },
    ferryhead: { worth: 32000, takings: 520, ore: 20, needs: ['metal', 'basalt'], goods: 'Hydrogen flasks' },
    pumpmast: { worth: 34000, takings: 540, ore: 20, needs: ['metal', 'ice'], goods: 'Hydrogen flasks' },
    longdock: { worth: 44000, takings: 720, ore: 20, needs: ['metal', 'pgm'], goods: 'Hull frames' },
    lamphouse: { worth: 4000, takings: 40, ore: 5, needs: ['metal', 'ice'], goods: 'Spare lamps' },
  };
// Traffic is thickest round Earth. Far stations are cheap and pay a little
// better for what they cost, if she will make the trip.
const trade: Record<string, readonly [worth: number, takings: number]> = {
  earth: [1.25, 1.2],
  moon: [1, 1],
  mars: [1.05, 1.05],
  mercury: [0.8, 0.85],
  venus: [0.9, 0.95],
};
const outer = [0.7, 0.8] as const;
export const goodsOf = (port: Port) => book[designFor(port)].goods;
export const needsOf = (port: Port) => book[designFor(port)].needs;

export const parts = ['docks', 'hangar', 'plant'] as const;
export type StationPart = (typeof parts)[number];
export const stationParts: Record<StationPart, { name: string; text: string; rate: number; cost: Bill }> = {
  docks: {
    name: 'Docking arms',
    text: 'More berths, more traffic. Takings rise by 30%.',
    rate: 0.18,
    cost: { metal: 120, basalt: 80 },
  },
  hangar: {
    name: 'Lighter bay',
    text: 'One more cargo lighter for jobs round this world, free of charter fees.',
    rate: 0.14,
    cost: { metal: 160, hydrate: 40 },
  },
  plant: {
    name: 'Ore line',
    text: 'Works local ground every shift and stores the material for Aurora.',
    rate: 0.12,
    cost: { basalt: 120, metal: 80 },
  },
};
export const maxStationTier = 3;
export const CONTROL = 51;
// What a buyer gives for a share, against what it is worth.
export const RESALE = 0.85;
const BIN = 500;
// Three hours of the market clock. Partners hold no money for longer.
export const awayShifts = 90;

const tier = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(maxStationTier));
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const holding = v.object({
  // Hundredths of the station.
  share: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  tiers: v.object({ docks: tier, hangar: tier, plant: tier }),
  // Material the ore line has put by, in kg.
  stock: v.pipe(amount, v.maxValue(BIN * maxStationTier)),
  // Credits spent on building here. Half of them count toward its worth.
  invested: amount,
});
export type Holding = v.InferOutput<typeof holding>;
export const holdingsSchema = v.record(
  v.pipe(
    v.string(),
    v.check((key) => !!stationOf(key)),
  ),
  holding,
);
export type Holdings = v.InferOutput<typeof holdingsSchema>;
export const noHolding: Holding = { share: 0, tiers: { docks: 0, hangar: 0, plant: 0 }, stock: 0, invested: 0 };
export const holdingAt = (holdings: Holdings, key: string): Holding => holdings[key] ?? noHolding;
export const inControl = (h: Holding) => h.share >= CONTROL;

const round = (n: number, to: number) => Math.round(n / to) * to;
// No two stations are worth quite the same. Each keeps its own figure.
const terms = new Map<string, { worth: number; takings: number }>();
function termsOf(key: string) {
  let found = terms.get(key);
  if (!found) {
    const port = stationOf(key)!;
    const [worth, takings] = trade[port.id] ?? outer;
    const roll = random('station-book/' + key);
    const { worth: price, takings: gross } = book[designFor(port)];
    found = {
      worth: round(price * worth * (0.9 + 0.2 * roll()), 100),
      takings: round(gross * takings * (0.9 + 0.2 * roll()), 5),
    };
    terms.set(key, found);
  }
  return found;
}
export const worthOf = (key: string, h: Holding) => termsOf(key).worth + Math.round(h.invested / 2);
export const takingsOf = (key: string, h: Holding, docks = h.tiers.docks) =>
  Math.round(termsOf(key).takings * (1 + 0.3 * docks));
/** What a holding pays its owner each shift. */
export const dividendOf = (key: string, h: Holding) => Math.floor((takingsOf(key, h) * h.share) / 100);
export const buyPrice = (key: string, h: Holding, points: number) => Math.ceil((worthOf(key, h) * points) / 100);
export const sellPrice = (key: string, h: Holding, points: number) =>
  Math.floor((worthOf(key, h) * points * RESALE) / 100);

/** The ground an ore line works: the richest charted site of its world. */
export function oreOf(key: string): Material {
  const sites = localSites(stationOf(key)!.id).filter((site) => !site.hidden);
  return sites.reduce((a, b) => (b.reserve > a.reserve ? b : a)).material;
}
export const oreRate = (key: string, level: number) => book[designFor(stationOf(key)!)].ore * level;
export const binOf = (h: Holding) => BIN * h.tiers.plant;

export function partBill(key: string, h: Holding, part: StationPart): { credits: number; cost: Bill } {
  const level = h.tiers[part] + 1;
  const cost: Bill = {};
  for (const [material, kg] of Object.entries(stationParts[part].cost) as [Material, number][])
    cost[material] = kg * level;
  return { credits: round(termsOf(key).worth * stationParts[part].rate * level, 10), cost };
}

/** The shares, bays and stores that every shift pays or fills. */
export function shiftHoldings(holdings: Holdings, turns: number): { holdings: Holdings; paid: number } {
  const count = Math.min(turns, awayShifts);
  let paid = 0,
    next = holdings;
  for (const [key, h] of Object.entries(holdings)) {
    paid += dividendOf(key, h) * count;
    // Partners sell the ore of a station she does not control.
    const stock = inControl(h)
      ? Math.min(Math.max(binOf(h), h.stock), h.stock + oreRate(key, h.tiers.plant) * count)
      : h.stock;
    if (stock !== h.stock) next = { ...next, [key]: { ...h, stock } };
  }
  return { holdings: next, paid };
}
export const incomeOf = (holdings: Holdings) =>
  Object.entries(holdings).reduce((sum, [key, h]) => sum + dividendOf(key, h), 0);

/** The lighters her own stations keep round a world. */
export function lightersAt(holdings: Holdings, world: string) {
  return Object.entries(holdings).flatMap(([key, h]) => {
    const port = stationOf(key);
    if (port?.id !== world || !inControl(h)) return [];
    return Array.from({ length: h.tiers.hangar }, (_, i) => ({
      id: 'lighter/' + key + '/' + (i + 1),
      station: key,
      name: port.name + ' · L' + (i + 1),
    }));
  });
}
