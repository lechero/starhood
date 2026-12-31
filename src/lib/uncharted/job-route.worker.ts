import { departure, localWork, type Departure, type LocalWork, type Trip } from './job-route';

export type RouteUpdate = { row: Departure } | { work: LocalWork[] };

// Send the direct crossing first. Closing the chart terminates the search.
self.onmessage = ({ data }: MessageEvent<Trip>) => {
  for (const check of data.checks) {
    self.postMessage({ row: departure(data, check) } satisfies RouteUpdate);
  }
  self.postMessage({ work: localWork(data) } satisfies RouteUpdate);
};
