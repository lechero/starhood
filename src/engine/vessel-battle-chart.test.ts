import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { mapHit } from './ship-rendezvous';
import { hullPose, shipOrbit } from './ship-transit';
import { noTracks } from './battle-tracks';
import { VesselBattle } from './vessel-battle';
import { battlePlacement, chartProjection, drawBattleChart } from './vessel-battle-chart';
import { drawContacts } from './vessel-battle-overlay';

it('keeps the battle at the ship fix and the track selector inside the chart', () => {
  for (const [width, height] of [
    [1200, 620],
    [370, 340],
    [490, 112],
  ]) {
    for (const x of [0, width * 0.41, -width * 0.42, 3 * width]) {
      const ship = { x, y: -height * 0.23, r: 23 };
      const box = battlePlacement(width, height, ship, [], true);
      expect(Math.abs(box.x) + box.w / 2).toBeLessThan(width / 2);
      expect(Math.abs(box.y) + box.h / 2).toBeLessThan(height / 2);
      expect(Math.abs(box.tagX - box.x) + 78).toBeLessThanOrEqual(box.w / 2);
      expect(Math.abs(box.tagY - box.y) + 17).toBeLessThanOrEqual(box.h / 2);
      if (x > width) {
        expect(box.outside).toBe(true);
        expect(box.anchor.x).toBeLessThan(width / 2);
        expect(box.anchor.y / box.anchor.x).toBeCloseTo(ship.y / ship.x);
      } else expect(box.anchor).toEqual(ship);
    }
  }
});

it('avoids covering an orbital control and retains the locator when tracks are hidden', () => {
  const fix = { x: 0, y: 0, r: 26 };
  const button = { x: 0, y: 145, w: 310, h: 64 };
  const plot = battlePlacement(720, 600, fix, [button], true);
  expect(plot.expanded).toBe(true);
  expect(Math.abs(plot.y - button.y)).toBeGreaterThan((button.h + plot.h) / 2);
  const marker = battlePlacement(720, 600, fix, [button], false);
  expect(marker.expanded).toBe(false);
  expect(marker.anchor).toEqual(fix);
});

it('preserves the hull attitude and camera axes for live positions and trails under magnification', () => {
  const game = new VesselBattle();
  const focus = game.order('Missiles')!;
  game.advance(5);
  const pose = hullPose(1.48, 0.27, new Quaternion());
  for (const angle of [0, 0.72, Math.PI / 2]) {
    const eye = shipOrbit(0.65, angle, new Quaternion());
    const { project, scale } = chartProjection({ game, focus }, pose, eye, 208, 98);
    const origin = project(game.flag.position);
    for (const p of [...game.units.map((unit) => unit.position), ...focus.trail]) {
      const expected = new Vector3(...p)
        .sub(new Vector3(...game.flag.position))
        .applyQuaternion(pose)
        .applyQuaternion(eye.clone().invert());
      const mark = project(p);
      expect(mark.x - origin.x).toBeCloseTo(expected.x * scale);
      expect(mark.y - origin.y).toBeCloseTo(-expected.y * scale);
    }
  }
});

// Only font metrics affect the layout. Leave rasterisation to the browser.
function ink() {
  const noop = () => {};
  return {
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    arc: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    fill: noop,
    fillText: noop,
    fillRect: noop,
    setLineDash: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s: string) => ({ width: s.length * 6 }),
  } as unknown as CanvasRenderingContext2D;
}

it.each([true, false])('keeps a battle contact on its free side as the camera zooms (compact=%s)', (compact) => {
  const ctx = ink();
  const game = new VesselBattle();
  const focus = game.units.find((unit) => unit.kind === 'Fighter')!;
  const id = 'battle/' + focus.id;
  const draw = (x: number, pixels: number) => {
    const hits = drawContacts(ctx, { game, focus }, {
      left: 0,
      top: 0,
      w: 360,
      h: 180,
      tracks: noTracks,
      overview: 0,
      compact,
      project: (p) => ({ x, y: 90, visible: p === focus.position }),
      size: () => pixels,
    });
    const label = hits.find((hit) => hit.id === id && hit.h === 20)!;
    expect(mapHit(hits, label.x, label.y)?.id).toBe(id);
    return label.x + label.w / 2 - x;
  };
  const nearEdge = draw(330, 12);
  expect(nearEdge).toBeLessThan(0);
  expect(draw(180, 12)).toBe(nearEdge);
  expect(draw(180, 60)).toBeLessThan(nearEdge);
  expect(draw(22, 12)).toBeGreaterThan(0);
});

it('picks the current ship, fighter and ordnance symbols at chart coordinates and drops expired missiles', () => {
  const game = new VesselBattle();
  const focus = game.order('Missiles')!;
  game.advance(6);
  const battle = { game, focus };
  const q = new Quaternion();
  for (const y of [-200, 200]) {
    const box = battlePlacement(850, 710, { x: -140, y, r: 26 }, [], true);
    const hits = drawBattleChart(ink(), battle, box, q, q);
    const { project } = chartProjection(battle, q, q, box.w, box.h - 34);
    for (const unit of game.units) {
      const p = project(unit.position);
      const x = box.x - box.w / 2 + p.x;
      const y = box.y - box.h / 2 + (box.above ? 0 : 34) + p.y;
      expect(mapHit(hits, x, y)?.id).toBe('battle/' + unit.id);
    }
  }
  game.advance(20);
  const box = battlePlacement(850, 710, { x: 54, y: 123, r: 26 }, [], true);
  expect(game.get(focus.id)).toBeUndefined();
  expect(drawBattleChart(ink(), battle, box, q, q).some((hit) => hit.id === 'battle/' + focus.id)).toBe(false);
});
