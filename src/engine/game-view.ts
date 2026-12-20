import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  WebGLRenderer,
} from 'three';
import { sol } from '~/data/sol';
import type { Layout, View } from '~/lib/game/layout';
import { ports, type Patrol } from '~/lib/game/patrol';
import { eagleGeometry } from './aurora/eagles';
import { explorerGeometry } from './aurora/fittings';
import { auroraMaterial } from './aurora/mesh';
import { registryPaint } from './aurora/paint';
import { driveOffsets } from './aurora/shell';
import { ramp } from './aurora/sortie';
import { gameCamera } from './game-camera';
import { gameCombat } from './game-combat';
import { paintSky } from './game-sky';
import { makeStation } from './orbital-station';
import { orbitalPort } from './ship-ports';
import { plumeMaterial } from './ship-effects';
import { planet } from './ship-worlds';
import { makeGlowTexture } from './textures';

// Dust streams past in the keel frame. Parallax and direction follow the
// pilot's camera, including when looking back at the exhaust.
function makeDust() {
  const seeds = Array.from({ length: 260 }, () => ({
    x: Math.random() * 1000,
    y: (Math.random() - 0.5) * 950,
    z: (Math.random() - 0.5) * 620,
  }));
  const lines = new BufferGeometry();
  const points = new Float32BufferAttribute(new Float32Array(seeds.length * 6), 3);
  lines.setAttribute('position', points);
  const material = new LineBasicMaterial({
    color: 0xadf1ff,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const mesh = new LineSegments(lines, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(progress: number, power: number) {
      mesh.visible = power > 0;
      if (!mesh.visible) return;
      material.opacity = power * 0.42;
      seeds.forEach((s, i) => {
        const x = 500 - ((s.x + 4500 * progress) % 1000);
        points.setXYZ(2 * i, x, s.y, s.z);
        points.setXYZ(2 * i + 1, x + 24 * power, s.y, s.z);
      });
      points.needsUpdate = true;
    },
    dispose() {
      lines.dispose();
      material.dispose();
    },
  };
}

export function gameView(canvas: HTMLCanvasElement, sky: HTMLCanvasElement, zoom: (direction: number) => void) {
  paintSky(sky);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.autoClear = false;
  const orbit = gameCamera(canvas.parentElement!, zoom);
  const camera = orbit.camera;
  // Only the distant sky and orbital horizon use a separate backdrop pass.
  // Route, hull, contacts and every combat effect share the orbit camera.
  const space = new Scene(),
    fleet = new Scene();
  const chart = new PerspectiveCamera((2 * Math.atan(0.025) * 180) / Math.PI, 1, 1, 1e6);
  const formation = new Group();
  fleet.add(formation);
  const worlds = ports.map(({ id }) => {
    const model = planet(
      sol.bodies.find((body) => body.id === id)!,
      () => {},
    );
    space.add(model.pole);
    return model;
  });
  const registry = registryPaint();
  const hull = new Mesh(explorerGeometry(), auroraMaterial(registry));
  const ship = new Group();
  ship.add(hull);
  const dust = makeDust();
  formation.add(ship, dust.mesh);
  const station = makeStation();
  const dock = new Group();
  station.sunlight.set(-0.2, 0.7, 0.8).normalize();
  dock.add(station.mesh);
  space.add(dock);
  let berth = -1;
  const dot = makeGlowTexture(0.06);
  const light = new SpriteMaterial({ map: dot, color: 0x37bcff, blending: AdditiveBlending, depthWrite: false });
  const glow = new SpriteMaterial({
    map: dot,
    color: 0x1775ff,
    blending: AdditiveBlending,
    depthWrite: false,
    opacity: 0.32,
  });
  const plane = new PlaneGeometry();
  // Composite additive exhaust against an opaque sky in the same framebuffer.
  const stars = new CanvasTexture(sky);
  stars.colorSpace = SRGBColorSpace;
  const backdrop = new Mesh(plane, new MeshBasicMaterial({ map: stars, depthWrite: false }));
  backdrop.renderOrder = -1;
  space.add(backdrop);
  const plume = plumeMaterial(true);
  function engine(root: Group, x: number, y: number, scale: number) {
    const jet = new Mesh(plane, plume);
    jet.frustumCulled = false;
    jet.rotation.z = Math.PI / 2;
    jet.position.set(x, y, 0);
    jet.scale.setScalar(scale);
    const lamp = new Sprite(light),
      bloom = new Sprite(glow);
    lamp.position.set(x - 1.2 * scale, y, 0);
    lamp.scale.setScalar(25 * scale);
    bloom.position.set(x - 5 * scale, y, 0);
    bloom.scale.setScalar(67 * scale);
    root.add(jet, lamp, bloom);
  }
  for (const y of driveOffsets) engine(ship, -120, y, 1);
  const small = auroraMaterial();
  const eagle = eagleGeometry();
  const wing = [0, 1].map(() => {
    const craft = new Group();
    craft.add(new Mesh(eagle, small));
    for (const y of [-1.72, 1.72]) engine(craft, -6.4, y, 0.16);
    ship.add(craft);
    return craft;
  });
  const reserves: Mesh[] = [];
  for (const y of [-15.4, 15.4]) {
    for (const x of [42, 52, 62, 72]) {
      const reserve = new Mesh(eagle, small);
      reserve.position.set(x, y, 7.5);
      reserve.scale.setScalar(0.49);
      ship.add(reserve);
      if (x === 52) reserves.push(reserve);
    }
  }
  const combat = gameCombat(ship, small);
  formation.add(combat.root);
  let last: Layout | undefined;
  function draw(p: Patrol, view: View, tracking: boolean, box: Layout, t: number, dt: number, still: boolean) {
    const { w, h, beacon, size, narrow } = box;
    const frame = orbit.frame(p, view, tracking, box, t, dt, still);
    const { overview, nav, flight, approach, overlay } = frame;
    formation.position.copy(frame.carrier);
    ship.rotation.z = frame.course * ramp(nav, 0.5, 1);
    if (last !== box) {
      renderer.setSize(w, h, false);
      chart.aspect = w / h;
      chart.position.z = h * 20;
      chart.updateProjectionMatrix();
      chart.updateMatrixWorld();
      const cover = Math.max(w / sky.width, h / sky.height) * 2.1;
      backdrop.scale.set(cover * sky.width, cover * sky.height, 1);
      backdrop.position.z = -20 * h;
      last = box;
    }
    backdrop.material.color.setScalar(0.21 + flight * 0.79);
    backdrop.position.x = -0.035 * w * Math.sin(frame.a);
    backdrop.position.y = -0.02 * h * (frame.b - 1);
    const arrival = ramp(p.progress, 0.55, 1);
    const departure = ramp(p.progress, 0, 0.44);
    const burn = still || p.phase === 'combat' ? 0 : departure * (1 - arrival);
    dust.update(p.progress, flight * burn);
    dock.visible = flight > 0 && approach > 0;
    if (dock.visible) {
      if (berth !== p.target) {
        const { id, slot } = ports[p.target];
        station.show(orbitalPort(id, slot));
        station.mesh.geometry.computeBoundingSphere();
        station.mesh.position.copy(station.mesh.geometry.boundingSphere!.center).negate();
        berth = p.target;
      }
      dock.position.set(w * (narrow ? 0.22 : 0.26), h * (narrow ? 0.185 : 0.205), 0);
      dock.rotation.set(-1.04, 0.48 + 0.07 * Math.sin(t * 0.35), -0.28);
      dock.scale.setScalar((size * 0.22 * approach * flight) / station.mesh.geometry.boundingSphere!.radius);
      station.advance(dt, still);
    }
    const r = Math.max(w * 1.02, h * 0.92);
    const horizonX = w * 0.93,
      horizonY = h * (narrow ? 0.59 : 0.56) + r;
    for (const [i, world] of worlds.entries()) {
      const home = p.save.home === i,
        target = p.target === i;
      const mapped = overlay.navigation > 0;
      const scene = mapped ? fleet : space;
      if (world.pole.parent !== scene) scene.add(world.pole);
      world.pole.visible = mapped || (flight > 0 && ((home && departure < 1) || target));
      if (!world.pole.visible) continue;
      if (mapped) {
        const point = frame.chart[i];
        world.pole.position.copy(point.position);
        world.pole.scale.setScalar(point.radius);
        world.pole.rotation.set(-0.15, 0.2, -Math.PI / 2 - 0.34, 'ZXY');
        world.rotate(2451545.25 + t * 0.0005, false, [-0.5, -0.86, 0.25], [0, 0, 1], camera, 0.5);
        continue;
      }
      const radius = home ? r : beacon.r + (r - beacon.r) * arrival;
      const x = home ? horizonX - departure * w * 0.75 : beacon.x + (horizonX - beacon.x) * arrival;
      const cy = home ? horizonY + departure * h * 0.48 : beacon.y + (horizonY - beacon.y) * arrival;
      world.pole.position.set(x - w / 2, h / 2 - cy - (home || arrival > 0 ? h * overview : 0), 0);
      world.pole.scale.setScalar(radius * flight);
      world.pole.rotation.set(-0.15, 0.2, -0.34);
      const large = home || arrival > 0.1;
      world.rotate(
        2451545.25 + t * 0.0005,
        large,
        large ? [-0.38, -1, 0.36] : [0.86, -0.5, -0.25],
        [0, 0, 1],
        chart,
        0,
      );
    }
    combat.draw(p, overview, nav, still);
    for (const reserve of reserves) reserve.visible = !p.wing.length;
    renderer.clear();
    renderer.render(space, chart);
    renderer.clearDepth();
    plume.uniforms.power.value = 0.84 + 0.16 * burn;
    plume.uniforms.phase.value = t * 1.7;
    plume.uniforms.reach.value = 12 + flight * (57 + burn * 74);
    for (const [i, craft] of wing.entries()) {
      craft.visible = flight > 0.25 && p.phase !== 'combat';
      craft.position.set(-5 + 53 * i, 87 + 9 * i, 16 + Math.sin(t * 0.8 + i) * 2.5);
      craft.rotation.x = 0.16 + 0.13 * Math.sin(t * 0.62 + i);
      craft.scale.setScalar((1.68 - 0.42 * i) * flight);
    }
    renderer.render(fleet, camera);
    return overlay;
  }
  return {
    draw,
    reset: orbit.reset,
    dispose() {
      orbit.dispose();
      dust.dispose();
      combat.dispose();
      station.dispose();
      worlds.forEach((world) => world.dispose());
      for (const resource of [
        stars,
        backdrop.material,
        registry,
        hull.geometry,
        hull.material,
        dot,
        light,
        glow,
        plane,
        plume,
        small,
        eagle,
      ])
        resource.dispose();
      renderer.dispose();
    },
  };
}
