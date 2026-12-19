import { Exchange } from './dispatch';

let exchange: Exchange;
self.onmessage = ({ data }: MessageEvent<{ epoch: number; until: number }>) => {
  if (!exchange) {
    exchange = new Exchange(data.epoch);
    while (exchange.time < 0) {
      const f = exchange.step();
      if (f.time === 0) self.postMessage({ ...f, changes: exchange.ships });
      else if (f.changes.length) self.postMessage({ preparing: exchange.ships.filter((s) => s.course).length });
    }
  }
  while (exchange.time < data.until) self.postMessage(exchange.step());
};
