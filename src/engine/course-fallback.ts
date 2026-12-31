import { Color, Euler, Quaternion, Vector3, type BufferGeometry } from 'three';
import { planetMap } from '../lib/astro/planet-map';
import { explorerSymbol } from './aurora/fittings';
import { stationGeometry } from './orbital-station';
import { facilityKey } from './facilities';
import type { DeckStatus } from './ship-ports';
import type { CourseFrame } from './ship-course';
import { hullPose, shipOrbit } from './ship-transit';

// When WebGL is unavailable, project the low-detail hull and bake the
// station once per destination. The chart and camera math are shared.
function drawMesh(ctx: CanvasRenderingContext2D, geometry: BufferGeometry, rotation: Quaternion, radius: number) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry.boundingSphere!;
  const { position, color } = geometry.attributes;
  const index = geometry.index;
  const vertex = (i: number) =>
    new Vector3()
      .fromBufferAttribute(position, index ? index.getX(i) : i)
      .sub(bounds.center)
      .applyQuaternion(rotation)
      .multiplyScalar(radius / bounds.radius);
  const triangles = [];
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = vertex(i),
      b = vertex(i + 1),
      c = vertex(i + 2);
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (Math.abs(normal.z) < 0.04) continue;
    normal.normalize();
    const light = 0.63 + 0.55 * Math.abs(normal.dot(key));
    const tint = new Color().fromBufferAttribute(color, index ? index.getX(i) : i).multiplyScalar(light);
    triangles.push({ a, b, c, z: a.z + b.z + c.z, tint: tint.getStyle() });
  }
  ctx.lineWidth = 0.55;
  for (const { a, b, c, tint } of triangles.sort((a, b) => a.z - b.z)) {
    ctx.beginPath();
    ctx.moveTo(a.x, -a.y);
    ctx.lineTo(b.x, -b.y);
    ctx.lineTo(c.x, -c.y);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = tint;
    ctx.fill();
    ctx.stroke();
  }
}
const key = new Vector3(-0.25, 0.62, 0.75).normalize();

export function courseFallback(wake: () => void) {
  const hull = explorerSymbol();
  const maps = new Map<string, HTMLImageElement>();
  function thumbnail() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 128, 128);
    return ctx;
  }
  const stationImage = thumbnail(),
    shipImage = thumbnail();
  let station = '';
  const orientation = new Quaternion(),
    bearing = new Quaternion(),
    lastPose = new Quaternion(0, 0, 0, 0);
  return {
    draw(ctx: CanvasRenderingContext2D, frame: CourseFrame, s: DeckStatus) {
      const { ship, station: dock } = frame;
      ctx.save();
      for (const {
        site: { body },
        x,
        y,
        r,
      } of frame.planets) {
        const src = planetMap(body.id, true);
        let map = maps.get(body.id);
        if (src && !map) {
          map = new Image();
          map.onload = wake;
          map.src = src;
          maps.set(body.id, map);
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = body.color;
        ctx.fill();
        if (map?.naturalWidth) ctx.drawImage(map, x - r * 2, y - r, r * 4, r * 2);
        const shade = ctx.createRadialGradient(x - 0.38 * r, y - 0.38 * r, 0, x, y, 1.1 * r);
        shade.addColorStop(0, '#ffffff2e');
        shade.addColorStop(0.51, '#0816221a');
        shade.addColorStop(1, '#010918f2');
        ctx.fillStyle = shade;
        ctx.fill();
        ctx.restore();
      }
      if (frame.sun) {
        ctx.beginPath();
        ctx.arc(frame.sun.x, frame.sun.y, frame.sun.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffcd75';
        ctx.fill();
      }
      if (!frame.combined && frame.visible(dock, dock.r)) {
        const port = s.destination!.port;
        if (station !== facilityKey(port)) {
          station = facilityKey(port);
          stationImage.clearRect(-128, -128, 256, 256);
          // A quarter of the triangles is plenty for a baked thumbnail.
          const geometry = stationGeometry(port, false, true, 0.5);
          drawMesh(stationImage, geometry, new Quaternion().setFromEuler(new Euler(-0.65, 0.18, -0.36)), 125);
          geometry.dispose();
        }
        ctx.drawImage(stationImage.canvas, dock.x - dock.r, dock.y - dock.r, dock.r * 2, dock.r * 2);
      }
      if (frame.visible(ship, ship.r)) {
        const pose = frame.bow ? hullPose(frame.bow.heading, frame.bow.pitch, bearing) : s.motion.pose;
        shipOrbit(frame.azimuth, frame.polar, orientation).invert().multiply(pose);
        if (orientation.angleTo(lastPose) > 0.002) {
          shipImage.clearRect(-128, -128, 256, 256);
          drawMesh(shipImage, hull, orientation, 125);
          lastPose.copy(orientation);
        }
        ctx.drawImage(shipImage.canvas, ship.x - ship.r, ship.y - ship.r, ship.r * 2, ship.r * 2);
      }
      ctx.restore();
    },
    dispose() {
      hull.dispose();
      for (const image of maps.values()) image.onload = null;
    },
  };
}
