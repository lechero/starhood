import type { GoodsId } from './types';

// What the save keeps of our own making: the drawings we have, what the
// engineer has in pieces on the bench, what was made and not used yet, and the
// crates on their way to a base. Only shapes, so that `types.ts` can name them
// without a circle. The rules are in the other `fab-*` files.

/** What a power orders by the piece. Each is laid down in one kind of plant. */
export const pieceIds = ['pump', 'shield', 'frames', 'clinic', 'array', 'crown', 'swarm', 'boards', 'skin'] as const;
export type PieceId = (typeof pieceIds)[number];

/** A base on an order: whose, what, and how much of the one in hand is laid down. Without a share it waits for the parts. */
export interface Cradle { order: string; piece: PieceId; laid?: number }

/** Drawings: a handful of things we can learn to make. */
export const printIds = ['crates', 'eyes', 'boat', 'light', 'chips'] as const;
export type PrintId = (typeof printIds)[number];
/** What comes off the bench and is kept until it is used. */
export const kitIds = ['crates', 'eyes'] as const;
export type KitId = (typeof kitIds)[number];

/** Pods a courier has for a base of ours, or a whole rig for a claim. */
export interface Coming { to: string; from: string; due: number; goods?: GoodsId; pods: number }
/** What a captain in port asked of our bench. */
export interface Ask { id: string; by: string; part: number; cr: number; until: number; ready?: number }

export interface Fab {
  prints: PrintId[];
  study?: { print: PrintId; until: number };
  kits?: Partial<Record<KitId, number>>;
  /** Worlds with an eye of ours over them. */
  eyes?: string[];
  coming?: Coming[];
  ask?: Ask;
  /** Captains in port whose part was made or turned down, so that nobody asks twice. */
  asked?: string[];
}
