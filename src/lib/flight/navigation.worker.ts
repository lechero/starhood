import { solve, type Ask } from './solve';

self.onmessage = ({ data }: MessageEvent<Ask>) => self.postMessage(solve(data));
