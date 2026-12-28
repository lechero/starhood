// The chart and inspection controls can read this table without loading a mesh.
// The mount is the centre of the ship's working gear in the 400-unit hull frame.
// A drive pair is measured out from the keel. The collar always meets x = -200.
type Plan = {
  tool: string;
  mount: [x: number, y: number, z: number];
  range: number;
  paint: number;
  trim: number;
  drives: [offset: number, height: number, radius: number][];
};

export const merchantPlans = {
  verdancy: {
    tool: 'Gardens',
    mount: [6, -37, 20],
    range: 270,
    paint: 0x21956a,
    trim: 0xc3eb72,
    drives: [[32, -5, 14]],
  },
  riveter: { tool: 'Jaws', mount: [133, -32, 4], range: 223, paint: 0xcf3b25, trim: 0xffb03d, drives: [[44, 0, 20]] },
  brinicle: {
    tool: 'Ice rake',
    mount: [141, 0, -6],
    range: 342,
    paint: 0x2d68ba,
    trim: 0x71ecff,
    drives: [
      [36, 8, 15],
      [72, 0, 11],
    ],
  },
  thawline: {
    tool: 'Freezers',
    mount: [4, -43, 9],
    range: 235,
    paint: 0x22b4c6,
    trim: 0xff773f,
    drives: [[30, 0, 13]],
  },
  aureole: {
    tool: 'Scoops',
    mount: [69, -51, -2],
    range: 216,
    paint: 0xea8b1e,
    trim: 0x36dac9,
    drives: [[32, -3, 14]],
  },
  'lee-shore': {
    tool: 'Balloons',
    mount: [36, -39, 38],
    range: 313,
    paint: 0x168485,
    trim: 0xffc73c,
    drives: [[40, -8, 15]],
  },
  annealer: {
    tool: 'Kiln',
    mount: [54, 0, 26],
    range: 266,
    paint: 0xb44e23,
    trim: 0xffbb46,
    drives: [
      [26, 0, 12],
      [50, 0, 8],
    ],
  },
  penumbra: { tool: 'Shade', mount: [66, -36, 52], range: 260, paint: 0x5c468d, trim: 0xf8b947, drives: [[39, 2, 15]] },
  talus: {
    tool: 'Crusher',
    mount: [93, 0, 20],
    range: 222,
    paint: 0xe9a41e,
    trim: 0x8e66c5,
    drives: [
      [41, 0, 19],
      [73, -6, 11],
    ],
  },
  capstan: { tool: 'Winches', mount: [2, -40, 4], range: 251, paint: 0xbc4723, trim: 0xffc641, drives: [[42, 0, 21]] },
  lodestone: { tool: 'Magnets', mount: [25, 0, 7], range: 274, paint: 0x4365c9, trim: 0x6ad9ff, drives: [[30, 0, 16]] },
  lamplighter: {
    tool: 'Beacon',
    mount: [-31, 0, 56],
    range: 182,
    paint: 0xf4af1c,
    trim: 0xff483a,
    drives: [
      [32, -5, 14],
      [59, -9, 9],
    ],
  },
  jackdaw: {
    tool: 'Cutters',
    mount: [134, -19, 3],
    range: 248,
    paint: 0x823976,
    trim: 0x52e6c6,
    drives: [[31, 0, 15]],
  },
  'spare-hand': {
    tool: 'Slip',
    mount: [72, -28, 4],
    range: 320,
    paint: 0x26867e,
    trim: 0xe57938,
    drives: [
      [42, 0, 17],
      [72, -5, 11],
    ],
  },
} satisfies Record<string, Plan>;

export type MerchantId = keyof typeof merchantPlans;
