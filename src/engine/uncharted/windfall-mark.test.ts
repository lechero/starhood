import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { lines } from '../../lib/flight/hulls';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { hullGeometry } from '../hull-material';
import { markBox, markRim, onMark, windfallMark } from './windfall-mark';

type Point = [number, number];
const corners = windfallMark
  .slice(1, -1)
  .split('L')
  .map((pair): Point => pair.split(' ').map(Number) as Point);
/** Whether a point of the box is on the mark. */
function inked([x, y]: Point) {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [ax, ay] = corners[i],
      [bx, by] = corners[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
const model = () => hullGeometry(shipModel(displayDesign('Magpie', 0), registry.Magpie.paint, 'display')).attributes.position;
/** Her beam on the mark at a station, in her own units. */
const beam = (station: number) => {
  let wide = 0;
  for (let y = -60; y <= 60; y += 0.25) if (inked(onMark(station - 120, y))) wide += 0.25;
  return wide;
};

describe("Windfall's small mark", () => {
  it('is one closed shape of one colour inside its box', () => {
    expect(windfallMark).toMatch(/^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+)+Z$/);
    expect(corners.length).toBeLessThan(64);
    for (const k of [0, 1] as const) {
      const all = corners.map((c) => c[k]);
      expect(Math.min(...all)).toBeCloseTo(markRim, 1);
      expect(Math.max(...all)).toBeCloseTo(markBox - markRim, 1);
    }
  });

  it('is her plan as the model has it', () => {
    // Her triangles filled on quarter pixels, against the mark on the same grid.
    const cells = markBox * 4;
    const hull = new Uint8Array(cells * cells);
    const at = model();
    const p = new Vector3();
    const spot = (i: number): Point => onMark(p.fromBufferAttribute(at, i).x, p.y).map((v) => v * 4) as Point;
    for (let t = 0; t < at.count; t += 3) {
      const [[ax, ay], [bx, by], [cx, cy]] = [spot(t), spot(t + 1), spot(t + 2)];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++)
        for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
          const u = ((bx - x - 0.5) * (cy - y - 0.5) - (by - y - 0.5) * (cx - x - 0.5)) / area,
            v = ((cx - x - 0.5) * (ay - y - 0.5) - (cy - y - 0.5) * (ax - x - 0.5)) / area;
          if (u >= 0 && v >= 0 && u + v <= 1) hull[y * cells + x] = 1;
        }
    }
    let both = 0,
      either = 0,
      bare = 0;
    for (let y = 0; y < cells; y++)
      for (let x = 0; x < cells; x++) {
        const ink = inked([(x + 0.5) / 4, (y + 0.5) / 4]);
        if (ink && hull[y * cells + x]) both++;
        if (ink || hull[y * cells + x]) either++;
        if (hull[y * cells + x] && !ink) bare++;
      }
    expect(both / either).toBeGreaterThan(0.86);
    // Nothing of her as big as a pixel is left off the mark.
    expect(bare / both).toBeLessThan(0.05);
  });

  it('has her bow up and to the right, a wide stern and a narrow spine', () => {
    const [bowX, bowY] = onMark(119, 0),
      [sternX, sternY] = onMark(-116, 0);
    expect(bowX).toBeGreaterThan(28);
    expect(bowY).toBeLessThan(4);
    expect(sternX).toBeLessThan(6);
    expect(sternY).toBeGreaterThan(26);
    // Port is up and to the left of her keel line.
    expect(onMark(0, 40)[0]).toBeLessThan(onMark(0, 0)[0]);
    expect(onMark(0, 40)[1]).toBeLessThan(onMark(0, 0)[1]);
    const stern = beam(40),
      spine = beam(120),
      cabin = beam(192);
    expect(stern).toBeGreaterThan(1.8 * spine);
    expect(cabin).toBeGreaterThan(spine);
    expect(stern).toBeGreaterThan(cabin);
  });
});

describe("the Magpie's outline on the chart", () => {
  it('runs from stern to bow like every other', () => {
    for (const edge of Object.values(lines)) {
      for (let i = 1; i < edge.length; i++) expect(edge[i][0]).toBeGreaterThanOrEqual(edge[i - 1][0]);
      expect(edge.at(-1)![0]).toBeGreaterThan(edge[0][0] + 100);
    }
  });

  it('is wide and narrow where the 3D hull is', () => {
    // The widest the model is in each tenth of her length, against the outline there.
    const at = model();
    const wide = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < at.count; i++) {
      const tenth = Math.min(9, Math.max(0, Math.floor((at.getX(i) + 120) / 24)));
      wide[tenth] = Math.max(wide[tenth], Math.abs(at.getY(i)));
    }
    const edge = lines.Magpie;
    const drawn = (station: number) => {
      const next = edge.findIndex(([s]) => s >= station);
      if (next < 1) return edge.at(next)![1];
      const [[s0, b0], [s1, b1]] = [edge[next - 1], edge[next]];
      return b0 + ((b1 - b0) * (station - s0)) / (s1 - s0 || 1);
    };
    const widest = (list: number[]) => list.indexOf(Math.max(...list));
    const outline = wide.map((_, tenth) => Math.max(drawn(24 * tenth + 4), drawn(24 * tenth + 12), drawn(24 * tenth + 20)));
    // Her widest tenth is the stern quarter in both, and turned end for end they would not agree.
    expect(widest(outline)).toBe(widest(wide));
    expect(widest(wide)).toBeLessThan(3);
    const apart = (list: number[]) => list.reduce((sum, b, i) => sum + Math.abs(b - wide[i]), 0);
    expect(apart(outline)).toBeLessThan(0.6 * apart(outline.slice().reverse()));
    // The cabin is wider than the spine and narrower than the stern.
    expect(drawn(190)).toBeGreaterThan(drawn(120));
    expect(drawn(190)).toBeLessThan(drawn(40));
  });
});
