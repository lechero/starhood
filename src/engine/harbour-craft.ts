// The traffic about the station the flagship lies at, as ships in the scene:
// the station's own boats and every runner on a call there. Their frame is
// the station's own, in metres, and the view keeps it at true scale: the
// station's model shrinks away as the camera pulls back, and they do not.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Matrix4,
  Mesh,
  Points,
  PointsMaterial,
  Vector3,
  type Texture,
} from 'three';
import { lagrangePoint } from '../lib/flight/lagrange';
import type { CraftKind, Cyl } from '../lib/vessel/traffic';
import { pointShips, type PointShipId } from '../lib/world/point-ships';
import { lengthM } from './aurora/airframes';
import { eagleGeometry } from './aurora/eagles';
import { auroraMaterial } from './aurora/mesh';
import { petrelGeometry } from './aurora/petrel';
import { axial, stationScale, workboatMetresPerUnit } from './docking';
import { facilityKey } from './facilities';
import { kindInk, type Harbour } from './harbour';
import { hullMaterial } from './hull-material';
import { kestrelGeometry, mammothGeometry, miteGeometry } from './mining-vessels';
import { pointShip } from './point-ships';
import type { Port } from './ship-ports';

// Seen from a ship a mile long these are small. A coarse build is plenty.
const coarse = 0.4;
// The wheel's hub on the station's axis, in its model's own units.
const hubHeight = 222;
// A wingman flies this far off her leader's quarter, in metres.
const echelon = { back: 46, out: 38 };
const most = 48;

// A hull of the balance points, in metres, with her nose further out the longer she is:
// the berths were laid out for a ship of this length.
const berthed = 260;
/** What the boats of a way station are, where a port has workboats. */
const pointBoats: Partial<Record<CraftKind, PointShipId>> = { tug: 'badger', courier: 'errand', patrol: 'whistle' };
type Model = { geometry: BufferGeometry; metres: number; out?: number; painted?: boolean };
const pointModel = (id: PointShipId): Model => ({
  geometry: pointShip(id, 'flight').geometry,
  metres: 1,
  out: Math.max(0, (pointShips[id].metres - berthed) / 2),
  painted: true,
});
const models: Record<CraftKind, () => Model> = {
  freighter: () => ({ geometry: mammothGeometry(), metres: workboatMetresPerUnit }),
  courier: () => ({ geometry: kestrelGeometry(), metres: workboatMetresPerUnit }),
  tug: () => ({ geometry: miteGeometry(), metres: workboatMetresPerUnit }),
  shuttle: () => fitted(petrelGeometry(coarse), lengthM.petrel),
  escort: () => fitted(eagleGeometry(false, coarse), lengthM.eagle),
  patrol: () => fitted(eagleGeometry(false, coarse), lengthM.eagle),
  // The long beats are flown in the cutter of the Still Watch, whoever's name is
  // on her, and every raider looks like the same bad idea.
  police: () => pointModel('constable'),
  pirate: () => pointModel('pickpocket'),
  // A ship of the fleet keeps a station in orbit and comes alongside none,
  // so no rim ever shows her. This entry only completes the table.
  capital: () => ({ geometry: mammothGeometry(), metres: workboatMetresPerUnit }),
};
// Scale an airframe to its published length, nose to tail.
function fitted(geometry: BufferGeometry, metres: number): Model {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  return { geometry, metres: metres / (box.max.x - box.min.x) };
}

export function harbourCraft(dot: Texture) {
  const root = new Group();
  root.name = 'Station traffic';
  const alloy = auroraMaterial(),
    paint = hullMaterial();
  // By the hull she flies: one of the balance points, or the usual one of her kind.
  type Hull = CraftKind | PointShipId;
  const built = new Map<Hull, Model>();
  const pools = new Map<Hull, Mesh[]>();
  const used = new Map<Hull, number>();
  // One running light a ship, in her kind's colour.
  const lamps = new BufferGeometry();
  const lampAt = new Float32Array(most * 3),
    lampInk = new Float32Array(most * 3);
  lamps.setAttribute('position', new BufferAttribute(lampAt, 3));
  lamps.setAttribute('color', new BufferAttribute(lampInk, 3));
  const lights = new Points(
    lamps,
    new PointsMaterial({
      map: dot,
      size: 11,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  lights.frustumCulled = false;
  root.add(lights);
  const ink = new Color();
  const at = new Vector3(),
    ahead = new Vector3(),
    nose = new Vector3(),
    up = new Vector3(),
    side = new Vector3();
  const basis = new Matrix4();
  let hub = 0;
  let lit = 0;
  let last = Number.NaN;
  // What each ship in sight is called and is doing, for the ink over the scene.
  const tags: { at: Vector3; name: string; doing: string; kind: CraftKind; own: boolean }[] = [];
  const spare: Vector3[] = [];
  const centre = new Vector3();
  const tag = (kind: CraftKind, name: string, doing: string, own: boolean) => {
    const mark = (spare[tags.length] ??= new Vector3()).copy(at);
    tags.push({ at: root.localToWorld(mark), name, doing, kind, own });
  };

  const point = (cyl: Cyl, out: Vector3) =>
    out.set(cyl.rho * Math.cos(cyl.phi), hub + cyl.up, cyl.rho * Math.sin(cyl.phi));

  function mesh(hull: Hull) {
    let model = built.get(hull);
    if (!model) {
      // The two fighter kinds share one airframe.
      const twin = hull === 'escort' ? built.get('patrol') : hull === 'patrol' ? built.get('escort') : undefined;
      model = twin ?? (hull in pointShips ? pointModel(hull as PointShipId) : models[hull as CraftKind]());
      built.set(hull, model);
    }
    const pool = pools.get(hull) ?? [];
    pools.set(hull, pool);
    const n = used.get(hull) ?? 0;
    used.set(hull, n + 1);
    if (!pool[n]) {
      pool[n] = new Mesh(model.geometry, model.painted ? paint : alloy);
      pool[n].scale.setScalar(model.metres);
      pool[n].userData.out = model.out ?? 0;
      root.add(pool[n]);
    }
    pool[n].visible = true;
    return pool[n];
  }

  // One ship, or a flight of them, where `berth` puts her and heading for `next`.
  function show(
    { kind, craft: own, count }: { kind: CraftKind; craft?: PointShipId; count: number },
    berth: Cyl,
    next: Cyl | undefined,
    noseIn: boolean,
    strobe: number,
  ) {
    point(berth, at);
    // Nose to the hub alongside. Under way she points where she is going.
    nose.set(-Math.cos(berth.phi), 0, -Math.sin(berth.phi));
    if (!noseIn && next && point(next, ahead).sub(at).lengthSq() > 1e-4) nose.copy(ahead).normalize();
    up.set(0, 1, 0);
    side.crossVectors(up, nose);
    if (side.lengthSq() < 1e-6) side.set(0, 0, 1);
    side.normalize();
    up.crossVectors(nose, side);
    // The models carry their nose on +x and their keel on -z.
    basis.makeBasis(nose, side, up);
    for (let i = 0; i < count; i++) {
      const craft = mesh(own ?? kind);
      craft.quaternion.setFromRotationMatrix(basis);
      craft.position
        .copy(at)
        .addScaledVector(nose, -echelon.back * i)
        .addScaledVector(side, echelon.out * i);
      craft.position.x += craft.userData.out * Math.cos(berth.phi);
      craft.position.z += craft.userData.out * Math.sin(berth.phi);
      if (lit >= most) continue;
      craft.position.toArray(lampAt, lit * 3);
      ink.set(kindInk[kind]).multiplyScalar(strobe);
      ink.toArray(lampInk, lit * 3);
      lit++;
    }
  }

  return {
    root,
    // Returns true while anything about the station is moving.
    update(harbour: Harbour | undefined, port: Port | undefined) {
      for (const [kind, pool] of pools) {
        for (const craft of pool) craft.visible = false;
        used.set(kind, 0);
      }
      lit = 0;
      tags.length = 0;
      const key = port && facilityKey(port);
      root.visible = !!harbour && !!key && !!harbour.place(key);
      if (!harbour || !port || !key || !root.visible) return false;
      hub = axial(hubHeight, stationScale(port));
      const now = harbour.about(key),
        soon = harbour.about(key, harbour.time + 1);
      // Every light beats once in two seconds of the clock, each out of step.
      const beat = (i: number) => ((harbour.time + i * 0.37) % 2 < 0.24 ? 1 : 0.42);
      const local = lagrangePoint(port.id) ? pointBoats : {};
      let moving = false;
      root.updateWorldMatrix(true, false);
      root.localToWorld(centre.set(0, hub, 0));
      // Ships on a call are named first, so the station's boats give way to them.
      now.callers.forEach((seen, i) => {
        const next = soon.callers.find((other) => other.id === seen.id);
        show(seen, seen.berth!, next?.berth, !!seen.noseIn, beat(i + 7));
        tag(seen.kind, seen.name, seen.label.split(' · ')[0], false);
        moving ||= seen.moving;
      });
      now.boats.forEach((boat, i) => {
        show({ ...boat, craft: local[boat.kind] }, boat.berth, soon.boats[i]?.berth, boat.noseIn, beat(i));
        if (boat.stage !== 'berthed') tag(boat.kind, boat.name, boat.label.split(' · ')[0], true);
        moving ||= boat.stage !== 'berthed';
      });
      lamps.setDrawRange(0, lit);
      lamps.attributes.position.needsUpdate = true;
      lamps.attributes.color.needsUpdate = true;
      // A held clock holds them all.
      const ran = harbour.time !== last;
      last = harbour.time;
      return moving && ran;
    },
    // A ring and a name over each ship. `screen` gives a scene point on the ink.
    ink(
      ctx: CanvasRenderingContext2D,
      screen: (world: Vector3) => { x: number; y: number } | undefined,
      blocked: { x: number; y: number; w: number; h: number }[] = [],
    ) {
      if (!root.visible) return;
      const taken = blocked.slice();
      const hubAt = screen(centre);
      const halfWidth = ctx.canvas.clientWidth / 2;
      const halfHeight = ctx.canvas.clientHeight / 2;
      ctx.save();
      ctx.font = '11px ui-monospace,monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.lineWidth = 1;
      for (const { at, name, doing, kind, own } of tags) {
        const p = screen(at);
        if (!p || blocked.some((b) => Math.abs(b.x - p.x) < b.w / 2 + 7 && Math.abs(b.y - p.y) < b.h / 2 + 7)) continue;
        // From far off the station and all alongside it are one cluster of
        // lights. Only a ship on her way in or out is named.
        if ((own || doing === 'Berthed') && hubAt && Math.hypot(p.x - hubAt.x, p.y - hubAt.y) < 44) continue;
        const color = kindInk[kind];
        ctx.strokeStyle = color + 'c0';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.stroke();
        const text = name + ' · ' + doing;
        const w = ctx.measureText(text).width + 10,
          h = 17;
        // Right of the ship, or left when a neighbour has the room.
        const spot = [
          [1, -10],
          [-1, -10],
          [1, 12],
          [-1, 12],
          [1, -30],
          [-1, -30],
        ]
          .map(([side, lift]) => ({ x: p.x + side * (12 + w / 2), y: p.y + lift, w, h }))
          .find(
            (s) =>
              Math.abs(s.x) + w / 2 + 3 <= halfWidth &&
              Math.abs(s.y) + h / 2 + 3 <= halfHeight &&
              !taken.some((o) => Math.abs(s.x - o.x) < (s.w + o.w) / 2 && Math.abs(s.y - o.y) < (s.h + o.h) / 2),
          );
        if (!spot) continue;
        taken.push(spot);
        ctx.fillStyle = '#041120d9';
        ctx.beginPath();
        ctx.roundRect(spot.x - w / 2, spot.y - h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillText(text, spot.x - w / 2 + 5, spot.y + 0.5);
      }
      ctx.restore();
    },
    dispose() {
      for (const model of new Set(built.values())) model.geometry.dispose();
      alloy.dispose();
      paint.dispose();
      lamps.dispose();
      lights.material.dispose();
    },
  };
}
