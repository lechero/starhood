import type { Detail } from './capital-table';

// The views of the ship inspector, and one more for a ship that others dock with.
export type StageView = Detail | 'Docking';

export type OtherLook = {
  id: string;
  label: string;
  /** What it shows, for the line under the picture. */
  text?: string;
  /** It has a camera stand of its own, so picking it leaves the close look. */
  posed?: boolean;
  /** The close looks show nothing of it, so picking one of those leaves it. */
  apart?: boolean;
};

// What the picture on an encyclopedia page can do, told to the page by the
// model once it has loaded. The buttons under the picture are drawn from this.
export type Offer = {
  status: 'loading' | 'ready' | 'failed';
  // Named camera stands, picked by their number.
  shots: string[];
  // The inspector's views, with the names this ship gives them.
  views: { detail: StageView; label: string }[];
  // Other looks of the same thing: a ramp down, the cradles full.
  looks: OtherLook[];
  // The line under the weapons display.
  weapon: string;
  // How many seconds that display takes.
  seconds: number;
  // The line under the scale display.
  scale: string;
  // Whether she can be asleep or awake.
  sleeps: boolean;
  // Whether she can go dark and hide.
  hides: boolean;
  // The line under the docking display: which bay, or why she does not fit.
  dock: string;
  // The ship that comes to dock before the reader picks one.
  guest: string;
  // Whether ships and small craft can dock with her.
  takes: { ships: boolean; craft: boolean };
};

// Seconds one weapons display takes, for a ship that says nothing else.
export const salvoDuration = 6;
export const nothing: Offer = {
  status: 'ready',
  shots: [],
  views: [],
  looks: [],
  weapon: '',
  seconds: salvoDuration,
  scale: '',
  sleeps: false,
  hides: false,
  dock: '',
  guest: '',
  takes: { ships: false, craft: false },
};
export const loading: Offer = { ...nothing, status: 'loading' };

/** What every standing figure offers, of whatever series. A human needs no human beside it. */
export const figureOffer = (human: boolean): Pick<Offer, 'views' | 'scale'> => ({
  views: [
    { detail: 'Hull', label: 'Figure' },
    ...(human ? [] : [{ detail: 'Scale' as const, label: 'Beside a human' }]),
  ],
  scale: 'An average human stands alongside at the same scale. The marks on the pole are 10 cm apart.',
});
