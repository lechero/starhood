import { AU_KM } from '../lib/astro/constants';
import { duration, formatDistance } from '../lib/astro/format';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import {
  gatherFix,
  gatherIssue,
  materials,
  quoteGathering,
  siteHaul,
  siteLeft,
  siteProven,
} from '../lib/flight/ship-industry';
import { localSites } from '../lib/flight/ship-sites';
import { standing, standings, zones } from '../lib/vessel/security';
import { musterLine } from './admiral-operations';
import { fleetKey } from './capitals';
import { harbour } from './harbour';
import type { ShipSession } from './ship-session';
import { rosterFor } from './vessel-roster';

type Status = ReturnType<ShipSession['snapshot']>;
export type SpaceMode = 'resources' | 'threats';

export function gatheringSites(s: Status) {
  const {
    industry,
    voyage: { elapsed },
  } = s;
  return localSites(s.here ?? '').map((site) => {
    const proven = siteProven(industry, site);
    const craft = proven ? ('harvester' as const) : ('scout' as const);
    const material = proven ? materials[site.material] : undefined;
    const run = industry.local.runs.find((run) => run.site === site.id);
    const flight = run && gatherFix(run, elapsed);
    const haul = proven ? siteHaul(industry, site, elapsed) : 0;
    return {
      id: site.id,
      name: site.name,
      reach: site.reach,
      craft,
      color: material?.color ?? '#bea7ff',
      title: material?.name ?? 'Uncharted',
      detail: flight ? flight.phase + ' · ' + duration(flight.home) : proven ? haul + ' kg / run' : 'Scout needed',
      reserve: proven ? siteLeft(industry, site, elapsed) : undefined,
      stored: proven ? industry.stores[site.material] : undefined,
      time: quoteGathering(industry, site, craft).total,
      issue: gatherIssue(industry, site, craft, elapsed),
      active: run && flight ? { ...flight, run } : undefined,
    };
  });
}

// The standing roster describes an orbit. Only traffic with a current fix
// belongs in the list of raiders seen there.
export function threatWorlds(s: Status) {
  const traffic = harbour(s);
  return s.bodies.flatMap(({ body, position }) => {
    const muster = traffic.muster(body.id);
    const patrols = s.patrols.filter((p) => p.order.world === body.id);
    // A world whose raiders were brought in stays on the list while a ship is still out there.
    if (!muster.hostile && !muster.pirate && !patrols.length) return [];
    const ships = muster.hostile
      ? rosterFor(body.id)
          .filter((v) => v.authority === 'hostile')
          .map((v) => ({ id: fleetKey(v.capital!), name: v.name, detail: v.kind, ship: v.capital }))
      : traffic.sightings
          .filter((v) => v.host === body.id && v.kind === 'pirate')
          .map((v) => ({ id: v.id, name: v.name, detail: v.label, ship: undefined }));
    for (const ship of ships) {
      if (patrols.some((p) => p.order.target === ship.id && p.order.returnLeg?.outcome === 'cleared')) ship.detail = 'Neutralized';
    }
    // A raider that was brought in is on no chart. The ships sent after her still answer for her.
    for (const p of patrols) {
      if (muster.hostile || ships.some((ship) => ship.id === p.order.target)) continue;
      ships.push({ id: p.order.target, name: p.order.name, detail: 'Neutralized', ship: undefined });
    }
    return [
      {
        id: body.id,
        name: body.name,
        title: body.name,
        detail: muster.hostile ? muster.hostile + ' Jung hulls' : muster.pirate ? muster.pirate + ' raiders' : 'Raiders subdued',
        color: muster.hostile ? zones.deep.ink : zones.reaches.ink,
        state: standings[standing(muster)].name,
        roster: musterLine(muster),
        patrols,
        ships,
        distance: formatDistance(norm(subtract(position, s.state.position)) / AU_KM),
      },
    ];
  });
}

export function operationsLayer(s: Status, mode: SpaceMode, key?: string, selection?: string, choosing = false) {
  if (mode === 'resources') {
    const items = gatheringSites(s);
    const current = items.find((item) => item.id === key) ?? items.find((item) => item.active) ?? items[0];
    return { mode, items, current };
  }
  const items = threatWorlds(s);
  const current =
    items.find((item) => item.id === key) ??
    items.find((item) => item.patrols.some((p) => p.station)) ??
    items.find((item) => item.patrols.length) ??
    items.find((item) => item.id === s.here) ??
    items.find((item) => item.id === s.course?.target) ??
    items[0];
  const contact =
    current?.ships.find((v) => v.id === selection) ??
    current?.ships.find((v) => v.id === current.patrols.find((p) => p.station)?.order.target) ??
    current?.ships.find((v) => v.id === current.patrols[0]?.order.target) ??
    current?.ships[0];
  const group = current?.patrols.filter((p) => p.order.target === contact?.id) ?? [];
  const patrol = group.find((p) => p.station) ?? group.find((p) => !p.order.returnLeg) ?? group[0];
  return { mode, items, current, contact, patrol, group, choosing };
}

export type OperationsLayer = ReturnType<typeof operationsLayer>;
