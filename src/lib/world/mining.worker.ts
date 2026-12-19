import { previewRun, type MiningPreview } from './mining';

self.onmessage = ({ data }: MessageEvent<MiningPreview>) => {
  self.postMessage(previewRun(data));
};
