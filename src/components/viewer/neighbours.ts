// Client-side state for the neighbourhood view: star fields already fetched,
// and the camera pose carried from one system's view into the next.
import type { CameraView, DistanceMode, Layers, SizeMode } from '~/engine';
import { PC_LY } from '~/lib/astro/constants';
import type { StarField, StarMass } from '~/lib/astro/types';
import { getStarField } from '~/lib/catalog';

const KEEP = 12;
const fields = new Map<string, StarField>();
const loading = new Map<string, Promise<StarField | null>>();

/** A system's star field, if this session has already fetched it. */
export const peekStarField = (id: string): StarField | null => fields.get(id) ?? null;

/** Fetch a system's star field once; later calls share the result. Null when its position is unknown. */
export function loadStarField(id: string): Promise<StarField | null> {
  const known = fields.get(id);
  if (known) return Promise.resolve(known);
  let pending = loading.get(id);
  if (!pending) {
    pending = Promise.resolve(getStarField(id))
      .then((field) => {
        if (field && field.ids.length > 0) {
          fields.set(id, field);
          // Oldest out: a few systems' worth is all travelling back and forth needs.
          if (fields.size > KEEP) fields.delete(fields.keys().next().value!);
        }
        return field;
      })
      .catch(() => null)
      .finally(() => loading.delete(id));
    loading.set(id, pending);
  }
  return pending;
}

export interface Neighbour {
  id: string;
  name: string;
  color: string;
  /** From the system being viewed, light years. */
  distanceLy: number;
  /** From Sol, light years. */
  fromSolLy: number;
  planets: number;
  stars: number;
  mass: StarMass | null;
}

/** One star of a field, with the distances a person wants to read. */
export function neighbourAt(field: StarField, index: number): Neighbour {
  const p = field.positions;
  const o = index * 3;
  const here = Math.hypot(p[o], p[o + 1], p[o + 2]);
  let fromSol = here;
  if (field.focus !== 'sol') {
    const s = field.ids.indexOf('sol') * 3;
    fromSol = s < 0 ? Number.NaN : Math.hypot(p[o] - p[s], p[o + 1] - p[s + 1], p[o + 2] - p[s + 2]);
  }
  return {
    id: field.ids[index],
    name: field.names[index],
    color: field.colors[index],
    distanceLy: here * PC_LY,
    fromSolLy: fromSol * PC_LY,
    planets: field.planets[index],
    stars: field.stars[index],
    mass: field.masses[index],
  };
}

/** The nearest systems of a field, nearest first. */
export function nearest(field: StarField, limit: number): Neighbour[] {
  const out: Neighbour[] = [];
  for (let i = 0; i < Math.min(limit, field.ids.length); i++) out.push(neighbourAt(field, i));
  // Sol is listed last when it is far away; it is not one of the nearest then.
  return out.sort((a, b) => a.distanceLy - b.distanceLy);
}

/** Where a system's page lives. Sol opens the bundled Explorer. */
export const systemHref = (id: string) => (id === 'sol' ? '/universe' : `/systems/${id}`);

export interface ViewSettings {
  distance: DistanceMode;
  size: SizeMode;
  layers: Layers;
}

interface Arrival {
  id: string;
  view: CameraView;
  settings: ViewSettings;
  at: number;
}

let arrival: Arrival | null = null;

/** Leave the camera pose and settings for the viewer of system `id` to pick up. */
export function leaveFor(id: string, view: CameraView, settings: ViewSettings): void {
  arrival = { id, view, settings: { ...settings, layers: { ...settings.layers } }, at: Date.now() };
}

/** Whether a view has just left something for the next one: its last frame should stay up meanwhile. */
export const hasArrival = (): boolean => arrival !== null && Date.now() - arrival.at < 5_000;

/** Pick up what the last view left for this system, if it left anything just now. */
export function takeArrival(id: string): Arrival | null {
  const found = arrival;
  if (!found || found.id !== id) return null;
  arrival = null;
  return Date.now() - found.at < 20_000 ? found : null;
}
