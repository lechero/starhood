import { renderToString } from '@solidjs/web';
import { createComponent } from 'solid-js';
import { expect, it } from 'vitest';
import { admiralZoom, scaleAt, type RailStop } from '~/engine/admiral-zoom';
import { chartZoom } from '~/engine/ship-zoom';
import { AU_KM } from '~/lib/astro/constants';
import { AdmiralRuler } from './AdmiralRuler';
import { viewKeys, type ViewKey, type ViewTools } from './view-tools';

// The View menu of a frame: one arc of the captain's own keys round the exact
// zoom level. The places to go stand on the zoom rail beside it, and only there.

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const at = admiralZoom(earth, 42000, 0, 0, 1, 0).read('navigation', chartZoom(earth, 42000));
const nothing = () => {};
const tools = (change: Partial<ViewTools> = {}) =>
  ({ ...Object.fromEntries(viewKeys.map((key) => [key, { on: false, press: nothing }])), ...change }) as ViewTools;

interface Camera { open?: boolean; menu?: readonly ViewKey[]; tools?: ViewTools }
/** The ruler as the shared deck draws it, or with the View menu of /uncharted. */
const ruler = (camera?: Camera, scale = at, canRoute = false) => renderToString(() => createComponent(AdmiralRuler, {
  scale, units: 'auto', changeUnits: nothing, vertical: true, canRoute, route: false,
  frame: nothing, fit: nothing, seek: nothing, step: nothing,
  camera: camera && { open: true, menu: ['look', 'angle'], tools: tools(), more: nothing, ...camera },
}));
const keys = (html: string) => html.match(/<button[^>]*class="ad-tool[\s\S]*?<\/button>/g) ?? [];
const named = (html: string) => keys(html).map((key) => key.match(/<span[^>]*>([^<]+)</)![1]);

it('shows the keys the captain chose, in that order, and the way to the rest last', () => {
  expect(named(ruler({ menu: ['grid', 'names', 'look'] }))).toEqual(['Grid', 'Names', 'Look', 'More']);
  expect(named(ruler({ menu: [] }))).toEqual(['More']);
});

it('takes a wider arc for a sixth tool', () => {
  const fan = (menu: readonly ViewKey[]) => ruler({ menu }).match(/<div[^>]*ad-options[^>]*>/)![0];
  expect(fan(viewKeys.slice(0, 5))).not.toContain('data-full');
  expect(fan(viewKeys.slice(0, 6))).toContain('data-full');
});

it('leaves the places to go to the zoom rail', () => {
  const html = ruler({});
  expect(html).not.toContain('uc-ring');
  for (const place of ['Ship', 'Fleet', 'Orbit', 'Sol']) expect(named(html)).not.toContain(place);
  // The exact zoom level is still there, with every place in its list.
  expect(html).toContain('Zoom level');
});

it('offers the whole crossing in the list of zoom levels once it can be framed', () => {
  const crossing = admiralZoom(earth, 42000, 384400).read('navigation', chartZoom(earth, 42000));
  expect(ruler({}, crossing)).not.toMatch(/<option[^>]*value="Route"/);
  expect(ruler({}, crossing, true)).toMatch(/<option[^>]*value="Route"/);
});

it('has one key for top down and perspective, which says how the chart lies and what a press gives', () => {
  const key = (on: boolean) => keys(ruler({ menu: ['angle'], tools: tools({ angle: { on, press: nothing } }) }))[0];
  expect(key(false)).toContain('aria-label="Tilted · Switch to top down"');
  expect(key(true)).toContain('aria-label="Top down · Switch to perspective"');
});

it('lights a layer that is on, and says why a key cannot be used from here', () => {
  const html = ruler({ menu: ['names', 'grid', 'inspect'], tools: tools({ names: { on: true, press: nothing }, grid: { on: false, hold: 'Zoom out first', press: nothing } }) });
  const [names, grid, inspect] = keys(html);
  expect(names).toContain('aria-pressed="true"');
  expect(grid).toContain('aria-pressed="false"');
  expect(grid).toContain('title="Zoom out first"');
  expect(grid).toContain('aria-disabled="true"');
  // What is done once has no state to light.
  expect(inspect).not.toContain('aria-pressed');
});

it('takes the closed menu out of reach of the keyboard', () => {
  const menu = (open: boolean) => ruler({ open }).match(/<div[^>]*ad-camera[^>]*>/)![0];
  expect(menu(true)).not.toContain('inert');
  expect(menu(false)).toContain('inert');
});

it('leaves the ruler of every other deck as it was', () => {
  const html = ruler();
  expect(html).toContain('Distance units');
  for (const mark of ['ad-tool', 'ad-camera', 'uc-ring', 'id="ad-presets"']) expect(html).not.toContain(mark);
});

it('carries the stops of a view that the frame draws itself, and lights the one it stands at', () => {
  const stops: RailStop[] = [['Reach', 24_000], ['Arm', 1.69 * AU_KM], ['Belt', 3.6 * AU_KM]].map(([name, km]) => ({ name, km, title: 'To the ' + name, press: nothing }) as RailStop);
  const html = renderToString(() => createComponent(AdmiralRuler, {
    scale: scaleAt(at, 3.6 * AU_KM, stops, 'auto'), units: 'auto', changeUnits: nothing, vertical: true, canRoute: false, route: false,
    frame: nothing, fit: nothing, seek: nothing, step: nothing, stops, visit: true,
  }));
  const keys = html.match(/<button[^>]*aria-label="Zoom to [^>]*>/g)!;
  const names = keys.map((key) => key.match(/Zoom to (\w+)/)![1]);
  expect(names.filter((name) => stops.some((stop) => stop.name === name))).toEqual(['Reach', 'Arm', 'Belt']);
  expect(names).toContain('Ship');
  expect(names).not.toContain('Leg');
  expect(keys.filter((key) => key.includes('aria-pressed="true"')).map((key) => key.match(/Zoom to (\w+)/)![1])).toEqual(['Belt']);
  expect(html).toContain('To the Arm · ');
});
