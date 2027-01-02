import { pieceStuck } from './fab-orders';
import { goodsNames } from './goods';
import { shipOf } from './lines';
import { isLiner } from './passengers';
import type { Contract } from './powers-types';
import { towns } from './towns';
import type { Game } from './types';

/** What keeps a contract we have signed from moving, if anything does. */
export function canCarry(game: Game, c: Contract): string | undefined {
  if (c.kind === 'build') {
    const cut = game.deeds.some((d) => d.gallery?.bays.some((b) => b.id === c.bay && b.since >= c.signed!));
    return cut ? undefined : 'It is not ordered yet.';
  }
  if (c.kind === 'piece') return pieceStuck(game, c);
  const here = (game.company?.lines ?? []).filter((l) => !l.rest && l.stops.some((s) => s.at === c.town)), port = towns[c.town!].name;
  if (c.kind === 'people') return here.some((l) => { const s = shipOf(game, l.ship); return s && isLiner(s); }) ? undefined : 'No liner of ours calls at ' + port + '.';
  const goods = c.goods!, freight = here.filter((l) => { const s = shipOf(game, l.ship); return s && !isLiner(s); });
  if (!freight.length) return 'No ship of ours calls at ' + port + '.';
  const brings = freight.some((l) => l.stops.some((s) => s.at !== c.town && s.loads.some((x) => x === goods || x === 'trade' || x === 'makes')));
  return brings ? undefined : 'No ship that calls there loads ' + goodsNames[goods].toLowerCase() + '.';
}
