// What makes one person of /uncharted look like nobody else: plain numbers
// and words, and no 3D code. `bust.ts` sculpts a bust from a look, and
// `looks.ts` has one for everybody ashore and aboard.
//
// Sizes are shares of an ordinary adult: 1 is ordinary, 0.85 is small and
// 1.15 is large, unless a line says otherwise.

export type Face = {
  /** Width of the skull and the face. */
  wide: number;
  /** Length from the eyes to the chin. */
  long: number;
  /** Width at the corners of the jaw. */
  jaw: number;
  chin: number;
  /** Flesh on the cheeks. */
  cheeks: number;
  /** Cheekbones. */
  bones: number;
  /** The ridge over the eyes. */
  brow: number;
  nose: number;
  noseWide: number;
  /** How far the nose stands out. */
  noseOut: number;
  lips: number;
  mouth: number;
  eyes: number;
  /** How far apart the eyes are. */
  apart: number;
  /** How far the outer corners rise, in radians. */
  tilt: number;
  /** How far the lids open. */
  lids: number;
  /** A fold over the upper lid, 0 to 1. */
  fold: number;
  ears: number;
  /** -1 a mouth turned down, 1 a broad smile. */
  smile: number;
  /** Thickness of the eyebrows. 0 has none. */
  brows: number;
  /** How the brows lie, in radians: above 0 the inner ends are low, as on a stern face. */
  stern: number;
};

export type HairStyle =
  | 'bald'
  | 'buzz'
  | 'crop'
  | 'part'
  | 'quiff'
  | 'mop'
  | 'fade'
  | 'bob'
  | 'long'
  | 'wavy'
  | 'bun'
  | 'updo'
  | 'topknot'
  | 'ponytail'
  | 'braid'
  | 'afro'
  | 'curls'
  | 'locs'
  | 'locs-back'
  | 'rows'
  | 'fringe';
export type Hair = {
  style: HairStyle;
  paint: number;
  /** How grey, 0 to 1. Left out: by age. */
  grey?: number;
  /** How far the hairline has gone back, 0 to 1. */
  back?: number;
  /** A fringe over the forehead. */
  bangs?: boolean;
};
export type Beard = 'stubble' | 'moustache' | 'goatee' | 'short' | 'full' | 'long' | 'chops';

export type Collar = 'crew' | 'stand' | 'shirt' | 'open' | 'roll' | 'high' | 'lapel' | 'wide';
export type Outfit = {
  collar: Collar;
  paint: number;
  /** Collar, piping and cuffs. */
  trim?: number;
  /** What shows in an open collar. Left out: skin. */
  shirt?: number;
  /** A line of the trim colour down the front. */
  piping?: boolean;
  /** Boards on the shoulders, in this colour. */
  boards?: number;
  /** The shoulders and the top of the chest in another colour. */
  yoke?: number;
  /** A flap on the left of the chest. */
  pocket?: boolean;
  /** Two rows of buttons, or one, in this colour. */
  buttons?: { paint: number; rows: 1 | 2 };
  /** A patch on the chest, in this colour. */
  patch?: number;
  /** How the cloth lies: 'knit' is thick and soft, 'padded' has seams across. */
  cloth?: 'plain' | 'knit' | 'padded' | 'leather';
};
/** What is worn over the outfit. */
export type Over =
  | { kind: 'apron'; paint: number; strap?: number }
  | { kind: 'vest'; paint: number; trim?: number; padded?: boolean; bright?: number }
  | { kind: 'strap'; paint: number };

/** What somebody wears on the head or carries where a bust shows it. */
export type Kit =
  | 'headset'
  | 'glasses'
  | 'round-glasses'
  | 'half-glasses'
  | 'shades-up'
  | 'eyeshade'
  | 'goggles-up'
  | 'headlamp'
  | 'watch-cap'
  | 'knit-cap'
  | 'peaked-cap'
  | 'flat-cap'
  | 'cook-cap'
  | 'flight-cap'
  | 'bandana'
  | 'head-wrap'
  | 'headscarf'
  | 'ear-defenders'
  | 'respirator'
  | 'neck-ring'
  | 'scarf'
  | 'neckerchief'
  | 'towel'
  | 'lanyard'
  | 'key'
  | 'counter'
  | 'chronometer'
  | 'seal'
  | 'tags'
  | 'loupe'
  | 'plugs'
  | 'pencil'
  | 'stylus'
  | 'pens'
  | 'spoon'
  | 'ladle'
  | 'wrench'
  | 'book'
  | 'ribbons'
  | 'pin'
  | 'earrings'
  | 'chart-tube';

/** The room behind a portrait. */
export type Backdrop =
  | 'highport'
  | 'shackleton'
  | 'phobos-yard'
  | 'occator'
  | 'ishtar'
  | 'terminator'
  | 'rheasilvia'
  | 'psyche-deep'
  | 'pallas-freehold'
  | 'exchange'
  | 'shipping'
  | 'ship';

export type Look = {
  /** Years. It sets the folds of the face and, where the hair says nothing, how grey it is. */
  age: number;
  /** 0.85 slight, 1 ordinary, 1.3 heavy. */
  build: number;
  /** Width of the shoulders, as a share. */
  shoulders: number;
  /** Fullness of the chest, 0 to 1. */
  chest?: number;
  skin: number;
  eyes: number;
  face: Partial<Face>;
  hair: Hair;
  beard?: Beard;
  outfit: Outfit;
  over?: Over;
  kit: readonly Kit[];
  /** One colour for the kit that has a colour of its own: a scarf, a cap, a wrap. */
  kitPaint?: number;
  /** How the head sits on the body, in radians: to its own left, down, and tilted to its own right. */
  head?: readonly [turn: number, nod: number, tilt: number];
  /** How far the body is turned to its own left, in radians. */
  turn?: number;
  backdrop: Backdrop;
};

export const plainFace: Face = {
  wide: 1,
  long: 1,
  jaw: 1,
  chin: 1,
  cheeks: 1,
  bones: 1,
  brow: 1,
  nose: 1,
  noseWide: 1,
  noseOut: 1,
  lips: 1,
  mouth: 1,
  eyes: 1,
  apart: 1,
  tilt: 0.05,
  lids: 1,
  fold: 0.6,
  ears: 1,
  smile: 0.15,
  brows: 1,
  stern: 0,
};
