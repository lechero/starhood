// Which parts of the sensor picture the fleet chart draws. The switches live
// on /vessel, so only that view opens the saved choice: /ship and /admiral
// share the chart and keep it as it was.
export type SensorLayer = 'heat' | 'signals';
export const sensorLayerNames: Record<SensorLayer, string> = { heat: 'Heat', signals: 'Signals' };
const key = 'starhood:vessel-sensors';
const shown: Record<SensorLayer, boolean> = { heat: false, signals: false };
let opened = false;
// The hull in hand on /vessel. Her reaches are drawn in full.
let focus: string | undefined;

export const sensorFocus = () => focus;
export function focusSensors(hull?: string) {
  focus = hull;
}
export const sensorLayers = (): Readonly<Record<SensorLayer, boolean>> => shown;

// Storage can be missing, full or blocked. The choice then lasts for the visit.
export function openSensorLayers() {
  if (opened || typeof window === 'undefined') return shown;
  opened = true;
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? '{}');
    if (typeof saved === 'object' && saved !== null)
      for (const layer of Object.keys(shown) as SensorLayer[])
        shown[layer] = (saved as Record<string, unknown>)[layer] === true;
  } catch {
    // Start with both off.
  }
  return shown;
}

export function showSensorLayer(layer: SensorLayer, on: boolean) {
  shown[layer] = on;
  if (!opened || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(shown));
  } catch {
    // Keep the choice in memory.
  }
}

// The view with the switches is gone. The chart it shares with the other
// views goes back to what they draw. The saved choice is kept for next time.
export function closeSensorLayers() {
  opened = false;
  focus = undefined;
  for (const layer of Object.keys(shown) as SensorLayer[]) shown[layer] = false;
}
