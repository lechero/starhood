// How raids, the answers to them, and the powers' incidents read, in the
// Jobs and Powers panels and on a port's card.
import { formatJd } from '~/lib/astro/format';
import { formatDays } from '~/lib/world/career';
import { FACTIONS } from '~/lib/world/factions';
import { opening } from '~/lib/world/forces';
import { FRONTS, type WarEvent, campaign } from '~/lib/world/claims-war';
import type { Incident } from '~/lib/world/incidents';
import { PORTS } from '~/lib/world/ports';
import { MAX_RESPONSE_DAYS, type Raid } from '~/lib/world/raids';

export const dateOf = (jd: number) => formatJd(jd).slice(0, 10);
/** A date to the minute, for deadlines. */
export const momentOf = (jd: number) => formatJd(jd).slice(0, 16);

/** What happened: one sentence. */
export function raidLine(raid: Raid) {
  const port = PORTS[raid.port].name;
  const ship = `the ${raid.victim.hull.toLowerCase()} ${raid.victim.name}`;
  if (raid.outcome === 'taken' && raid.withRider)
    return `${raid.crew.name} took ${ship} and her ${raid.victim.cargo} off ${port}, with your ship riding along.`;
  if (raid.outcome === 'taken') return `${raid.crew.name} took ${ship} and her ${raid.victim.cargo} off ${port}.`;
  if (raid.withRider)
    return `${raid.crew.name} struck ${ship} off ${port}, with your ship riding along. The guards drove you all off.`;
  if (raid.withPlayer) return `${raid.crew.name} struck ${ship} off ${port}. With you on watch, the guards drove them off.`;
  return `${raid.crew.name} struck ${ship} off ${port}. The guards drove them off.`;
}

/** What came of it, as far as is known at `jd`: who is coming, who came, who left. */
export function answerLine(raid: Raid, jd: number) {
  const port = PORTS[raid.port].name;
  const d = raid.response;
  if (d) {
    const trip = formatDays(d.arrive - d.depart);
    const coming =
      d.arrive > jd
        ? `${opening(d.squadron.name)} is on its way from ${PORTS[d.from].name}, ${trip} at full drive: there ${dateOf(d.arrive)}.`
        : `${opening(d.squadron.name)} came from ${PORTS[d.from].name}, ${trip} at full drive.`;
    const left = raid.crewLeft !== null && raid.crewLeft <= jd ? ` ${raid.crew.name} left on ${dateOf(raid.crewLeft)}, before it arrived.` : '';
    return coming + left;
  }
  switch (raid.unanswered) {
    case 'too far':
      return `No navy can reach ${port} within ${MAX_RESPONSE_DAYS} days.`;
    case 'busy':
      return 'Every task group that would come is committed elsewhere.';
    case 'nobody':
      return `No navy defends ${port}.`;
    default:
      return '';
  }
}

/** An incident between the powers, in one sentence. */
export function incidentLine(x: Incident) {
  const port = PORTS[x.port].name;
  const by = opening(x.squadron?.name ?? `${FACTIONS[x.by].short} ships`);
  const ship = x.victim ? `the ${FACTIONS[x.victim.faction].short} ${x.victim.hull.toLowerCase()} ${x.victim.name}` : 'a ship';
  switch (x.kind) {
    case 'boarding':
      return `${by} boarded ${ship} off ${port} and searched her ${x.victim?.cargo ?? 'hold'}.`;
    case 'blockade':
      return `${by} closed ${port} to ${FACTIONS[x.against].short} shipping and turned back ${ship}. It holds until about ${dateOf(x.until!)}.`;
    case 'shots':
      return `${by} fired a shot across the bow of ${ship} off ${port}.`;
    case 'talks':
      return `Envoys of ${FACTIONS[x.by].short} and ${FACTIONS[x.against].short} met at ${port}, and tempers cooled.`;
    case 'lifted':
      return `${by} lifted the blockade of ${port}.`;
  }
}

/** A one-word heading for an incident, for the map and the news. */
export const INCIDENT_WORD: Record<Incident['kind'], string> = {
  boarding: 'Boarding',
  blockade: 'Blockade',
  shots: 'Shots fired',
  talks: 'Talks',
  lifted: 'Blockade lifted',
};

/** The claims war, in a line: a campaign opening or closing, an offensive, a front taken, the captain's part. */
export function warLine(e: WarEvent) {
  const c = campaign(e.campaign);
  const stands = `It stands Halden ${Math.round(e.hold)}, Occator ${100 - Math.round(e.hold)}.`;
  const where = e.front ? FRONTS[e.front].name : '';
  switch (e.kind) {
    case 'opened':
      return `The ${c.name} claims campaign opened. Halden and Occator fight for the belt's richest fields until ${dateOf(c.close)}.`;
    case 'offensive':
      return `${e.side === 'halden' ? 'A Halden' : 'An Occator'} offensive in ${where}. ${stands}`;
    case 'taken':
      return `${FACTIONS[e.side!].name} took ${where}.`;
    case 'deed':
      return `Your work for ${FACTIONS[e.side!].short} pushed ${where} its way. ${stands}`;
    case 'closed':
      return (
        (e.side ? `${FACTIONS[e.side].short} won the ${c.name} claims campaign.` : `The ${c.name} claims campaign ended with nobody ahead.`) +
        ` A truce holds until ${dateOf(campaign(e.campaign + 1).open)}.`
      );
  }
}
