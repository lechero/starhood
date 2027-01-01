import type { ReachId } from '../flight/belt-reaches';
import { spotName } from './anchorages';
import { stranded } from './belt-plan';
import { beltLog, clustersAt, clusterState, covered, looking, lookHold, looks, nextTo, reachHere, storesAboard, waysBack } from './belt-scout';
import type { ClusterId } from './clusters';
import { massOf } from './game';
import { craftOut } from './belt-advice';
import { findsAt, surveyHold, unseen } from './prospecting';
import { regions } from './rocks';
import { dateOf, USUAL_JD } from './towns';
import { HOUR, daysOf, lookKinds, type Game, type LookKind } from './types';
import { spoken } from './readings';

// Pip on the long belt. He knows what is on the chart and what was looked at,
// the same as the captain. He does not know what is out there.

export interface ScoutStep {
  label: string;
  title: string;
  hint: string;
  /** `belt` opens the Belt view at a place, `board` the Belt board. */
  does: 'skip' | 'look' | 'survey' | 'belt' | 'board';
  kind?: LookKind;
  pick?: ClusterId;
  place?: ReachId | string;
}
/** Days that must be left over on the way to the next stores. */
const SPARE = 3;

/** What comes next at a reach of the belt. */
export function reachStep(game: Game, fuel: number): ScoutStep | undefined {
  const reach = reachHere(game);
  if (!reach) return;
  const look = looking(game);
  if (look) return {
    label: 'Skip ahead', title: looks[look.kind].name, does: 'skip',
    hint: looks[look.kind].name + ', ' + spoken(look.until - game.at) + ' to go. ' + (look.kind === 'radar' ? 'Everybody can hear us. I’m told that’s the point.' : 'Nobody is allowed to sneeze near the telescope.'),
  };
  const stuck = stranded(game, fuel);
  if (stuck) return {
    label: 'Call for fuel', title: 'Call a relief tender', does: 'belt', place: reach.id,
    hint: 'We can’t reach ' + stuck.to + ' with what is in the tank, Captain. Somebody has to bring us some. It will cost us, and I’ll never mention it again.',
  };
  const out = craftOut(game);
  if (out) return { label: 'Skip ahead', title: 'Wait for the craft', hint: out, does: 'skip' };
  // The stores set the day to leave, and he counts it.
  const ways = waysBack(game, reach.id, dateOf(game) ?? USUAL_JD, massOf(game), fuel).filter((w) => w.fuelKg <= fuel);
  const near = ways[0], spare = near ? storesAboard(game) - near.days : 0;
  if (near && spare < SPARE) return {
    label: 'Head for ' + near.name, title: 'Time to leave', does: 'belt', place: near.to,
    hint: near.name + ' is ' + daysOf(Math.ceil(near.days)) + ' away, and we have stores for ' + Math.floor(storesAboard(game)) + '. I’d like to go now, while it’s my idea.',
  };
  // Rocks on the plot that nobody has drilled come before more rocks. One core is enough for him to move on.
  const finds = findsAt(game, reach.id), raw = finds.find((f) => finds.every((o) => o.region.id !== f.region.id || (!o.cored && !o.filed)));
  if (raw) return {
    label: 'Belt', title: 'Prospect what we found', does: 'board',
    hint: 'We have rocks of ' + raw.region.name + ' on the plot. Let’s see what is inside them before we look for more.',
  };
  const fresh = clustersAt(game, reach.id).filter((c) => c.state === 'chart' && unseen(game, c.id) > 0 && !surveyHold(game, c.id)).sort((a, b) => Number(b.own) - Number(a.own))[0];
  if (fresh) return {
    label: 'Survey it', title: 'Survey ' + regions[fresh.id].name, does: 'survey', pick: fresh.id,
    hint: (fresh.own ? regions[fresh.id].name + ' is ours to look at first.' : regions[fresh.id].name + ' is on everybody’s chart, and not everybody looked well.') + ' A craft can be there and back in ' + spoken(regions[fresh.id].hours * HOUR) + '.',
  };
  const kind = nextLook(game);
  if (kind && covered(game, reach.id) < 1) {
    const contacts = clustersAt(game, reach.id).filter((c) => c.state === 'contact').length;
    return {
      label: looks[kind].name, title: looks[kind].name + ' at ' + reach.name, does: 'look', kind,
      hint: (contacts ? (contacts === 1 ? 'There is a contact out there.' : 'There are ' + contacts + ' contacts out there.') + ' Another look will tell us what it is. ' : reach.name + ', Captain. It looks empty, and so does my cabin when I hide things well. ')
        + (near ? 'We have ' + daysOf(Math.floor(spare)) + ' to spare.' : ''),
    };
  }
  const on = nextTo(reach).filter((r) => covered(game, r.id) < 1).sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))[0];
  return {
    label: 'The belt', title: 'Choose where to go next', does: 'belt', place: on?.id ?? 'ceres',
    hint: 'We’ve seen all there is at ' + reach.name + '. ' + (on ? on.name + ' comes next, if the stores allow it.' : 'Let’s take it home.'),
  };
}
/** The look that was done least here. The two that see half the sky each come before the long one. */
export function nextLook(game: Game): LookKind | undefined {
  const reach = reachHere(game);
  if (!reach) return;
  const done = beltLog(game).looks[reach.id] ?? {};
  const open = lookKinds.filter((kind) => !lookHold(game, kind));
  return open.sort((a, b) => (done[a] ?? 0) - (done[b] ?? 0) || lookKinds.indexOf(a) - lookKinds.indexOf(b))[0];
}

/** At Ceres, with nothing else to do: the belt goes on in two directions. */
export function scoutLure(game: Game): ScoutStep | undefined {
  if (game.call?.town !== 'occator' || (game.story && game.story.chapter < 8)) return;
  const log = beltLog(game), found = log.found.filter((id) => clusterState(game, id as ClusterId) === 'chart').length;
  if (Object.keys(log.looks).length) return {
    label: 'The belt', title: 'Go on scouting', does: 'belt', place: 'ceres',
    hint: (found ? 'There is more out there than we found.' : 'We’ve been out there, and it’s still hiding from us.') + ' Nobody has been to the far side of the Sun. I’d pack for 160 days.',
  };
  return {
    label: 'The belt', title: 'Two ways into the dark', does: 'belt', place: 'ceres',
    hint: 'The belt goes on from here both ways, Captain, and most of it is on no chart. ' + spotName('ahead-30') + ' or ' + spotName('astern-30') + '? Neither sells fuel, so we go with full tanks.',
  };
}
