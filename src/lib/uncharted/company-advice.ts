import { gangAsks } from './comet-watch';
import { baseName, lacking } from './bays';
import { alerts, buyVi, charterHold, CHARTER, rankOf, register, startLine, transfer, VI, viForSale } from './company';
import { suggestLines } from './company-plans';
import { freeShips, hauls } from './lines';
import { isLiner } from './passengers';
import { powerCalls } from './powers-views';
import { kitPods } from './rooms';
import { nextOrder } from './story';
import { cr, no, type Did, type Game } from './types';

// What Pip says about the company: one thing at a time, and only what can be
// done where she is. Everything else about it waits on the Company pages.

export type CompanyPage = 'company' | 'lines' | 'bases' | 'powers';
export interface CompanyStep {
  page: CompanyPage;
  /** A ship or a base to open there. */
  about?: string;
  label: string;
  text: string;
  /** What a captain does who follows Pip to the letter. Left out: it takes a choice. */
  move?: 'register' | 'vi' | 'line' | 'draw' | 'fund';
}
/** What stays in the purse for the next berth, and for the way to the next port. */
const KEEP = 600, AWAY = 1_600;
/** What a new line wants in the account: a hold full of cargo, and the first fuel. */
const FIRST = 1_500;

export function companyStep(game: Game): CompanyStep | undefined {
  const c = game.company, told = (game.story?.chapter ?? 0) >= 9;
  if (!c) return told && !charterHold(game) && game.purse >= CHARTER + KEEP
    ? { page: 'company', move: 'register', label: 'Enter a company', text: 'The registrar is a door away, Captain. For ' + cr(CHARTER) + ' we become a company, with an account of our own. All it needs is a name.' }
    : undefined;
  const gang = gangAsks(game);
  if (gang) return { page: 'company', about: game.comets!.chase!.comet, label: 'Answer them', text: gang };
  // The tugs and the lines pay the company now. What the ship and her rocks need is drawn from it, and a rich company can spare more.
  const thin = Math.min(4_000, Math.max(AWAY, c.account / 10));
  if (game.call && game.purse - game.owed < thin && c.account >= AWAY)
    return { page: 'company', move: 'draw', label: 'Draw some out', text: 'The purse is thin, Captain, and the company has ' + cr(c.account) + '. Let’s draw some out before we leave.' };
  const ships = (game.oldShips ?? []).some(hauls);
  if (!ships && viForSale(game) && game.call?.town === 'occator' && game.purse + Math.min(c.account, FIRST) >= VI.price + AWAY + FIRST)
    return { page: 'company', move: 'vi', label: 'Meet ' + VI.name, text: VI.name + ' is still for sale, at ' + cr(VI.price) + '. She has carried ore longer than I have counted it.' };
  const idle = freeShips(game), free = idle.find(hauls), liner = idle.find(isLiner);
  if (free && !c.lines.length && c.account < FIRST)
    return game.call && game.purse >= AWAY + FIRST
      ? { page: 'company', move: 'fund', label: 'Pay in', text: free.name + ' buys her cargo from the company’s account, and there’s ' + cr(Math.max(0, c.account)) + ' in it. Let’s pay in ' + cr(FIRST) + ' to start her off.' } : undefined;
  if (free && c.lines.length < rankOf(game).lines)
    return { page: 'lines', move: 'line', about: free.id, label: 'Give her a line', text: free.name + ' has nowhere to be. Give her a line, and she earns while we’re elsewhere. I’ve worked out a few loops.' };
  if (liner && c.lines.length && c.lines.length < rankOf(game).lines)
    return { page: 'lines', move: 'line', about: liner.id, label: 'Give her a line', text: liner.name + ' shows people the view and brings them back. There are halls full of them who would rather arrive somewhere.' };
  const [worst] = alerts(game).filter((a) => (a.kind !== 'ship' || a.id.startsWith('laid/')) && a.id !== 'free/stars' && !a.id.startsWith('offer/'));
  if (worst) {
    if (worst.kind === 'money') return game.call && game.purse > KEEP * 2 ? { page: 'company', label: 'Pay in', text: worst.text } : undefined;
    if (worst.kind === 'star') return { page: 'company', about: worst.about, label: 'Decide', text: worst.text };
    if (worst.kind === 'power') return { page: 'powers', about: worst.about, label: 'Contracts', text: worst.text };
    return { page: worst.kind === 'ship' ? 'lines' : 'bases', about: worst.about, label: worst.kind === 'ship' ? 'Lines' : 'Bases', text: worst.text };
  }
  // The story asks for a bay, a ship calls at a base of ours, and there is money for the parts.
  const order = nextOrder(game);
  if (order?.go === 'bases' && c.account > 2_000) {
    const base = game.deeds.find((d) => d.gallery && !kitPods(lacking(d)) && c.lines.some((l) => l.stops.some((s) => s.at === d.site)));
    const busy = base?.gallery?.bays.some((b) => b.ready === undefined || b.ready > game.at);
    if (base && !busy && order.id in { sun: 1, habitat: 1, plant: 1 }) return { page: 'bases', about: base.site, label: 'Bases', text: order.text + ' at ' + baseName(base) + '. ' + order.hint };
  }
}
/** A contract nobody has looked at yet. It is a thing to read, and never the next step of a captain who follows Pip to the letter. */
export function offerTip(game: Game, read: string): CompanyStep | undefined {
  const call = powerCalls(game).find((c) => c.soft && c.about !== read);
  return call && { page: 'powers', about: call.about, label: 'Read the offer', text: call.text };
}
/** Do it, as a captain would who takes the first thing offered. */
export function doCompany(game: Game, step: CompanyStep): Did {
  if (step.move === 'register') return register(game, '');
  if (step.move === 'vi') return buyVi(game);
  if (step.move === 'draw') return transfer(game, -Math.min(6_000, Math.max(1_000, Math.round(game.company!.account / 200) * 100)));
  if (step.move === 'fund') return transfer(game, FIRST);
  const plan = step.move === 'line' && suggestLines(game, step.about!, 1)[0];
  return plan ? startLine(game, step.about!, plan.stops) : no('That takes a choice.');
}
