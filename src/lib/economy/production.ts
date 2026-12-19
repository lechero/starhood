import { terminals, type Bin, type Good } from './traffic';

// A shift is six hours. Some lines extract local ice or ore, with imported
// supplies supporting the operation. Only goods on the shelves can be used.
export type Materials = Partial<Record<Good, number>>;
type Recipe = { name: string; output: Good; inputs: Good[] };
const recipes: Record<string, Recipe[]> = {
  earth: [
    { name: 'Assembly works', output: 'Machinery', inputs: ['Metals'] },
    { name: 'Water lift', output: 'Water', inputs: ['Propellant'] },
  ],
  moon: [{ name: 'Electrolysis', output: 'Propellant', inputs: ['Water'] }],
  mars: [{ name: 'Hydroponics', output: 'Food', inputs: ['Water'] }],
  venus: [{ name: 'Cloud farms', output: 'Food', inputs: ['Machinery', 'Propellant'] }],
  mercury: [{ name: 'Solar foundry', output: 'Metals', inputs: ['Ore', 'Food'] }],
  ceres: [{ name: 'Ice extraction', output: 'Water', inputs: ['Machinery', 'Food'] }],
  vesta: [{ name: 'Strip mine', output: 'Ore', inputs: ['Propellant', 'Food'] }],
  psyche: [{ name: 'Metal refinery', output: 'Metals', inputs: ['Machinery', 'Water'] }],
  pallas: [{ name: 'Ore extraction', output: 'Ore', inputs: ['Food', 'Propellant'] }],
};

function input(bins: Bin[], good: Good, amount?: number) {
  const bin = bins.find((b) => b.good === good)!;
  const tonnes = amount ?? -bin.rate / 4;
  return { bin, tonnes, missing: Math.max(0, tonnes - bin.stock) };
}

export function materials(bins: Bin[], inputs: Materials) {
  return (Object.keys(inputs) as Good[]).map((good) => input(bins, good, inputs[good]));
}

export function productionLines(index: number, bins: Bin[]) {
  return recipes[terminals[index].body].map((recipe) => {
    const bin = bins.find((b) => b.good === recipe.output)!;
    const output = bin.rate / 4;
    const inputs = recipe.inputs.map((g) => input(bins, g));
    const status =
      bin.stock + bin.inbound + output > 2 * bin.target
        ? 'full'
        : inputs.some((i) => i.missing > 0)
          ? 'starved'
          : 'running';
    return { name: recipe.name, bin, output, inputs, status };
  });
}

export function produce(index: number, bins: Bin[]) {
  const lines = productionLines(index, bins);
  for (const line of lines) {
    if (line.status !== 'running') continue;
    for (const input of line.inputs) input.bin.stock -= input.tonnes;
    line.bin.stock += line.output;
  }
  // Other imports support the settlement itself. A stopped line must
  // never drain its feedstock a second time as civilian consumption.
  for (const b of bins)
    if (
      b.rate < 0 &&
      !terminals[index].yardImports?.includes(b.good) &&
      !lines.some((line) => line.inputs.some((i) => i.bin === b))
    )
      b.stock = Math.max(0, b.stock + b.rate / 4);
}
