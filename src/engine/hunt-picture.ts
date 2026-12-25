// The contracts as a board reads them: one card for every world the raiders
// work, with what the local force reports, what the bounty is and where the
// hunt stands. lib/flight/ship-hunts.ts keeps the contracts and
// engine/raid-watch.ts the reports. This only lays the two side by side.
import {
  atLarge,
  huntAt,
  huntStage,
  signIssue,
  sweepFix,
  sweepSeconds,
  type Hunt,
  type Hunts,
  type HuntStage,
} from '../lib/flight/ship-hunts';
import { reportLine, type RaidReport } from '../lib/vessel/raid-report';
import { spanText } from '../lib/vessel/threat';

// In hand, on offer, or nobody at large there for now.
export type HuntState = 'hand' | 'offer' | 'quiet';
export interface HuntCrew {
  id: string;
  name: string;
  hulls: number;
  // What she is seen doing, while she is at large.
  doing?: string;
  // The ship that brought her in.
  by?: string;
}
export interface HuntCard {
  world: string;
  name: string;
  state: HuntState;
  report: RaidReport;
  hunt?: Hunt;
  // The bounty as signed, or as it is offered now.
  bounty: number;
  crews: HuntCrew[];
  // Hulls still at large.
  hulls: number;
  // The flagship lies where the crews work.
  here: boolean;
  stage?: HuntStage;
  // How far the sweep has come, and the seconds it has left.
  fix: { progress: number; left: number };
  // Seconds a sweep would take from here: shorter from a cutter's plot.
  sweep: number;
  // Why the contract on offer cannot be signed.
  hold?: string;
  // Seconds until an empty haven is worked again.
  quietFor?: number;
}
export interface HuntPicture {
  cards: HuntCard[];
  inHand: number;
  onOffer: number;
  done: number;
  earned: number;
  // The contract that asks for something now: the furthest along.
  lead?: HuntCard;
}

const stageRank: Record<HuntStage, number> = { fixed: 3, sweeping: 2, arrived: 1, away: 0 };

export function huntPicture(
  reports: readonly RaidReport[],
  hunts: Hunts,
  ground: string | undefined,
  now: number,
): HuntPicture {
  const cards = reports.map((report): HuntCard => {
    const hunt = huntAt(hunts, report.world);
    const seen = (id: string) => report.raiders.find((raider) => raider.id === id);
    const crews: HuntCrew[] = hunt
      ? hunt.quarry.map((ship) => ({ ...ship, doing: ship.by ? undefined : (seen(ship.id)?.doing ?? 'Lying up') }))
      : report.raiders.map(({ id, name, hulls, doing }) => ({ id, name, hulls, doing }));
    const state: HuntState = hunt ? 'hand' : report.raiders.length ? 'offer' : 'quiet';
    return {
      world: report.world,
      name: report.name,
      state,
      report,
      hunt,
      bounty: hunt?.bounty ?? report.bounty,
      crews,
      hulls: hunt ? atLarge(hunt).reduce((n, ship) => n + ship.hulls, 0) : report.hulls,
      here: ground === report.world,
      stage: hunt && huntStage(hunt, ground, now),
      fix: hunt ? sweepFix(hunt, now) : { progress: 0, left: 0 },
      sweep: sweepSeconds(report.cutters.length),
      hold: state === 'offer' ? signIssue(hunts, report) : undefined,
      quietFor: report.quiet === undefined ? undefined : Math.max(0, report.quiet - now),
    };
  });
  // In hand first, the furthest along at the head. Then the offers, then the quiet havens.
  const order: Record<HuntState, number> = { hand: 0, offer: 1, quiet: 2 };
  const rank = (card: HuntCard) => (card.stage ? stageRank[card.stage] : 0);
  cards.sort((a, b) => order[a.state] - order[b.state] || rank(b) - rank(a));
  const inHand = cards.filter((card) => card.state === 'hand');
  return {
    cards,
    inHand: inHand.length,
    onOffer: cards.filter((card) => card.state === 'offer').length,
    done: hunts.done,
    earned: hunts.earned,
    lead: inHand[0],
  };
}

// The four steps of a hunt, and the one a contract stands at.
export const huntSteps = (card: Pick<HuntCard, 'name'>) => ['Signed', 'Reach ' + card.name, 'Find them', 'Subdue'];
export const huntStep = (stage: HuntStage) => (stage === 'away' ? 1 : stage === 'fixed' ? 3 : 2);

// Where a hunt stands, in two or three words for a chip or a tab.
export function huntWord(card: HuntCard) {
  switch (card.stage) {
    case 'away':
      return 'Not on station';
    case 'arrived':
      return 'Ready to sweep';
    case 'sweeping':
      return 'Sweep ' + Math.floor(100 * card.fix.progress) + '%';
    case 'fixed':
      return 'Crews fixed';
    default:
      return card.state === 'offer' ? 'On offer' : 'Quiet';
  }
}

// What the hunt asks for next, as a watch officer would put it.
export function huntCall(card: HuntCard) {
  const crews = card.hulls === 1 ? 'the raider' : 'the ' + card.hulls + ' raiders';
  switch (card.stage) {
    case 'away':
      return (
        'Take Aurora to ' + card.name + ' to sweep for ' + crews + ', or send ships of the fleet to bring them in.'
      );
    case 'arrived':
      return (
        'Aurora lies at ' +
        card.name +
        '. A sweep takes ' +
        spanText(card.sweep) +
        (card.report.cutters.length ? ' from ' + card.report.cutters[0] + '’s plot.' : '. No cutter shares a plot here.')
      );
    case 'sweeping':
      return (
        'Sweeping ' +
        card.name +
        ' orbit. ' +
        spanText(card.fix.left) +
        ' to a fix on the voyage clock. Her craft can work meanwhile.'
      );
    case 'fixed':
      return 'The crews are fixed off ' + (card.report.haven ?? card.name) + '. Go to battle stations and bring them in.';
  }
  if (card.state === 'quiet')
    return (
      (card.report.haven ?? card.name) +
      ' lies empty.' +
      (card.quietFor === undefined ? '' : ' Another crew takes it up in ' + spanText(card.quietFor) + '.')
    );
  return reportLine(card.report);
}

// The whole board in a line: the contract in hand, or what is posted.
export function huntsCall(picture: HuntPicture) {
  if (picture.lead) return huntCall(picture.lead);
  const offer = picture.cards.find((card) => card.state === 'offer');
  if (offer)
    return reportLine(offer.report) + ' A bounty of ' + offer.bounty.toLocaleString('en-US') + ' cr is posted.';
  return picture.cards.length
    ? 'Every haven lies empty. The lanes are quiet for now.'
    : 'No local force reports raiders.';
}
