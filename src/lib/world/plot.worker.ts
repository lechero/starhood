// Solves a leg with the flight planner off the main thread (watch.ts, the near level).
import { type Order, planCourse } from '../flight/navigation';
import { livingSol } from './system';

self.onmessage = ({ data }: MessageEvent<{ key: string; order: Order }>) => {
  try {
    // Only the ship's own samples are drawn; the body paths would triple the copy.
    const course = { ...planCourse(livingSol, data.order), originPath: [], targetPath: [], earthPath: [] };
    self.postMessage({ key: data.key, course });
  } catch (error) {
    self.postMessage({ key: data.key, error: error instanceof Error ? error.message : String(error) });
  }
};
