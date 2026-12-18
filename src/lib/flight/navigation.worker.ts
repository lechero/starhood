import { sol } from '../../data/sol';
import { planCourse, type Order, type Result } from './navigation';

self.onmessage = ({ data }: MessageEvent<Order>) => {
  let result: Result;
  try {
    result = { course: planCourse(sol, data) };
  } catch (error) {
    result = { error: error instanceof Error ? error.message : 'Course calculation failed.' };
  }
  self.postMessage(result);
};
