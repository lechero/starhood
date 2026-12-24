import { expect, it } from 'vitest';
import {
  Box3,
  ConstantAlphaFactor,
  CustomBlending,
  Mesh,
  OneMinusConstantAlphaFactor,
  PerspectiveCamera,
  Texture,
  Vector3,
  type Material,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { DETAIL_BUDGET, DETAIL_PX, GHOST, capitalMarkers, detailed } from './capital-markers';
import { capitals, fleetFor, fleetKey, fleetRuns, squadrons, type Hull } from './capitals';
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

// Earth keeps her own fleet and her allies. The Jung line lies off Neptune, and
// it is the heavier of the two charts.
it.each([
  ['earth', 'avendahl', 250_000],
  ['neptune', 'ton-emora', 500_000],
] as const)('fits the model of every hull at %s into a desk’s budget at once', (host, followed, least) => {
  const markers = capitalMarkers(new Texture());
  const frame = closeup(followed);
  expect(frame.fleet.map((p) => p.ship.hull)).toEqual(
    fleetFor(host)
      .map((ship) => ship.hull)
      .filter((hull) => hull !== followed),
  );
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
  expect(triangles).toBeGreaterThan(least);
  expect(triangles).toBeLessThan(DETAIL_BUDGET.fine);
  markers.dispose();
});

// A close-up of a world's chart on one of the hulls that circle it. Round the
// Takaran cruiser, Earth's ring is crowded enough to hold several hulls large
// and lose the rest.
function closeup(followed: Hull = 'cruiser') {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const deck = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  const { ship, status } = fleetObserver(deck, capitals.find((one) => one.hull === followed)!)!;
  const scale = orbitScale(status, ship.id);
  return localFrame(status, 1200, 680, chartZoom(scale, 9040), 0.4, ship.id, 0.6, scale, ship);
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

it('tells two ships of one class apart by name, and gives each a model of her own', () => {
  const lead = capitals.find((ship) => ship.hull === 'wayfarer')!;
  const sister = squadrons.find((ship) => ship.hull === 'wayfarer')!;
  const cost = () => 40;
  const fleet = [
    { ship: lead, size: 48 },
    { ship: sister, size: 48 },
  ];
  expect([...detailed(fleet, 1, 10_000, cost)].sort()).toEqual(['tranquility', 'wayfarer']);
  // Each of them is paid for: two hulls are two models to draw.
  expect([...detailed(fleet, 1, 50, cost)]).toHaveLength(1);
});

it('draws a ship on a run from her class’s model beside her class leader, and still when the ring is too small to show', () => {
  const frame = closeup();
  const camera = new PerspectiveCamera(48, 1200 / 680, 0.02, 100);
  const hadley = fleetRuns.find((ship) => ship.hull === 'wayfarer')!;
  const lead = frame.fleet.find((p) => p.ship.hull === 'wayfarer')!;
  // Under way a little off her class leader, with all of a marker to herself.
  const run = {
    ...lead,
    ship: hadley,
    seen: { id: fleetKey(hadley) },
    ahead: lead.tangent,
    x: lead.x + 90,
    y: lead.y - 60,
    behind: 0,
    ink: 1,
    shown: 1,
    size: 48,
  } as unknown as (typeof frame.runs)[number];
  const staged = {
    ...frame,
    fleet: frame.fleet.map((p) => (p === lead ? { ...p, behind: 0, shown: 1, size: 48 } : p)),
    runs: [run],
  };
  const beside = staged.fleet.find((p) => p.ship.hull === 'wayfarer')!;
  const markers = capitalMarkers(new Texture());
  for (let i = 0; i <= frame.fleet.length + 1; i++) markers.update(staged, camera, 760, 1);
  expect(markers.ringed).toBe(true);
  expect(markers.shown.has('wayfarer')).toBe(true);
  expect(markers.shown.has('hadley')).toBe(true);
  const at = (p: { x: number; y: number }) =>
    new Vector3((p.x - frame.ship.x) / 760, (frame.ship.y - p.y) / 760, -1).multiplyScalar(12);
  const drawn = (p: { x: number; y: number }) =>
    markers.root.children.filter((child) => child.visible && child.position.distanceTo(at(p)) < 1e-9);
  // One model each, of the same hull at the same size.
  expect(drawn(beside)).toHaveLength(1);
  expect(drawn(run)).toHaveLength(1);
  expect(drawn(run)[0]).not.toBe(drawn(beside)[0]);
  expect(drawn(run)[0]).not.toBeInstanceOf(Mesh);
  expect(drawn(run)[0].scale.x).toBeCloseTo(drawn(beside)[0].scale.x, 9);
  const length = (root: Object3D) => Math.max(...hullBox(root).getSize(new Vector3()).toArray());
  expect(length(drawn(run)[0])).toBeCloseTo(length(drawn(beside)[0]), 6);

  // Drawn faint beside a ring that is fading, she goes back to her symbol with the hulls of the ring.
  markers.update({ ...staged, runs: [{ ...run, ink: 0.4 }] }, camera, 760, 1);
  expect(markers.shown.has('hadley')).toBe(false);
  expect(drawn(run)[0]).toBeInstanceOf(Mesh);

  // A chart too wide to show the ring draws none of its hulls, and has none to point at.
  // The ship in open space is still there, from her own model.
  const wide = { ...staged, reach: frame.reach * 40 };
  markers.update(wide, camera, 760, 1);
  expect(markers.ringed).toBe(false);
  expect(markers.root.visible).toBe(true);
  expect([...markers.shown]).toEqual(['hadley']);
  expect(markers.root.children.filter((child) => child.visible)).toEqual(drawn(run));
  // With no ship on a run there is nothing to draw on it.
  markers.update({ ...wide, runs: [] }, camera, 760, 1);
  expect(markers.root.visible).toBe(false);
  expect(markers.ringed).toBe(false);
  markers.dispose();
});

it('draws a hull behind the world thin, model or symbol, and whole again when she comes round', () => {
  const frame = closeup();
  const camera = new PerspectiveCamera(48, 1200 / 680, 0.02, 100);
  const on = frame.fleet.filter((p) => p.size >= DETAIL_PX);
  const [ghost, half, clear] = on;
  const small = frame.fleet.find((p) => p.size >= 1 && p.size < DETAIL_PX) ?? on[3];
  const staged = {
    ...frame,
    fleet: frame.fleet.map((p) => ({
      ...p,
      behind: p === ghost || p === small ? 1 : p === half ? 0.5 : 0,
      // The small one keeps her symbol.
      size: p === small ? DETAIL_PX - 4 : p.size,
    })),
  };
  const markers = capitalMarkers(new Texture());
  for (let i = 0; i <= frame.fleet.length; i++) markers.update(staged, camera, 760, 1);
  expect(markers.shown.has(small.ship.hull)).toBe(false);
  const at = (p: { x: number; y: number }) =>
    new Vector3((p.x - frame.ship.x) / 760, (frame.ship.y - p.y) / 760, -1).multiplyScalar(12);
  const icon = (p: { x: number; y: number }) =>
    markers.root.children.find((child) => child.visible && child.position.distanceTo(at(p)) < 1e-9)!;
  // What a draw of the marker blends with, as the renderer would ask for it.
  const drawn = (root: Object3D) => {
    const weights: number[] = [];
    root.traverse((node) => {
      const mesh = node as Mesh;
      if (!(mesh instanceof Mesh)) return;
      for (const material of [mesh.material].flat() as Material[]) {
        if (!material.userData.solid) continue;
        mesh.onBeforeRender(
          undefined as unknown as WebGLRenderer,
          undefined as unknown as Scene,
          camera,
          mesh.geometry,
          material,
          undefined as never,
        );
        // The solid skin keeps writing depth and blends by the constant alone.
        expect(material.transparent).toBe(true);
        expect(material.depthWrite).toBe(true);
        expect([material.blending, material.blendSrc, material.blendDst]).toEqual([
          CustomBlending,
          ConstantAlphaFactor,
          OneMinusConstantAlphaFactor,
        ]);
        weights.push(material.blendAlpha);
      }
    });
    expect(weights.length).toBeGreaterThan(0);
    return weights;
  };
  for (const weight of drawn(icon(ghost))) expect(weight).toBeCloseTo(GHOST, 9);
  for (const weight of drawn(icon(half))) expect(weight).toBeCloseTo((1 + GHOST) / 2, 9);
  for (const weight of drawn(icon(clear))) expect(weight).toBe(1);
  // A symbol shares its skin with every other symbol and is still thinned alone.
  expect(icon(small)).toBeInstanceOf(Mesh);
  for (const weight of drawn(icon(small))) expect(weight).toBeCloseTo(GHOST, 9);
  // Round the limb again, the same model is whole.
  markers.update(frame, camera, 760, 1);
  for (const p of [ghost, half, clear]) for (const weight of drawn(icon(p))) expect(weight).toBe(1 - (1 - GHOST) * p.behind);
  markers.dispose();
});
