import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { AngleIcon, DeckIcon } from './deck-icons';

// The ways of looking at the chart, as one list: the View menu shows the
// captain's own choice of them, and the settings of the frame show them all.
// The deck says how each one stands and does it. This file only draws them.

interface Face {
  /** What its key says. The angle says how the chart lies. */
  name: (on: boolean) => string;
  /** What it does, in one line. */
  word: string;
  ink: string;
  icon: (on: () => boolean, size: number) => JSX.Element;
  /** It is done once, and has no state to show. */
  once?: boolean;
  /** A layer of the chart that stays as the captain left it. */
  layer?: boolean;
}

export const viewFaces = {
  look: { name: () => 'Look', word: 'Look from one place towards another', ink: '#ffda8b', icon: (_, size) => <Glyph name="focus" size={size} /> },
  free: { name: () => 'Free look', word: 'Stay where you are and look any way you like', ink: '#9fe8ff', once: true, icon: (_, size) => <DeckIcon name="gaze" size={size} /> },
  angle: { name: on => on ? 'Top' : 'Tilt', word: 'Tilted, or from straight above', ink: '#dedbd3', once: true, icon: (on, size) => <AngleIcon above={on()} size={size} /> },
  grid: { name: () => 'Grid', word: 'A 3D grid round the nearest world', ink: '#87efcd', icon: (_, size) => <Glyph name="cube" size={size} /> },
  paths: { name: () => 'Paths', word: 'Your course and where things go', ink: '#cdcac2', icon: (_, size) => <Glyph name="route" size={size} /> },
  ranges: { name: () => 'Ranges', word: 'Other ships and how far you see', ink: '#ff9fb0', icon: (_, size) => <Glyph name="radar" size={size} /> },
  orbits: { name: () => 'Orbits', word: 'The orbits of the worlds', ink: '#cfccc4', layer: true, icon: (_, size) => <Glyph name="orbit" size={size} /> },
  names: { name: () => 'Names', word: 'Names and notes on the chart', ink: '#f6f5f2', layer: true, icon: (_, size) => <Glyph name="flag" size={size} /> },
  belt: { name: () => 'Belt', word: 'The asteroid belt and its ports', ink: '#e0b894', layer: true, icon: (_, size) => <Glyph name="stars" size={size} /> },
  route: { name: () => 'Route', word: 'The whole crossing at a glance', ink: '#c6aeff', once: true, icon: (_, size) => <DeckIcon name="course" size={size} /> },
  inspect: { name: () => 'Inspect', word: 'Go round the ship and pan freely', ink: '#ffd694', once: true, icon: (_, size) => <Glyph name="ship" size={size} /> },
  cinema: { name: () => 'Cinema', word: 'The camera finds its own angles', ink: '#f2a6ff', icon: (_, size) => <Glyph name="camera" size={size} /> },
} as const satisfies Record<string, Face>;

export type ViewKey = keyof typeof viewFaces;
export const viewKeys = Object.keys(viewFaces) as ViewKey[];
export const viewFace = (key: ViewKey): Face => viewFaces[key];

/** How one of them stands now. */
export interface ViewTool {
  on: boolean;
  /** Why it cannot be used from here. */
  hold?: string;
  press: () => void;
}
export type ViewTools = Record<ViewKey, ViewTool>;

/** The places the chart can open on. */
export const startPlaces = ['Ship', 'Fleet', 'Orbit', 'Sol'] as const;
export type StartPlace = typeof startPlaces[number];

/** What a frame with settings of its own keeps about the view. */
export interface ViewDesk {
  /** The captain's own keys in the View menu, in their order. */
  menu: readonly ViewKey[];
  /** Layers of the chart that are put away. */
  off: readonly ViewKey[];
  keep: (layer: ViewKey, on: boolean) => void;
  /** Where the chart opens, and whether from straight above. Asked once, as the scene opens. */
  start: () => { place: StartPlace; above: boolean };
  /** Everything else about the view. */
  more: () => void;
}
