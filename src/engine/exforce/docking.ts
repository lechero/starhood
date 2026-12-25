import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';

// How one ship docks with another. Every rule about it is in this file, so that
// a docking animation has one place to ask.
//
// A guest brings a port: the collar on a warship, or the feet of a landing
// craft. A host offers bays: clamps on a star carrier, or pads in a hangar. A
// bay says how much free room it has, and `berth` works out where a guest comes
// to rest in it, how far the clamp must run out, or why she does not fit. It
// needs nothing but the two meshes and their lengths, so it takes any ship.
//
// Positions are in the units of the ship they belong to, 400 to her length.
// Room is in metres.

// One docking collar for the whole galaxy, whatever the size of the ship.
export const collarMetres = 8;
// Its radius in the thousandths of a ship's length that hulls are drawn in.
export const gauge = (metres: number) => (1000 * collarMetres) / metres;

export type Port = {
  // The middle of the face that touches the clamp or the deck.
  at: Vec3;
  // Out of the ship.
  out: Vec3;
  // Radius of the collar.
  size: number;
};

// The room is a trench that runs along `ahead`. Its floor lies `clear` below
// the face of the clamp. Its walls stand `half` from the middle and may lean
// outward by `flare`, as between two rows of ships round one spine.
export type Room = {
  fore: number;
  aft: number;
  half: number;
  flare?: number;
  clear: number;
  // From the face of the clamp to the ceiling. Open space has none.
  height?: number;
};

export type Bay = {
  id: string;
  name: string;
  // A clamp takes a collar. A pad takes a craft on her feet.
  kind: 'clamp' | 'pad';
  // The face of the clamp when it is run in, or the middle of the pad.
  at: Vec3;
  // From the bay towards the guest.
  out: Vec3;
  // Where the bow of a docked ship points.
  ahead: Vec3;
  room: Room;
  // How far the clamp runs out, in metres.
  reach?: number;
  // The way in, in the host's units, from open space to the last point before
  // the bay. Without one a guest comes straight in along `out`.
  lane?: Vec3[];
  // Something of her own that she carries in this bay, such as a container. It
  // is drawn with the hull, the clamp is shut on it, and no ship can come in.
  load?: string;
};

// The moving parts of a clamp, drawn in the host's units about its face: +Z
// towards the guest, +X ahead. The mast is a telescope, so its stages nest in a
// socket. A jaw is drawn shut on the +X side, and hinges at `hinge`.
export type Clamp = {
  stages: (() => BufferGeometry)[];
  head: () => BufferGeometry;
  jaw: () => BufferGeometry;
  jaws: number;
  hinge: [out: number, up: number];
  // How far a jaw swings open, in radians.
  open: number;
};

// Run out by so many metres, and closed from 0 to 1.
export type Grip = { reach: number; shut: number };
export const idle: Grip = { reach: 0, shut: 0 };

export type Guest = { mesh: BufferGeometry; metres: number };
export type Berthed = Grip & { matrix: Matrix4 };
export type Refusal = { refused: 'length' | 'beam' | 'height' };
// Free space kept between any two hulls, in metres.
export const margin = 4;

const v = (p: Vec3) => new Vector3(...p);

// The ports a hull drew for itself. `finish` files them with the mesh.
export const portsOf = (mesh: BufferGeometry) => (mesh.userData.ports ?? []) as Port[];

// The belly of a hull that draws no port: how far she reaches, and the lowest
// skin at places round her middle. Measured once, for it reads every triangle.
type Belly = { fore: number; aft: number; low: number; skins: [x: number, z: number][] };
const bellies = new WeakMap<BufferGeometry, Belly>();
function bellyOf(mesh: BufferGeometry): Belly {
  const known = bellies.get(mesh);
  if (known) return known;
  const { position } = mesh.attributes;
  let low = Infinity,
    fore = -Infinity,
    aft = Infinity;
  for (let i = 0; i < position.count; i++) {
    low = Math.min(low, position.getZ(i));
    fore = Math.max(fore, position.getX(i));
    aft = Math.min(aft, position.getX(i));
  }
  const skins = Array.from({ length: 13 }, (_, i): [number, number] => {
    const x = (fore + aft) / 2 + ((i - 6) / 6) * 0.16 * (fore - aft),
      z = bellyAt(mesh, x);
    return [x, Number.isFinite(z) ? z : low];
  });
  const belly = { fore, aft, low, skins };
  bellies.set(mesh, belly);
  return belly;
}

// A port for such a hull. For a pad: the feet, under her middle. For a clamp:
// the place near the middle of the belly where the least sticks out, among
// those that leave her bow and her stern inside the bay.
type Place = { kind: Bay['kind']; room?: Pick<Bay['room'], 'fore' | 'aft'> };
function madePort(mesh: BufferGeometry, { kind, room }: Place, metres: number): Port {
  const { fore, aft, low, skins } = bellyOf(mesh);
  const middle = (fore + aft) / 2,
    long = fore - aft,
    scale = metres / 400;
  if (kind === 'pad') return { at: [middle, 0, low], out: [0, 0, -1], size: long / 20 };
  const inside = skins.filter(([x]) => !room || ((fore - x) * scale <= room.fore && (x - aft) * scale <= room.aft));
  // Lower skin wins, but not for the sake of a step far from the middle.
  const price = ([x, z]: [number, number]) => z + 0.0375 * Math.abs(x - middle);
  const [x, z] = (inside.length ? inside : skins).reduce((best, next) => (price(next) < price(best) ? next : best));
  return { at: [x, 0, z], out: [0, 0, -1], size: long / 60 };
}

// The lowest skin on the keel line at x, found triangle by triangle.
function bellyAt(mesh: BufferGeometry, x: number) {
  const { position } = mesh.attributes,
    { index } = mesh;
  let low = Infinity;
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((n) => index?.getX(n) ?? n);
    const [ax, bx, cx] = [position.getX(a) - x, position.getX(b) - x, position.getX(c) - x];
    if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue;
    const [ay, by, cy] = [position.getY(a), position.getY(b), position.getY(c)];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const u = (bx * cy - cx * by) / area,
      w = (cx * ay - ax * cy) / area,
      t = 1 - u - w;
    if (u < -1e-6 || w < -1e-6 || t < -1e-6) continue;
    low = Math.min(low, u * position.getZ(a) + w * position.getZ(b) + t * position.getZ(c));
  }
  return low;
}

// Where a ship is held in a bay: at her own collar, or else where it suits.
export const portFor = (mesh: BufferGeometry, place: Place, metres = 400) =>
  (place.kind === 'clamp' ? portsOf(mesh)[0] : undefined) ?? madePort(mesh, place, metres);

// Three axes from a normal and a rough forward: ahead, to port and out.
function axes(out: Vec3, ahead: Vec3) {
  const n = v(out).normalize(),
    a = v(ahead);
  a.addScaledVector(n, -a.dot(n)).normalize();
  return new Matrix4().makeBasis(a, n.clone().cross(a), n);
}

// From metres about the face of a bay, X ahead and Z towards the guest, to the
// units of her host. Whatever is drawn round a bay is drawn in this frame.
export const standing = (bay: Pick<Bay, 'at' | 'out' | 'ahead'>, host: number) =>
  new Matrix4()
    .makeTranslation(v(bay.at))
    .multiply(axes(bay.out, bay.ahead))
    .multiply(new Matrix4().makeScale(400 / host, 400 / host, 400 / host));

// Lay the guest's port on the face of the bay, run out by `reach` metres. The
// matrix takes points of her mesh to the host's units.
export function seated(bay: Bay, host: number, guest: Guest, reach = 0) {
  const port = portFor(guest.mesh, bay, guest.metres),
    scale = guest.metres / host,
    out = v(bay.out).normalize();
  const mine = axes(port.out, [1, 0, 0]),
    theirs = axes(out.clone().negate().toArray() as Vec3, bay.ahead);
  const face = v(bay.at).addScaledVector(out, (reach * 400) / host);
  return new Matrix4()
    .makeTranslation(face)
    .multiply(theirs)
    .multiply(mine.transpose())
    .multiply(new Matrix4().makeScale(scale, scale, scale))
    .multiply(new Matrix4().makeTranslation(v(port.at).negate()));
}

// Where a guest comes to rest. The clamp runs out just far enough to hold every
// part of her clear of the floor and the walls.
export function berth(bay: Bay, guest: Guest): Grip | Refusal {
  const { position } = guest.mesh.attributes,
    port = portFor(guest.mesh, bay, guest.metres),
    scale = guest.metres / 400,
    { room } = bay;
  const out = v(port.out).normalize(),
    ahead = new Vector3(1, 0, 0);
  ahead.addScaledVector(out, -ahead.dot(out)).normalize();
  const across = out.clone().cross(ahead),
    p = new Vector3(),
    at = v(port.at);
  const flare = room.flare ?? 0,
    keep = bay.kind === 'pad' ? 0 : margin;
  let reach = 0,
    tall = 0;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(at).multiplyScalar(scale);
    const along = p.dot(ahead),
      side = Math.abs(p.dot(across)),
      // How far this point stands beyond the port, towards the bay.
      proud = p.dot(out);
    if (along > room.fore || -along > room.aft) return { refused: 'length' };
    if (bay.kind === 'clamp') reach = Math.max(reach, proud + keep - room.clear);
    tall = Math.max(tall, -proud);
    const spare = room.half - keep - side;
    if (flare) reach = Math.max(reach, proud - room.clear - spare / flare);
    else if (spare < 0) return { refused: 'beam' };
  }
  if (reach > (bay.reach ?? 0)) return { refused: flare ? 'beam' : 'height' };
  if (reach + tall > (room.height ?? Infinity)) return { refused: 'height' };
  return { reach, shut: 1 };
}

export function dock(bay: Bay, host: number, guest: Guest): Berthed | Refusal {
  const rest = berth(bay, guest);
  return 'refused' in rest ? rest : { ...rest, matrix: seated(bay, host, guest, rest.reach) };
}

// Where the guest is on her way in: 0 is the first point of the lane and 1 is
// docked. She slows all the way, as on a steady braking burn. The clamp meets
// her over the last fifth and closes at the end. `rest` is what `berth` said.
export function approach(bay: Bay, host: number, guest: Guest, rest: Grip, t: number): Berthed {
  const docked = seated(bay, host, guest, rest.reach);
  const out = v(bay.out).normalize();
  const far = (400 / host) * (300 + 1.2 * guest.metres);
  const face = v(bay.at);
  const path = bay.lane?.map((p) => v(p).sub(face)) ?? [out.clone().multiplyScalar(far)];
  path.push(new Vector3());
  const legs = path.slice(1).map((p, i) => p.distanceTo(path[i]));
  const whole = legs.reduce((a, b) => a + b, 0);
  let left = whole * (1 - Math.min(1, Math.max(0, t))) ** 2;
  const offset = new Vector3();
  for (let i = legs.length - 1; i >= 0; i--) {
    if (left <= legs[i] || i === 0) {
      offset.lerpVectors(path[i + 1], path[i], legs[i] ? Math.min(1, left / legs[i]) : 0);
      break;
    }
    left -= legs[i];
  }
  const near = Math.min(1, Math.max(0, (t - 0.8) / 0.14));
  return {
    reach: rest.reach * near,
    shut: Math.min(1, Math.max(0, (t - 0.96) / 0.04)),
    matrix: new Matrix4().makeTranslation(offset).multiply(docked),
  };
}

// ---- The clamps as they stand.

// Where each moving part of a clamp stands, for a clamp run out so far.
export function clampParts(clamp: Clamp, bay: Bay, host: number, { reach, shut }: Grip) {
  const home = new Matrix4().makeTranslation(v(bay.at)).multiply(axes(bay.out, bay.ahead));
  const out = (reach * 400) / host;
  const lifted = (z: number) => home.clone().multiply(new Matrix4().makeTranslation(0, 0, z));
  const [r, up] = clamp.hinge,
    lean = clamp.open * (1 - shut);
  return [
    ...clamp.stages.map((part, i) => ({ part, matrix: lifted((out * (i + 1)) / clamp.stages.length) })),
    { part: clamp.head, matrix: lifted(out) },
    ...Array.from({ length: clamp.jaws }, (_, i) => ({
      part: clamp.jaw,
      matrix: lifted(out)
        .multiply(new Matrix4().makeRotationZ(((i + 0.5) * 2 * Math.PI) / clamp.jaws))
        .multiply(new Matrix4().makeTranslation(r, 0, up))
        .multiply(new Matrix4().makeRotationY(lean))
        .multiply(new Matrix4().makeTranslation(-r, 0, -up)),
    })),
  ];
}

// Every clamp of a ship as one mesh. A clamp that is moving can be left out
// and drawn on its own from `clampParts`.
export function clampMesh(clamp: Clamp, bays: Bay[], host: number, grips: ReadonlyMap<string, Grip> = new Map()) {
  const drawn = new Map<() => BufferGeometry, BufferGeometry>();
  const pieces = bays
    .filter((bay) => bay.kind === 'clamp')
    .flatMap((bay) => clampParts(clamp, bay, host, grips.get(bay.id) ?? (bay.load ? { reach: 0, shut: 1 } : idle)))
    .map(({ part, matrix }) => {
      if (!drawn.has(part)) drawn.set(part, part());
      return { mesh: drawn.get(part)!, matrix };
    });
  const whole = joined(pieces);
  for (const mesh of drawn.values()) mesh.dispose();
  return whole;
}

// Several placed meshes as one, with their paint and light.
export function joined(pieces: { mesh: BufferGeometry; matrix: Matrix4 }[]) {
  const names = ['position', 'normal', 'color', 'glow'] as const;
  const count = pieces.reduce((n, p) => n + p.mesh.attributes.position.count, 0),
    corners = pieces.reduce((n, p) => n + p.mesh.index!.count, 0);
  const whole = new BufferGeometry();
  const index = new Uint32Array(corners);
  for (const name of names) {
    const size = name === 'glow' ? 1 : 3;
    whole.setAttribute(name, new BufferAttribute(new Float32Array(count * size), size));
  }
  let first = 0,
    corner = 0;
  for (const { mesh, matrix } of pieces) {
    const placed = mesh.clone().applyMatrix4(matrix);
    for (const name of names) {
      const from = placed.attributes[name],
        to = whole.attributes[name] as BufferAttribute;
      (to.array as Float32Array).set(from.array as Float32Array, first * from.itemSize);
    }
    const order = placed.index!;
    for (let i = 0; i < order.count; i++) index[corner + i] = first + order.getX(i);
    first += placed.attributes.position.count;
    corner += order.count;
  }
  whole.setIndex(new BufferAttribute(index, 1));
  return whole;
}
