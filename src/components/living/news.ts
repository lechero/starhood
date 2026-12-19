// How raids and the answers to them read, in the Jobs panel and on a port's card.
import { formatJd } from '~/lib/astro/format';
import { formatDays } from '~/lib/world/career';
import { opening } from '~/lib/world/forces';
import { PORTS } from '~/lib/world/ports';
import { MAX_RESPONSE_DAYS, type Raid } from '~/lib/world/raids';

export const dateOf = (jd: number) => formatJd(jd).slice(0, 10);
/** A date to the minute, for deadlines. */
export const momentOf = (jd: number) => formatJd(jd).slice(0, 16);

/** What happened: one sentence. */
export function raidLine(raid: Raid) {
  const port = PORTS[raid.port].name;
  const ship = `the ${raid.victim.hull.toLowerCase()} ${raid.victim.name}`;
  if (raid.outcome === 'taken') return `${raid.crew.name} took ${ship} and her ${raid.victim.cargo} off ${port}.`;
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
