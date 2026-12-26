import { describe, expect, it } from 'vitest';
import { officers } from './crew';
import { deckPlan, hitRooms, planKeys, rooms, told, PLAN_HEIGHT, PLAN_WIDTH, type PlanGame } from './deck-plan';
import { markup } from './drawing';
import { newGame } from './game';
import { lineIds, stations, type Game, type LineId, type Tier } from './types';
import { sheet } from './upgrades';

const tiers: Tier[] = [0, 1, 2, 3];
/** A sound ship with these tiers fitted. */
const fitted = (upgrades: Game['upgrades']): Game => {
  const game = { ...newGame(7), upgrades };
  return { ...game, hull: sheet(game).hullPoints };
};
const all = (tier: Tier) => fitted(Object.fromEntries(lineIds.map((id) => [id, tier])));
const one = (id: LineId, tier: Tier) => fitted({ [id]: tier });
const room = (game: PlanGame, id: string) => rooms(game).find((r) => r.id === id)!;

describe('the rooms of the deck plan', () => {
  it('gives every room an id of its own, a name and one line', () => {
    for (const tier of tiers) {
      const list = rooms(all(tier));
      expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
      expect(new Set(list.map((r) => r.name)).size).toBe(list.length);
      for (const r of list) {
        expect(r.name.length, r.id).toBeGreaterThan(2);
        expect(r.line.length, r.id).toBeGreaterThan(10);
        expect(r.line.includes('\n'), r.id).toBe(false);
        expect(['upper', 'main', 'lower']).toContain(r.deck);
      }
    }
  });

  it('changes at least one room, and the drawing, at every tier of every line', () => {
    for (const id of lineIds)
      for (const tier of [1, 2, 3] as Tier[]) {
        const before = one(id, (tier - 1) as Tier);
        const after = one(id, tier);
        const changed = rooms(after).filter((r, i) => JSON.stringify(r) !== JSON.stringify(rooms(before)[i]));
        expect(changed.length, id + ' tier ' + tier).toBeGreaterThan(0);
        expect(markup(deckPlan(after)), id + ' tier ' + tier).not.toBe(markup(deckPlan(before)));
      }
  });

  it('counts what her sheet counts, at every tier', () => {
    const games = [...tiers.map(all), ...lineIds.flatMap((id) => tiers.map((tier) => one(id, tier)))];
    for (const game of games) {
      const s = sheet(game);
      const list = rooms(game);
      const label = JSON.stringify(game.upgrades);
      expect(told(list, 'pods'), label).toBe(s.pods);
      expect(told(list, 'cabins'), label).toBe(s.cabins);
      expect(told(list, 'cradles'), label).toBe(s.cradles);
      expect(told(list, 'bunks'), label).toBe(s.bunks);
      expect(told(list, 'days'), label).toBe(s.provisionsDays);
      expect(told(list, 't') * 1000, label).toBe(s.tankKg);
      expect(told(list, 'lines'), label).toBe(s.lines);
      expect(told(list, 'kg'), label).toBe(s.bunkerKg);
      expect(told(list, 'hull points'), label).toBe(s.hullPoints);
      expect(told(list, 'mounts'), label).toBe(s.mounts);
      expect(told(list, '% power'), label).toBe(s.power);
      expect(told(list, 'g'), label).toBe(s.drives.at(-1));
      expect(room(game, 'fabricator').line, label).toContain('tooling level ' + s.tooling);
    }
  });

  it('draws a room a yard adds dashed until it is fitted', () => {
    const bare = rooms(all(0));
    const added = ['saddle-tanks', 'cabin-ring', 'workshop', 'store-modules', 'garden', 'cradles-forward', 'racks-upper', 'racks-outboard'];
    expect(bare.filter((r) => r.state === 'dashed').map((r) => r.id).sort()).toEqual([...added].sort());
    expect(rooms(all(3)).every((r) => r.state === 'fitted')).toBe(true);
    expect(room(one('hold', 1), 'racks-upper').state).toBe('fitted');
    expect(room(one('hold', 2), 'racks-outboard').state).toBe('dashed');
    expect(room(one('cabins', 1), 'cabin-ring').state).toBe('dashed');
    expect(room(one('cabins', 1), 'cabins').count).toBe(6);
  });

  it('names the four officers at the four desks', () => {
    const game = newGame(7);
    for (const station of stations) {
      const officer = officers.find((o) => o.station === station)!;
      const desk = room(game, 'desk-' + station);
      expect(desk.who).toBe(officer.name);
      expect(desk.line).toContain(officer.name);
      expect(markup(deckPlan(game))).toContain(officer.name);
    }
    const short = { ...game, crew: game.crew.filter((m) => m.station !== 'tactical') };
    expect(room(short, 'desk-tactical').who).toBeUndefined();
    expect(markup(deckPlan(short))).toContain('Tactical · nobody');
    expect(room(short, 'bridge').used).toBe(3);
  });

  it('turns the hit rooms amber on a damaged ship, and only rooms she has', () => {
    const game = newGame(7);
    expect(rooms(game).some((r) => r.state === 'amber')).toBe(false);
    expect(hitRooms({ ...game, hull: 45 })).toHaveLength(0);
    expect(hitRooms({ ...game, hull: 44 })).toHaveLength(2);
    const hurt = { ...game, hull: 20 };
    const amber = rooms(hurt).filter((r) => r.state === 'amber').map((r) => r.id);
    expect(amber).toHaveLength(4);
    expect(amber).toContain('frame');
    expect(amber).toContain('mast');
    expect(rooms({ ...game, hull: 10 }).filter((r) => r.state === 'amber').map((r) => r.id)).toContain('tanks');
    expect(rooms(hurt).filter((r) => r.state === 'dashed')).toHaveLength(8);
    expect(markup(deckPlan(hurt))).toContain('data-state="amber"');
    expect(rooms(hurt).map((r) => r.state)).toEqual(rooms({ ...hurt }).map((r) => r.state));
  });

  it('shows what is loaded, who is aboard and which craft hang in the cradles', () => {
    const game = { ...all(3), hold: [{ goods: 'food' as const, pods: 31 }] };
    expect(room(game, 'racks').used).toBe(20);
    expect(room(game, 'racks-upper').used).toBe(11);
    expect(room(game, 'racks-outboard').used).toBe(0);
    expect(room(newGame(7), 'bunks').used).toBe(newGame(7).crew.length);
    expect(room(newGame(7), 'cradles').used).toBe(newGame(7).craft.length);
  });
});

describe('the deck plan as a drawing', () => {
  it('is one drawing of 1200 by 520 with a named part for every room', () => {
    for (const tier of tiers) {
      const game = all(tier);
      const drawing = deckPlan(game);
      expect([drawing.w, drawing.h]).toEqual([PLAN_WIDTH, PLAN_HEIGHT]);
      expect([drawing.w, drawing.h]).toEqual([1200, 520]);
      for (const r of rooms(game)) {
        const part = drawing.parts.find((p) => p.id === 'dp-' + r.id)!;
        expect(part, r.id).toBeDefined();
        expect(part.name).toBe(r.name);
        expect(part.state).toBe(r.state);
        expect(part.pick).toBe(r.id);
        expect(part.marks.length, r.id).toBeGreaterThan(0);
        // Every room is named on the sheet itself, in words a finger need not find.
        expect(part.marks.some((m) => m.is === 'text'), r.id).toBe(true);
      }
      const svg = markup(drawing);
      expect(svg.match(/<svg /g)).toHaveLength(1);
      expect(svg).toContain('viewBox="0 0 1200 520"');
    }
  });

  it('keeps every mark on the sheet', () => {
    for (const tier of tiers)
      for (const part of deckPlan(all(tier)).parts)
        for (const m of part.marks) {
          if (m.is === 'path') continue;
          expect(m.x, part.id).toBeGreaterThanOrEqual(0);
          expect(m.x, part.id).toBeLessThanOrEqual(1200);
          expect(m.y, part.id).toBeGreaterThanOrEqual(0);
          expect(m.y, part.id).toBeLessThanOrEqual(520);
        }
  });

  it('is drawn from the few things it shows, so a tick of the clock changes nothing', () => {
    const game = { ...all(1), hold: [{ goods: 'food' as const, pods: 9 }] };
    const few = Object.fromEntries(planKeys.map((key) => [key, game[key]])) as PlanGame;
    expect(markup(deckPlan(few))).toBe(markup(deckPlan(game)));
    const later = { ...game, at: game.at + 3600, purse: 1 };
    expect(markup(deckPlan(later))).toBe(markup(deckPlan(game)));
    const renamed = { ...game, name: 'Plain Jane' };
    expect(markup(deckPlan(renamed))).toContain('Plain Jane');
  });
});
