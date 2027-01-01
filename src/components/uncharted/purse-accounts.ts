import { ledgerKinds, type Game, type LedgerKind } from '~/lib/uncharted/types';
import { wagesPerDay } from '~/lib/uncharted/crew';

// Keep the saved ledger kind compatible with voyages already in progress.
export const accountName = (kind: LedgerKind) => (kind === 'Berth' ? 'Docking fees' : kind);

export interface Account {
  kind: LedgerKind;
  amount: number;
  /** How long its bar is, against the largest of them. */
  share: number;
}

/** What each kind of business came to, the largest sum first, and what came in and went out in all. */
export function accounts(ledger: Game['ledger']) {
  const sums = ledgerKinds
    .map((kind) => ({ kind, amount: ledger.filter((row) => row.kind === kind).reduce((n, row) => n + row.amount, 0) }))
    .filter((one) => ledger.some((row) => row.kind === one.kind));
  const top = Math.max(1, ...sums.map((one) => Math.abs(one.amount)));
  const list: Account[] = sums
    .map((one) => ({ ...one, share: Math.abs(one.amount) / top }))
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const sum = (sign: 1 | -1) => ledger.reduce((n, row) => n + Math.max(0, sign * row.amount), 0);
  return { list, came: sum(1), went: sum(-1) };
}

/** For how many days the purse pays the crew, once it has settled what it owes them. Nothing without a crew to pay. */
export function daysPaid(game: Pick<Game, 'crew' | 'purse' | 'owed'>) {
  const wages = wagesPerDay(game);
  return wages ? Math.max(0, Math.floor((game.purse - game.owed) / wages)) : undefined;
}
