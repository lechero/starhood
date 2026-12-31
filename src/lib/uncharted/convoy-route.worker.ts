import { passageQuote, type PassageRequest, type PassageResult } from './convoy-route';

// Solve one sailing at a time so the list fills while the chart is open.
self.onmessage = ({ data }: MessageEvent<PassageRequest & { key: string }>) => {
  const key = data.key;
  try {
    self.postMessage({ key, quote: passageQuote(data) } satisfies PassageResult);
  } catch (error) {
    self.postMessage({ key, error: error instanceof Error ? error.message : 'No course found.' } satisfies PassageResult);
  }
};
