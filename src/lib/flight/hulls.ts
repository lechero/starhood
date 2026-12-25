import type { Class } from './registry';

// The plan of each class for the chart's flat markers: the half beam at a
// few stations from stern to bow, kept simple so it reads at marker size.
export const lines: Record<Class, [number, number][]> = {
  Hauler: [
    [10, 24],
    [28, 34],
    [49, 34],
    [59, 13],
    [176, 13],
    [186, 21],
    [218, 21],
    [231, 12],
  ],
  Courier: [
    [10, 19],
    [38, 24],
    [79, 17],
    [117, 11],
    [183, 16],
    [228, 5],
  ],
  Tanker: [
    [8, 24],
    [40, 31],
    [56, 10],
    [173, 10],
    [192, 23],
    [215, 20],
    [232, 8],
  ],
  Prospector: [
    [9, 19],
    [27, 38],
    [76, 38],
    [111, 26],
    [135, 26],
    [162, 15],
  ],
  'Bulk freighter': [
    [8, 39],
    [35, 43],
    [45, 16],
    [183, 16],
    [195, 29],
    [226, 28],
    [235, 15],
  ],
  Liner: [
    [7, 29],
    [28, 34],
    [88, 34],
    [164, 25],
    [204, 21],
    [230, 10],
    [236, 2],
  ],
  Cutter: [
    [17, 34],
    [39, 42],
    [84, 29],
    [119, 25],
    [169, 32],
    [209, 17],
    [228, 6],
  ],
  Frigate: [
    [12, 23],
    [30, 25],
    [32, 43],
    [45, 43],
    [103, 22],
    [145, 20],
    [214, 8],
    [236, 2],
  ],
  Destroyer: [
    [6, 30],
    [54, 31],
    [86, 19],
    [142, 19],
    [163, 25],
    [202, 20],
    [227, 11],
    [235, 11],
  ],
  Cruiser: [
    [8, 38],
    [42, 44],
    [112, 44],
    [128, 32],
    [172, 32],
    [209, 20],
    [232, 8],
  ],
  Carrier: [
    [6, 52],
    [165, 52],
    [184, 46],
    [212, 46],
    [218, 37],
    [218, 20],
    [236, 14],
  ],
};
export function outline(hull: Class) {
  const edge = lines[hull];
  return [
    ...edge,
    ...edge
      .slice()
      .reverse()
      .map(([x, y]) => [x, -y]),
  ]
    .map(([x, y]) => x + ',' + y)
    .join(' ');
}
