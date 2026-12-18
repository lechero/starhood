import { sol } from '../../data/sol';
import { planLunarFlyby, type TransferRequest, type TransferResult } from './lunar';

self.onmessage = ({ data }: MessageEvent<TransferRequest>) => {
  let result: TransferResult;
  try {
    result = { plan: planLunarFlyby(sol, data) };
  } catch (error) {
    result = { error: error instanceof Error ? error.message : 'Transfer calculation failed.' };
  }
  self.postMessage(result);
};
