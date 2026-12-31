import { afterEach, expect, it, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { routePreview } from './route-preview';

const local = vi.hoisted(() => ({ draw: vi.fn(), dispose: vi.fn() }));
vi.mock('./course-ink', () => ({ drawCourse: vi.fn() }));
vi.mock('./course-fallback', () => ({ courseFallback: () => local }));

afterEach(() => vi.unstubAllGlobals());

it('paints convoy models inside the inset and only borrows the deck for a full route preview', async () => {
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const ctx = { clearRect: vi.fn(), setTransform: vi.fn() };
  const canvas = { clientWidth: 430, clientHeight: 180, getContext: () => ctx } as unknown as HTMLCanvasElement;
  const ship = new FlightSimulation(livingSol, 'earth', J2000);
  const course = planCourse(livingSol, { ...ship.order('moon', 1), constantDrive: true });
  const deck = vi.fn();
  const wake = vi.fn();
  const inset = routePreview(canvas, course, J2000, 'Windfall', wake, 'inset');
  inset.paint(deck);
  await vi.dynamicImportSettled();
  expect(wake).toHaveBeenCalledOnce();
  inset.paint(deck);
  expect(deck).not.toHaveBeenCalled();
  expect(local.draw).toHaveBeenCalledWith(ctx, expect.objectContaining({ width: 430, height: 180 }), expect.anything());
  inset.dispose();
  expect(local.dispose).toHaveBeenCalledOnce();

  const full = routePreview(canvas, course, J2000, 'Windfall', wake);
  full.paint(deck);
  expect(deck).toHaveBeenCalledOnce();
  full.dispose();
});
