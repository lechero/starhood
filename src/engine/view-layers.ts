import type { HistoryWindow } from '../lib/flight/history';

export interface ViewLayers {
  predictions: boolean;
  friendly: boolean;
  contacts: boolean;
  duration: HistoryWindow;
  courses: boolean;
  orbits: boolean;
  defense: boolean;
  models: boolean;
  labels: boolean;
}
export const defaultLayers: ViewLayers = {
  predictions: true,
  friendly: true,
  contacts: true,
  duration: 3600,
  courses: true,
  orbits: true,
  defense: true,
  models: true,
  labels: true,
};
