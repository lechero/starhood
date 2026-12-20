import { flightSystem } from './ship-belt';
import { planCourse, type Order, type Result } from './navigation';

self.onmessage = ({ data }: MessageEvent<Order>) => {
  let result: Result;
  try {
    result = { course: planCourse(flightSystem(data), data) };
  } catch (error) {
    result = { error: error instanceof Error ? error.message : 'Course calculation failed.' };
  }
  self.postMessage(result);
};
