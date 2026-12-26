import { keepers, towns, type KeeperId } from './towns';
import { placeIds, townIds, type PlaceId, type TownId } from './types';

// The port as a street of parts. A ground is the painted background of a port.
// On it stand the posts a captain steps into, each a picture of its own, with
// its keeper at the door and loose props around. This file is the one table of
// that kit: the dress a port wears, where each post stands in a wide and in a
// tall view, and what every file is called, how large it is and what it may
// weigh. `docs/UNCHARTED-ART.md` says how the pictures are drawn, and its
// templates are drawn from the numbers here (`port-kit-sheets.ts`).
//
// Words only, so the page can read it without loading a picture.

export const framings = ['wide', 'tall'] as const;
/** Wide for a view wider than tall, tall for a phone held upright. */
export type Framing = (typeof framings)[number];

/** A spot on a ground where a post stands. */
export interface Lot {
  id: string;
  /** The foot point, in percent from the left and from the top of the picture. */
  x: number;
  y: number;
  /** How large a post stands here: 1 is full size. */
  size: number;
}

export interface Frame {
  /** The full picture, in pixels. The small one is half each way. */
  width: number;
  height: number;
  /** What no window cuts away, in percent of the picture: left, top, right, bottom. */
  safe: readonly [number, number, number, number];
  /** The horizon, in percent from the top. */
  horizon: number;
  /** The canvas of a full-size post, in percent of the picture's width. */
  post: number;
  /** Room under a foot point for the name the page writes there, in percent of the picture's height. */
  plate: number;
  lots: readonly Lot[];
}

// A wide picture fills a window of 4∶3 with an eighth of its width lost on each
// side, and one of 21∶9 with 12% of its height lost above and below. A tall one
// loses an eighth above and below on a tablet, and 9% a side on a long phone.
export const frames: Record<Framing, Frame> = {
  wide: {
    width: 1920,
    height: 1080,
    safe: [12.5, 12, 87.5, 88],
    horizon: 34,
    post: 20,
    plate: 6,
    lots: [
      { id: 'g1', x: 24, y: 42, size: 0.75 },
      { id: 'g2', x: 50, y: 42, size: 0.75 },
      { id: 'g3', x: 76, y: 42, size: 0.75 },
      { id: 'f1', x: 24, y: 80, size: 1 },
      { id: 'f2', x: 50, y: 80, size: 1 },
      { id: 'f3', x: 76, y: 80, size: 1 },
    ],
  },
  tall: {
    width: 1080,
    height: 1920,
    safe: [9, 12.5, 91, 87.5],
    horizon: 28,
    post: 38,
    plate: 4,
    lots: [
      { id: 'a1', x: 28, y: 38, size: 0.8 },
      { id: 'a2', x: 72, y: 38, size: 0.8 },
      { id: 'b1', x: 28, y: 60, size: 0.9 },
      { id: 'b2', x: 72, y: 60, size: 0.9 },
      { id: 'c1', x: 28, y: 83, size: 1 },
      { id: 'c2', x: 72, y: 83, size: 1 },
    ],
  },
};

/** The canvas every post is drawn on, in pixels. */
export const postCanvas = {
  side: 768,
  /** The ground line: the door stands on it. */
  ground: 700,
  /** The middle of the door. */
  door: 384,
  /** Nothing solid lies outside this: left, top, right, bottom. */
  solid: [24, 40, 744, 700] as const,
  /** A soft shadow may reach this far down. */
  shadow: 730,
  doorWide: 160,
  /** A door is 1.25 adults high. */
  doorHigh: 300,
  adult: 240,
  /** A keeper stands beside the door, their middle here and their boots on the ground line. */
  keeper: 540,
};

/** The canvas of a standing figure, in pixels. Its width is what the figure needs, and no more than `wide`. */
export const figureCanvas = { height: 480, wide: 260, clear: 8, heads: 7.5 };

/** The colours every picture is mixed from. A port's own colour is `ink` in towns.ts. */
export const palette = {
  ink: '#050A14',
  steel: '#233E59',
  ivory: '#F2E8D5',
  glass: '#8BE4FF',
  lamp: '#FFB765',
  hazard: '#E5484D',
};

export const dresses = ['core', 'works', 'frontier'] as const;
/** One of the three looks a post and a room come in. */
export type Dress = (typeof dresses)[number];

export const dressOf: Record<TownId, Dress> = {
  highport: 'core',
  shackleton: 'core',
  'phobos-yard': 'core',
  terminator: 'works',
  rheasilvia: 'works',
  'psyche-deep': 'works',
  occator: 'frontier',
  ishtar: 'frontier',
  'pallas-freehold': 'frontier',
};

/** The posts a dress needs: every place that a port wearing it has. */
export const placesOf = (dress: Dress): PlaceId[] =>
  placeIds.filter((place) => townIds.some((id) => dressOf[id] === dress && towns[id].places.includes(place)));

// Which lots a port's places take, in the order of its doors (the keys 1 to 6).
// With five posts the middle of the floor stays open, and with four the middle
// of the gallery too. Upright, a port fills its rows from the front.
const taken: Record<Framing, Record<number, readonly string[]>> = {
  wide: { 6: ['g1', 'g2', 'g3', 'f1', 'f2', 'f3'], 5: ['g1', 'g2', 'g3', 'f1', 'f3'], 4: ['g1', 'g3', 'f1', 'f3'] },
  tall: { 6: ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'], 5: ['a1', 'b1', 'b2', 'c1', 'c2'], 4: ['b1', 'b2', 'c1', 'c2'] },
};

/** Where a ground was painted a little off the template: the lot of one place, moved. Empty until a ground asks for it. */
const moved: Partial<Record<TownId, Partial<Record<Framing, Partial<Record<PlaceId, Partial<Pick<Lot, 'x' | 'y' | 'size'>>>>>>>> = {};

/** A post on its lot, with the keeper who stands at its door. */
export interface Standing extends Lot {
  place: PlaceId;
  keeper?: KeeperId;
}

/** Who stands at a door. Where the harbour keeper keeps the yard too, the yard's door stays empty. */
export function atDoor(id: TownId, place: PlaceId): KeeperId | undefined {
  const town = towns[id];
  const keeper = town.keepers[place];
  return place === 'yard' && keeper === town.keepers.harbour ? undefined : keeper;
}

/** Every post of a port on its lot, in the order of its doors. */
export function standing(id: TownId, framing: Framing): Standing[] {
  const lots = taken[framing][towns[id].places.length];
  return towns[id].places.map((place, at) => {
    const lot = frames[framing].lots.find((one) => one.id === lots[at])!;
    return { ...lot, ...moved[id]?.[framing]?.[place], place, keeper: atDoor(id, place) };
  });
}

/** The lots of a port that hold no post: a prop or a filler stands there. */
export function openLots(id: TownId, framing: Framing): Lot[] {
  const used = new Set(standing(id, framing).map((post) => post.id));
  return frames[framing].lots.filter((lot) => !used.has(lot.id));
}

/** The name under a post on a lot, in percent of the picture: left, top, right, bottom. As wide as the post's solid part. */
export function plateOn(frame: Frame, lot: Pick<Lot, 'x' | 'y' | 'size'>): [number, number, number, number] {
  const [left, , right] = solidOn(frame, lot);
  return [left, lot.y, right, lot.y + frame.plate];
}

/** The canvas of a post on a lot, in percent of the picture: left, top, and its side across and down. */
export function canvasOn(frame: Frame, lot: Pick<Lot, 'x' | 'y' | 'size'>): [number, number, number, number] {
  const across = (frame.post * lot.size) / postCanvas.side;
  const down = (across * frame.width) / frame.height;
  return [lot.x - postCanvas.door * across, lot.y - postCanvas.ground * down, postCanvas.side * across, postCanvas.side * down];
}

/**
 * The picture of a keeper at the door of a post on a lot, in percent of the
 * picture: its middle across, its bottom edge, and its height. The figure in
 * it is as tall as the post's adult, with its boots on the lot's foot line.
 */
export function figureOn(frame: Frame, lot: Pick<Lot, 'x' | 'y' | 'size'>): [number, number, number] {
  const across = (frame.post * lot.size) / postCanvas.side;
  const down = (across * frame.width) / frame.height;
  const boots = figureCanvas.height - figureCanvas.clear;
  const high = (postCanvas.adult * down * figureCanvas.height) / boots;
  return [lot.x + (postCanvas.keeper - postCanvas.door) * across, lot.y + (high * figureCanvas.clear) / figureCanvas.height, high];
}

/** The solid part of a post on a lot, in percent of the picture: left, top, right, bottom. */
export function solidOn(frame: Frame, lot: Pick<Lot, 'x' | 'y' | 'size'>): [number, number, number, number] {
  const across = (frame.post * lot.size) / postCanvas.side;
  const down = (across * frame.width) / frame.height;
  const [left, top, right, bottom] = postCanvas.solid;
  return [
    lot.x + (left - postCanvas.door) * across,
    lot.y + (top - postCanvas.ground) * down,
    lot.x + (right - postCanvas.door) * across,
    lot.y + (bottom - postCanvas.ground) * down,
  ];
}

export type KitKind = 'ground' | 'post' | 'keeper' | 'prop' | 'room';

/** One painting of the kit: its two files, its pixels, whether it is clear around its subject, and what it may weigh. */
export interface KitFile {
  kind: KitKind;
  file: string;
  small: string;
  /** Left out for a figure: as wide as the figure needs. */
  width?: number;
  height: number;
  clear: boolean;
  /** The most the full and the small file may weigh, in bytes. */
  limit: number;
  smallLimit: number;
}

const folders: Record<KitKind, string> = { ground: 'grounds', post: 'posts', keeper: 'keepers', prop: 'props', room: 'rooms' };
/** The folders under `public/uncharted` that hold nothing but the kit. Rooms share theirs with the pictures of today. */
export const kitFolders = ['grounds', 'posts', 'keepers', 'props'] as const;

const painting = (kind: KitKind, name: string, width: number | undefined, height: number, clear: boolean, limit: number, smallLimit: number): KitFile => ({
  kind,
  file: `/uncharted/${folders[kind]}/${name}.webp`,
  small: `/uncharted/${folders[kind]}/${name}-small.webp`,
  width,
  height,
  clear,
  limit,
  smallLimit,
});

export const groundOf = (id: TownId, framing: Framing) =>
  painting('ground', `${id}-${framing}`, frames[framing].width, frames[framing].height, false, 400_000, 150_000);
export const postOf = (dress: Dress, place: PlaceId) => painting('post', `${dress}-${place}`, postCanvas.side, postCanvas.side, true, 90_000, 35_000);
export const figureOf = (keeper: KeeperId) => painting('keeper', keeper, undefined, figureCanvas.height, true, 60_000, 20_000);
export const roomOf = (dress: Dress, place: PlaceId) => painting('room', `${dress}-${place}`, 1280, 720, false, 180_000, 60_000);

export const propNames = [
  'pods',
  'crates',
  'lamp',
  'bench',
  'planter',
  'drum',
  'cart',
  'railing',
  'lamp-string',
  'notice-stand',
  'walkers-a',
  'walkers-b',
] as const;
export const propOf = (name: (typeof propNames)[number]) => painting('prop', name, 384, 384, true, 30_000, 10_000);
/** What stands on a lot with no post: one for each dress, on the canvas of a post and with no door. */
export const fillerOf = (dress: Dress) => painting('prop', `${dress}-filler`, postCanvas.side, postCanvas.side, true, 90_000, 35_000);

/** Every painting of the kit. */
export const kitFiles = (): KitFile[] => [
  ...townIds.flatMap((id) => framings.map((framing) => groundOf(id, framing))),
  ...dresses.flatMap((dress) => placesOf(dress).map((place) => postOf(dress, place))),
  ...(Object.keys(keepers) as KeeperId[]).map(figureOf),
  ...propNames.map(propOf),
  ...dresses.map(fillerOf),
  ...dresses.flatMap((dress) => placesOf(dress).map((place) => roomOf(dress, place))),
];

/** What the street of a port loads: its ground, its posts, its keepers and the filler of its dress. */
export function streetOf(id: TownId, framing: Framing): KitFile[] {
  const posts = standing(id, framing);
  const figures = [...new Set(posts.flatMap((post) => (post.keeper ? [post.keeper] : [])))];
  return [
    groundOf(id, framing),
    ...posts.map((post) => postOf(dressOf[id], post.place)),
    ...figures.map(figureOf),
    ...(openLots(id, framing).length ? [fillerOf(dressOf[id])] : []),
  ];
}

/**
 * The ports whose street is painted. The page shows the street for these and
 * the list of doors for the rest, so a port goes in here when its ground, its
 * posts and its keepers are all in `public/uncharted`, and not before.
 */
export const painted: TownId[] = [];

/** The files a port's street still lacks, by name. `has` says whether a file is there. */
export const missing = (id: TownId, has: (file: string) => boolean): string[] => [
  ...new Set(framings.flatMap((framing) => streetOf(id, framing).flatMap((one) => [one.file, one.small]))),
].filter((file) => !has(file));
