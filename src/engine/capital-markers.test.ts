import { expect, it } from 'vitest';
import { Box3, Mesh, PerspectiveCamera, Texture, Vector3, type Object3D } from 'three';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { DETAIL_BUDGET, DETAIL_PX, capitalMarkers, detailed } from './capital-markers';
import { capitals, type Hull } from './capitals';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { chartZoom } from './ship-zoom';

const marked = (hull: Hull, size: number) => ({ ship: capitals.find((ship) => ship.hull === hull)!, size });

it('gives a hull her own model when her marker has room, the largest first and the lightest of equals', () => {
  const cost = (hull: Hull) => (hull === 'karuzara' ? 600 : hull === 'vigil' ? 60 : 40);
  const fleet = [marked('karuzara', 48), marked('vigil', 48), marked('defender', 48), marked('scout', DETAIL_PX - 1)];
  // Too small a marker keeps its symbol, whatever is left to spend.
  expect([...detailed(fleet, 1, 10_000, cost)].sort()).toEqual(['defender', 'karuzara', 'vigil']);
  // Of equal markers the lightest are served first, and one that will not
  // fit does not stop a lighter one after it.
  expect([...detailed(fleet, 1, 100, cost)].sort()).toEqual(['defender', 'vigil']);
  expect([...detailed(fleet, 1, 50, cost)]).toEqual(['defender']);
  // A larger marker goes ahead of a lighter hull.
  expect([...detailed([marked('karuzara', 90), marked('vigil', 48)], 1, 600, cost)]).toEqual(['karuzara']);
  // The chart fading out shrinks every marker with it.
  expect(detailed(fleet, (DETAIL_PX - 1) / 48, 10_000, cost).size).toBe(0);
  expect(DETAIL_BUDGET.coarse).toBeLessThan(DETAIL_BUDGET.fine);
});

it('fits the model of every hull at Earth into a desk’s budget at once', () => {
  const markers = capitalMarkers(new Texture());
  const frame = closeup();
  const camera = new PerspectiveCamera(48, 1200 / 680, 0.02, 100);
  // Every hull on the chart at once, each with room for her model.
  const all = { ...frame, fleet: frame.fleet.map((p) => ({ ...p, size: 48, shown: 1 })) };
  for (let i = 0; i <= all.fleet.length; i++) markers.update(all, camera, 760, 1);
  expect(markers.shown.size).toBe(all.fleet.length);
  let triangles = 0;
  markers.root.traverse((node) => {
    if (!(node instanceof Mesh) || !node.parent || node.parent === markers.root) return;
    const g = node.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  expect(triangles).toBeGreaterThan(500_000);
  expect(triangles).toBeLessThan(DETAIL_BUDGET.fine);
  markers.dispose();
});

function closeup() {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const deck = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  const { ship, status } = fleetObserver(deck, capitals.find((one) => one.hull === 'avendahl')!)!;
  const scale = orbitScale(status, 'earth');
  return localFrame(status, 1200, 680, chartZoom(scale, 9040), 0.4, 'earth', 0.6, scale, ship);
}

// The hull alone, without her drive halos, as the chart measures her.
function hullBox(root: Object3D) {
  root.updateMatrixWorld(true);
  const box = new Box3();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    let seen = true;
    for (let up: Object3D | null = node; up; up = up.parent) seen &&= up.visible;
    if (!seen) return;
    node.geometry.computeBoundingBox();
    box.union(node.geometry.boundingBox!.clone().applyMatrix4(node.matrixWorld));
  });
  return box;
}

it('draws the hulls on a close-up from their own models, one new model a frame, and symbols for the rest', () => {
  const frame = closeup();
  const camera = new PerspectiveCamera(48, 1200 / 680, 0.02, 100);
  camera.position.set(0, 0, 3);
  camera.updateMatrixWorld(true);
  const focal = 760;
  const markers = capitalMarkers(new Texture());
  const large = frame.fleet.filter((p) => p.size >= DETAIL_PX);
  const absent = frame.fleet.filter((p) => p.size < 1);
  expect(large.length).toBeGreaterThan(2);
  expect(absent.length).toBeGreaterThan(0);
  const visible = () => markers.root.children.filter((child) => child.visible);
  // The first frame builds one model and stands symbols in for the others.
  markers.update(frame, camera, focal, 1);
  expect(markers.shown.size).toBe(1);
  expect(visible().length).toBe(frame.fleet.length - absent.length);
  for (let i = 0; i < frame.fleet.length; i++) markers.update(frame, camera, focal, 1);
  for (const p of large) expect(markers.shown.has(p.ship.hull)).toBe(true);
  for (const p of absent) expect(markers.shown.has(p.ship.hull)).toBe(false);
  // Nothing is drawn for a hull that has left the chart, and one thing for each that is on it.
  expect(visible().length).toBe(frame.fleet.length - absent.length);
  // Each model is centred on her marker and one length of her fills it.
  const depth = 12;
  for (const p of large) {
    const at = new Vector3((p.x - frame.ship.x) / focal, (frame.ship.y - p.y) / focal, -1)
      .applyQuaternion(camera.quaternion)
      .multiplyScalar(depth)
      .add(camera.position);
    const model = visible().find((child) => child.position.distanceTo(at) < 1e-9)!;
    expect(model).toBeDefined();
    expect(model).not.toBeInstanceOf(Mesh);
    const box = hullBox(model);
    expect(box.getCenter(new Vector3()).distanceTo(at)).toBeLessThan(0.02 * box.getSize(new Vector3()).length());
    // The box is measured turned to the camera, so it is no shorter than the hull.
    const longest = Math.max(...box.getSize(new Vector3()).toArray());
    const pixels = (longest * focal) / depth;
    expect(pixels).toBeGreaterThan(p.size * 0.7);
    expect(pixels).toBeLessThan(p.size * 1.5);
  }
  // A phone's budget keeps the models to the few it can afford.
  const frugal = capitalMarkers(new Texture(), 100_000);
  for (let i = 0; i < frame.fleet.length; i++) frugal.update(frame, camera, focal, 1);
  expect(frugal.shown.size).toBeGreaterThan(0);
  expect(frugal.shown.size).toBeLessThan(large.length);
  // Too small to show more, every hull goes back to her symbol.
  markers.update(frame, camera, focal, 0.2);
  expect(markers.shown.size).toBe(0);
  expect(visible().every((child) => child instanceof Mesh)).toBe(true);
  // With the chart gone there is nothing to draw.
  markers.update(frame, camera, focal, 0);
  expect(markers.root.visible).toBe(false);
  markers.dispose();
  frugal.dispose();
});
