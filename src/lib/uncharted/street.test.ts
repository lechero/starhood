import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { captainPictures } from '~/components/uncharted/captain-art';
import { wayPictures } from './anchorages';
import { callers } from './captains';
import { faces, pipPortrait } from './faces';
import { farStationArt, isFarTown } from './far-ports';
import { buy, goodsNames, quoteBuy, quoteSell, sell, stow } from './goods';
import { hullPictures } from './old-hulls';
import { portPictures } from './pictures';
import { envoyPictures } from './powers-views';
import { frames, framings, openLots, paintings, plateOn, solidOn, standing, streetOf } from './port-kit';
import { decorations, exchangeNotice, marketCargo, serviceDetail } from './street';
import { stationFiles, stations } from './stations';
import { deskPictures } from './ship-desks';
import { lying, ok } from './test-kit';
import { towns } from './towns';
import { cr, townIds, type Job } from './types';

it('names exactly the WebPs that ship, including arrival views and portraits', () => {
  const expected = [
    pipPortrait,
    ...new Set(callers.flatMap((captain) => [captain.portrait, captain.background])),
    ...stationFiles(),
    ...paintings().flatMap((one) => [one.file, one.small]),
    ...wayPictures,
    ...captainPictures,
    ...hullPictures,
    ...stations.filter((s) => isFarTown(s.town)).map((s) => farStationArt(s.key)),
    ...Object.values(portPictures).flatMap((one) => [one.file, one.small]),
    ...Object.values(faces).flatMap((one) => [one.file, one.round, ...(one.card ? [one.card] : [])]),
    ...deskPictures(),
    ...envoyPictures(),
  ];
  const actual = readdirSync('public/uncharted', { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.webp'))
    .map((name) => '/uncharted/' + name.replaceAll('\\', '/'));
  expect(actual.sort()).toEqual(expected.sort());
});

it('keeps moved thresholds and names clear, and puts something on every spare lot', () => {
  for (const id of townIds) for (const framing of framings) {
    const frame = frames[framing];
    const lots = standing(id, framing);
    const [left, top, right, bottom] = frame.safe;
    for (const lot of lots) {
      const [x, y, end] = solidOn(frame, lot);
      const base = plateOn(frame, lot)[3];
      expect(x >= left && y >= top && end <= right && base <= bottom, id + ' ' + lot.id).toBe(true);
      for (const other of lots) {
        if (other === lot) continue;
        const [l, t, r] = solidOn(frame, other);
        expect(end <= l || r <= x || base <= t || plateOn(frame, other)[3] <= y, id + ' ' + lot.id + other.id).toBe(true);
      }
    }
    const items = decorations(id, framing, lying(id), 'pier');
    for (const lot of openLots(id, framing)) expect(items.some((item) => item.x === lot.x && item.y === lot.y), id).toBe(true);
  }
});

it('fits even the heaviest combination of dressing and local freight in each frame', () => {
  for (const size of ['small', 'file'] as const) {
    const bytes = (file: string) => statSync(join('public', file)).size;
    const largest = Math.max(...paintings().filter((p) => p.kind === 'freight').map((p) => bytes(p[size])));
    const urgent = Math.max(...paintings().filter((p) => p.kind === 'detail').map((p) => bytes(p[size])));
    for (const id of townIds) for (const framing of framings) {
      const game = lying(id);
      const shifts = new Set<string>();
      for (let n = 0; n < 60 && shifts.size < 3; n++) {
        const dressing = decorations(id, framing, game, 'pier-' + n);
        const props = dressing.filter((item) => item.asset.kind === 'prop');
        shifts.add(props.map((d) => d.asset.file).join(','));
        const files = new Set([...streetOf(id, framing), ...props.map((p) => p.asset)].map((one) => one[size]));
        const total = [...files].reduce((sum, file) => sum + bytes(file), largest + 2 * urgent);
        expect(total, id + ' ' + framing).toBeLessThan(size === 'small' ? 500_000 : 1_400_000);
      }
      expect(shifts.size, id).toBe(3);
    }
  }
});

it('quotes the exchange on the deck plan and leaves contracted cargo alone', () => {
  for (const id of townIds) {
    const game = lying(id);
    const goods = towns[id].wants[0];
    const buyHere = towns[id].sells.map((stock) => 'Buy ' + goodsNames[stock].toLowerCase() + ' · ' + cr(quoteBuy(game, id, stock, 1)!) + '/pod');
    expect(buyHere).toContain(exchangeNotice(id, game, 'arm'));
    const delivering = { ...game, hold: stow(game.hold, goods, 1, 0, 'contract') };
    expect(buyHere).toContain(exchangeNotice(id, delivering, 'arm'));
    // At a far port she keeps the food for the way home, and only the rest is for sale.
    const loaded = { ...game, hold: stow(game.hold, goods, isFarTown(id) ? 99 : 1) };
    expect(exchangeNotice(id, loaded, 'arm')).toBe('Sell ' + goodsNames[goods].toLowerCase() + ' · ' + cr(quoteSell(loaded, id, goods, 1)!) + '/pod');
  }
});

it('keeps the shift stable on reload and follows purchases, local demand, sales and passengers', () => {
  const start = lying('highport');
  const cargo = (game: typeof start) => marketCargo('highport', game, 'arm');
  const original = decorations('highport', 'wide', start, 'arm');
  expect(decorations('highport', 'wide', structuredClone(start), 'arm')).toEqual(original);
  expect(towns.highport.sells).toContain(cargo(start));
  const bought = ok(buy(start, 'highport', cargo(start) as 'machinery' | 'food', 1));
  expect(cargo(bought)).not.toBe(cargo(start));
  const loaded = { ...bought, hold: stow(bought.hold, 'ice', 2) };
  expect(cargo(loaded)).toBe('ice');
  const sold = ok(sell(loaded, 'highport', 'ice', 2));
  expect(cargo(sold)).toBe('ice');
  const job: Job = {
    from: 'shackleton', to: 'highport', party: 'clerk', heads: 1, pods: 0, id: 'fare', title: 'Fare',
    pay: 20, days: 3, client: 'Clerk', taken: 0, loaded: true,
  };
  expect(serviceDetail(start, 'highport')).toBeUndefined();
  expect(serviceDetail({ ...start, hull: 1 }, 'highport')).toBe('repairs');
  expect(serviceDetail({ ...start, provisions: 0 }, 'highport')).toBe('rations');
  expect(serviceDetail({ ...sold, jobs: [job] }, 'highport')).toBe('mail');
  expect(cargo({ ...sold, jobs: [job] })).toBe('luggage');
  expect(cargo({ ...sold, jobs: [{ ...job, party: undefined, goods: 'metals', pods: 2, heads: 0 }] })).toBe('metals');
});
