// The keys of the plot, in one table for the handler and for the card that
// explains them.
export type PlotCommand =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'in'
  | 'out'
  | 'fit'
  | 'Top'
  | 'Tilted'
  | 'Side'
  | 'scale'
  | 'flight'
  | 'flight-back'
  | 'group'
  | 'group-back'
  | 'carrier'
  | 'keys';
const table: Record<string, PlotCommand> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  '+': 'in',
  '=': 'in',
  '-': 'out',
  _: 'out',
  f: 'fit',
  '1': 'Top',
  '2': 'Tilted',
  '3': 'Side',
  l: 'scale',
  n: 'flight',
  N: 'flight-back',
  g: 'group',
  G: 'group-back',
  c: 'carrier',
  '?': 'keys',
};
export function plotCommand(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const { key } = event;
  return Object.hasOwn(table, key)
    ? table[key]
    : Object.hasOwn(table, key.toLowerCase())
      ? table[key.toLowerCase()]
      : undefined;
}
export const keyHelp: readonly (readonly [keys: string, what: string])[] = [
  ['← → ↑ ↓', 'Turn and tilt'],
  ['+ −', 'Zoom'],
  ['F', 'Fit the battle'],
  ['1 2 3', 'Top down, tilted, from the side'],
  ['L', 'Draw everything to scale'],
  ['N', 'Next flight, with Shift the one before'],
  ['G', 'Next group, with Shift the one before'],
  ['C', 'Back to the carrier'],
];
