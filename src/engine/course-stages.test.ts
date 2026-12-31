import { expect, it } from 'vitest';
import { jdFromIso } from '../lib/astro/time';
import { planCourse, type Course } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { drawCourse } from './course-ink';
import { courseStages, stageInk, stagePins } from './course-stages';
import { previewSky } from './route-preview';
import { courseFrame, courseTracks, transitBearing, transitTilt } from './ship-course';

it('splits the sampled line at burn times, including corrections between samples and a scrub inside a burn', () => {
  const c = {
    departure: 10, cutoff: 20, flip: 860, brake: 900, arrival: 1200, portArcs: 'both',
    burns: [{ start: 470, end: 480 }],
    samples: [0, 10, 20, 320, 820, 1200].map(elapsed => ({ elapsed })),
  } as Course;
  const route = [0, 1, 7, 64, 164, 240].map(x => ({ x, y: 1 }));
  const stages = courseStages(c, route, 0, route[0]);
  expect(stages.map(s => [s.label, s.points.at(-1)!.x])).toEqual([
    ['Wait', 1], ['Depart', 7], ['Coast', 94], ['Burn 1', 96], ['Coast', 172],
    ['Flip', 180], ['Brake', 200], ['Dock', 240],
  ]);
  expect(stages[2].points[1]).toBe(route[3]);
  const fix = { x: 95, y: 2 };
  const remaining = courseStages(c, route, 475, fix);
  expect(remaining[0]).toMatchObject({ label: 'Burn 1', points: [fix, { x: 96, y: 1 }] });
  expect(remaining.at(-1)!.points.at(-1)).toBe(route.at(-1));
  expect(courseStages(c, route, c.arrival, route.at(-1)!)).toEqual([]);
});

it('keeps subpixel burns visible on a Mars transfer with a lunar boost on both desktop and phone charts', () => {
  const epoch = jdFromIso('2026-12-31T04:08:00Z');
  const sim = new FlightSimulation(livingSol, 'earth', epoch);
  const c = planCourse(livingSol, { ...sim.order('mars', 1), constantDrive: true, destinationSlot: 0,
    plan: { assist: true, nodes: [{ at: 0.5, g: 0.5, angle: 0, seconds: 10 }] } });
  const sky = previewSky(c, epoch, 'Windfall');
  const path = courseTracks(c);
  for (const [width, height] of [[1200, 630], [390, 320], [460, 254]]) {
    const eye = { azimuth: transitBearing(path, width, height), polar: transitTilt, distance: 1 };
    const f = courseFrame(sky, path, width, height, eye, 'Route', true);
    const stages = courseStages(c, path.route.map(f.place), c.departure, f.fix);
    const pins = stagePins(stages);
    expect(pins.flatMap(p => p.labels)).toEqual(['Depart', 'Moon pass', 'Boost', 'Burn 1', 'Flip', 'Brake', 'Dock']);
    const burn = stages.find(s => s.label === 'Burn 1')!.points;
    expect(Math.hypot(burn[0].x - burn.at(-1)!.x, burn[0].y - burn.at(-1)!.y)).toBeLessThan(1);
    expect(pins.find(p => p.short === 'Burn 1')).toMatchObject(burn[0]);
    const labels: string[] = [], colors = new Set<string>();
    const ctx = new Proxy({
      strokeStyle: '',
      stroke() { colors.add(this.strokeStyle); },
      fillText(text: string) { labels.push(text); },
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: (s: string) => ({ width: 6 * s.length }),
    }, { get: (target, key) => Reflect.get(target, key) ?? (() => {}) }) as unknown as CanvasRenderingContext2D;
    drawCourse(ctx, f, sky, true, true, true, { route: true });
    for (const color of [stageInk.burn, stageInk.coast, stageInk.brake, stageInk.dock]) expect(colors.has(color)).toBe(true);
    expect(labels).toContain('Burn 1');
    expect(labels).toContain('Coast');
    expect(labels.join(' ')).toContain('Boost');
    expect(labels.join(' ')).toContain('Brake');
    labels.length = 0;
    colors.clear();
    drawCourse(ctx, f, sky, true, true, true, { route: true, tracks: false });
    expect(labels).not.toContain('Burn 1');
    expect(colors.has(stageInk.burn)).toBe(false);
  }
});
