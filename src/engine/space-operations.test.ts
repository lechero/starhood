import { describe, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { settle } from '../lib/flight/ship-industry';
import { localSites } from '../lib/flight/ship-sites';
import { resourceReport } from './admiral-operations';
import { operationBounds, operationSlots, siteMarker } from './operations-chart';
import { ShipSession } from './ship-session';
import { gatheringSites, operationsLayer, threatWorlds } from './space-operations';

const flagship = () => new ShipSession(() => {}, J2000);

describe('Admiral space operations', () => {
  it('reveals neither grade nor material before a scout returns', () => {
    const session = flagship();
    const site = gatheringSites(session.snapshot()).at(-1)!;
    expect(site).toMatchObject({ craft: 'scout', title: 'Uncharted', reserve: undefined, stored: undefined });
    expect(session.collect({ site: site.id, craft: site.craft })).toBe(true);
    const layer = operationsLayer(session.snapshot(), 'resources');
    expect(layer.current).toMatchObject({ id: site.id, title: 'Uncharted', active: { phase: 'outbound' } });
    session.industry = settle(session.industry, J2000, site.time);
    expect(gatheringSites(session.snapshot()).at(-1)).toMatchObject({ craft: 'harvester', title: 'Platinum group' });
  });

  it('shows booked cargo and repeat status on the right site and blocks a second launch', () => {
    const session = flagship();
    const [site, other] = gatheringSites(session.snapshot());
    const before = resourceReport(session.industry);
    expect(session.collect({ site: site.id, craft: site.craft })).toBe(true);
    expect(session.keepCollecting(0, true)).toBe(true);
    const after = resourceReport(session.industry);
    const [active, idle] = gatheringSites(session.snapshot());
    expect(after.free).toEqual(before.free - active.active!.run.kg!);
    expect(active.active?.run.repeat).toBe(true);
    expect(idle.issue).toBeTruthy();
    expect(operationsLayer(session.snapshot(), 'resources', other.id).current.id).toBe(other.id);
    expect(operationsLayer(session.snapshot(), 'resources', 'moon/0').current.id).toBe(site.id);
  });

  it('maps raiders and Jung hulls, keeping friendly patrols off the target list', () => {
    const s = flagship().snapshot();
    const worlds = threatWorlds(s);
    expect(worlds.map((w) => w.id).sort()).toEqual(['jupiter', 'neptune', 'saturn', 'uranus']);
    const jupiter = worlds.find((w) => w.id === 'jupiter')!;
    expect(jupiter.roster).toContain('2 raiders');
    expect(jupiter.roster).toContain('police');
    expect(jupiter.ships.every((v) => !v.ship)).toBe(true);
    const neptune = worlds.find((w) => w.id === 'neptune')!;
    expect(neptune.ships).toHaveLength(13);
    expect(neptune.ships.every((v) => v.ship?.faction === 'Jung')).toBe(true);
    expect(operationsLayer(s, 'threats', 'neptune').current.id).toBe('neptune');
  });

  it('moves a gathering marker clear of the ship when the orbit sweeps underneath it', () => {
    const slot = operationSlots(390, 556)[0];
    const centre = { x: -slot.x / 2, y: -slot.y / 2 };
    const marker = siteMarker(centre, Math.hypot(centre.x, centre.y), slot);
    expect(Math.hypot(marker.x, marker.y)).toBeCloseTo(40);
    expect(marker.y).toBeGreaterThan(slot.y + slot.h / 2);
  });

  it.each([
    [320, 280],
    [390, 556],
    [260, 240],
    [510, 320],
    [1440, 581],
  ])('keeps touch areas inside %i × %i with space for Aurora', (w, h) => {
    const slots = operationSlots(w, h);
    const bounds = operationBounds(w, h);
    expect(slots.length).toBeGreaterThanOrEqual(localSites('earth').length);
    for (const a of slots) {
      expect(Math.abs(a.x) - a.w / 2 > bounds.x || Math.abs(a.y) - a.h / 2 > bounds.y).toBe(true);
      expect(a.h).toBeGreaterThanOrEqual(44);
      expect(Math.abs(a.x) + a.w / 2).toBeLessThan(w / 2);
      expect(Math.abs(a.y) + a.h / 2).toBeLessThan(h / 2);
      expect(Math.abs(a.y) - a.h / 2).toBeGreaterThan(26);
      for (const b of slots)
        if (a !== b) {
          expect(Math.abs(a.x - b.x) > a.w || Math.abs(a.y - b.y) > a.h).toBe(true);
        }
    }
  });
});
