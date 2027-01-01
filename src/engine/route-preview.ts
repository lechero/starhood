import type { DeckFigures } from '../lib/flight/deck-figures';
import type { Course } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { drawCourse } from './course-ink';
import { Navigation } from './guidance';
import { courseFrame, courseTracks, transitBearing, transitTilt, type CourseFrame } from './ship-course';
import { OrbitalPorts, type DeckStatus } from './ship-ports';
import { scopeContext } from './ship-tactical';

/** A departure snapshot on a private clock. The helm's route, target, preview
 * playhead and ephemeris stay exactly where the captain left them. */
export function previewSky(course: Course, epoch: number, shipName: string): DeckStatus {
  const ship = new FlightSimulation(livingSol, 'earth', epoch);
  ship.route = [{ course, refuel: false }];
  ship.clock.elapsed = course.departure;
  ship.sync();
  const nav = new Navigation(ship, () => {}, false, course.target, true);
  return { ...new OrbitalPorts(epoch).snapshot(nav.snapshot()), shipName, merchantFleet: true };
}

export function routePreview(
  canvas: HTMLCanvasElement, course: Course | undefined, epoch: number, name: string, wake: () => void,
  layout: 'full' | 'inset' = 'full', figures?: DeckFigures,
) {
  const sky = course && previewSky(course, epoch, name);
  const path = course && courseTracks(course);
  const resize = new ResizeObserver(wake);
  resize.observe(canvas);
  let fallback: ReturnType<typeof import('./course-fallback').courseFallback> | undefined;
  let loading = false;
  let disposed = false;
  return {
    paint(renderDeck?: (ctx: CanvasRenderingContext2D, sky: DeckStatus, map: CourseFrame) => void) {
      // The WebGL pass resizes and repaints the flight deck itself. For a
      // small chart over the deck, draw the models on the chart alone.
      const models = layout === 'full' ? renderDeck : undefined;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const ctx = scopeContext(canvas, Math.min(2, window.devicePixelRatio));
      if (!w || !h || !sky || !path) return;
      const eye = { azimuth: transitBearing(path, w, h), polar: transitTilt, distance: 1 };
      const map = courseFrame(sky, path, w, h, eye, 'Route', true);
      drawCourse(ctx, map, sky, true, true, !!models, { route: true, figures });
      if (models) models(ctx, sky, map);
      else if (fallback) fallback.draw(ctx, map, sky);
      else if (!loading) {
        loading = true;
        import('./course-fallback').then(({ courseFallback }) => {
          if (disposed) return;
          fallback = courseFallback(wake);
          wake();
        });
      }
    },
    dispose() {
      disposed = true;
      resize.disconnect();
      fallback?.dispose();
    },
  };
}
