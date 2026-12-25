import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Article } from '../../data/encyclopedia/page';
import type { Vec3 } from '../../lib/astro/kepler';
import { hullGeometry } from '../capital-model';
import { capitals } from '../capitals';
import { exforceFleet, exforceShip } from '../exforce-fleet';
import { approach, berth, clampMesh, collarMetres, dock, portFor, portsOf, seated, type Bay } from './docking';
import { hullFiles, loadHull } from './load';
import { aboard, parked } from './model';

// Carriers and Elder machines dock with nobody. The third Dutchman lost her
// ports with her spine.
const alone = new Set([
  'dutchman-1', 'dutchman-2', 'dutchman-3', 'dutchman-4', 'jeraptha-star-carrier', 'sure-thing',
  'bosphuraq-star-carrier', 'rindhalu-star-carrier', 'elder-starship', 'elder-sentinel', 'elder-guardian',
]);
const fleet = exforceFleet.filter((s) => hullFiles.includes(s.hull));
const meshes = new Map<string, Promise<BufferGeometry>>();
const meshOf = (id: string) => {
  if (!meshes.has(id)) meshes.set(id, loadHull(exforceShip(id)!.hull).then(parked));
  return meshes.get(id)!;
};
const guestOf = async (id: string) => ({ mesh: await meshOf(id), metres: exforceShip(id)!.metres });
const hosts = (
  await Promise.all(fleet.map(async (ship) => ({ ship, model: await loadHull(ship.hull) })))
).filter(({ model }) => model.bays || model.states?.some((s) => s.bays));
const v = (p: Vec3) => new Vector3(...p);

// A point of the host in the frame of a bay, in metres from the clamp at rest.
function frame(bay: Bay, host: number) {
  const out = v(bay.out).normalize(),
    ahead = v(bay.ahead);
  ahead.addScaledVector(out, -ahead.dot(out)).normalize();
  const across = out.clone().cross(ahead);
  return (p: Vector3) => {
    const d = p.clone().sub(v(bay.at)).multiplyScalar(host / 400);
    return { along: d.dot(ahead), side: Math.abs(d.dot(across)), up: d.dot(out) };
  };
}
const inside = ({ room }: Bay, { along, side, up }: { along: number; side: number; up: number }, slack = 0) =>
  along < room.fore - slack &&
  -along < room.aft - slack &&
  up > slack - room.clear &&
  up < (room.height ?? Infinity) - slack &&
  side < room.half + (room.flare ?? 0) * (up + room.clear) - slack;

describe('collars', () => {
  it.each(fleet.filter((s) => s.category === 'Ships').map((s) => [s.id, s] as const))('%s', async (id, ship) => {
    const mesh = await meshOf(id),
      ports = portsOf(mesh);
    if (alone.has(id)) return expect(ports).toHaveLength(0);
    expect(ports.length).toBeGreaterThan(0);
    // One size fits every clamp in the galaxy. The first is the one they use.
    for (const { size } of ports) expect((size * ship.metres) / 400).toBeCloseTo(collarMetres, 1);
    const [{ at, out }] = ports;
    expect(Math.hypot(...out)).toBeCloseTo(1, 6);
    expect(out[0]).toBe(0);
    // Near enough to the middle that neither end hangs over the next bay.
    expect(Math.abs(at[0])).toBeLessThan(80);
  });
});

describe.each(hosts.map(({ ship, model }) => [ship.id, ship, model] as const))('bays of %s', (_, ship, model) => {
  const looks = [undefined, ...(model.states ?? [])].filter((s) => (s ? s.bays || s.docked : model.bays));

  it('have names of their own and a clamp to fill them', () => {
    for (const look of looks) {
      const bays = look?.bays ?? model.bays ?? [];
      expect(new Set(bays.map((b) => b.id)).size).toBe(bays.length);
      expect(new Set(bays.map((b) => b.name)).size).toBe(bays.length);
      if (!bays.some((b) => b.kind === 'clamp')) continue;
      expect(model.clamp).toBeDefined();
      const mesh = clampMesh(model.clamp!, bays, ship.metres);
      expect(mesh.attributes.position.array.every(Number.isFinite)).toBe(true);
    }
  });

  it('keep their room free of the ship herself', () => {
    for (const look of looks) {
      const mesh = (look?.geometry ?? model.geometry)(),
        { position } = mesh.attributes,
        index = mesh.index!;
      for (const bay of look?.bays ?? model.bays ?? []) {
        if (bay.load) continue;
        const place = frame(bay, ship.metres);
        const [a, b] = [new Vector3(), new Vector3()];
        let bad = 0;
        // Every corner of every triangle, and the middle of every edge.
        for (let i = 0; i < index.count; i++) {
          a.fromBufferAttribute(position, index.getX(i));
          b.fromBufferAttribute(position, index.getX(i % 3 === 2 ? i - 2 : i + 1));
          for (const p of [a, a.clone().add(b).multiplyScalar(0.5)]) if (inside(bay, place(p), 1.5)) bad++;
        }
        expect(bad, `${bay.id} in ${look?.id ?? 'the ship as she is'}`).toBe(0);
      }
    }
  });

  it('do not share their room', () => {
    for (const look of looks) {
      const bays = look?.bays ?? model.bays ?? [];
      for (const bay of bays) {
        const out = v(bay.out).normalize(),
          ahead = v(bay.ahead).normalize(),
          across = out.clone().cross(ahead),
          { room } = bay;
        for (const other of bays) {
          if (other === bay) continue;
          const place = frame(other, ship.metres);
          for (let i = 0; i <= 8; i++)
            for (let j = 0; j <= 6; j++)
              for (let k = 0; k <= 8; k++) {
                const up = (j / 6) * (Math.min(room.height ?? 320, 320) + room.clear) - room.clear,
                  half = room.half + (room.flare ?? 0) * (up + room.clear);
                const p = v(bay.at)
                  .addScaledVector(ahead, ((-room.aft + (i / 8) * (room.fore + room.aft)) * 400) / ship.metres)
                  .addScaledVector(out, (up * 400) / ship.metres)
                  .addScaledVector(across, ((k / 4 - 1) * half * 400) / ship.metres);
                expect(inside(other, place(p), 0.5), `${bay.id} and ${other.id}`).toBe(false);
              }
        }
      }
    }
  });

  it('hold every guest that a state puts in them', async () => {
    for (const look of [undefined, ...(model.states ?? [])]) {
      const { bays, docked } = aboard(model, look);
      for (const [id, name] of Object.entries(docked)) {
        const bay = bays.find((b) => b.id === id);
        expect(bay, `${id} in ${look?.id ?? 'the ship as she is'}`).toBeDefined();
        const guest = await guestOf(name),
          rest = dock(bay!, ship.metres, guest);
        expect('refused' in rest ? `${name} in ${id}: ${rest.refused}` : '').toBe('');
        if ('refused' in rest) continue;
        // Her port lies on the face of the bay, run out by the reach.
        const port = v(portFor(guest.mesh, bay!, guest.metres).at).applyMatrix4(rest.matrix);
        const face = v(bay!.at).addScaledVector(v(bay!.out).normalize(), (rest.reach * 400) / ship.metres);
        expect(port.distanceTo(face)).toBeLessThan(0.01);
      }
    }
  });
});

describe('hangars', () => {
  const articles: Record<string, Article> = Object.assign(
    {},
    ...Object.values(import.meta.glob<Record<string, Article>>('../../data/exforce/ships/*.ts', { eager: true, import: 'ships' })),
  );
  const crafts = exforceFleet.filter((s) => s.category === 'Small craft');
  const pads = hosts.flatMap(({ ship, model }) => {
    const bays = [undefined, ...(model.states ?? [])].flatMap((s) => aboard(model, s).bays).filter((b) => b.kind === 'pad');
    const said = String(articles[ship.id].facts?.find((f) => f.label === 'Craft carried')?.value ?? '');
    const carried = crafts.filter((c) => new RegExp(`\\b${c.name}s?\\b`).test(said));
    return bays.length && carried.length ? [[ship.id, bays, carried] as const] : [];
  });
  it.each(pads)('%s has room for every craft her page gives her', async (_, bays, carried) => {
    for (const { id } of carried) {
      const guest = await guestOf(id);
      expect(bays.some((b) => !('refused' in berth(b, guest))), id).toBe(true);
    }
  });

  // The wiki says that one barely goes in.
  it('takes a Condor into a Kristang frigate with little to spare', async () => {
    const { bays = [] } = await loadHull('kristang-frigate'),
      guest = await guestOf('condor');
    expect(berth(bays[0], guest)).toHaveProperty('reach');
    const tight = { ...bays[0], room: { ...bays[0].room, fore: bays[0].room.fore - 1.5, aft: bays[0].room.aft - 1.5 } };
    expect(berth(tight, guest)).toEqual({ refused: 'length' });
  });
});

describe('star carriers', () => {
  const rides = async (host: string, ids: string[]) => {
    const { bays = [] } = await loadHull(host),
      guests = await Promise.all(ids.map(guestOf));
    return guests.map((g) => bays.filter((b) => b.kind === 'clamp' && !('refused' in berth(b, g))).length);
  };
  const of = (species: string) =>
    fleet.filter((s) => s.species === species && s.category === 'Ships' && !alone.has(s.id)).map((s) => s.id);

  it('take the whole Kristang fleet in all fifteen bays of the first Dutchman', async () => {
    for (const n of await rides('dutchman-1', of('kristang'))) expect(n).toBe(15);
  });
  it('give the second Dutchman three bays for smaller ships', async () => {
    const { bays } = await loadHull('dutchman-2');
    expect(bays!.filter((b) => b.kind === 'clamp')).toHaveLength(3);
    for (const n of await rides('dutchman-2', ['kristang-frigate', 'ruhar-frigate', 'uns-boston'])) expect(n).toBe(3);
  });
});

describe('any ship', () => {
  it('comes in along her lane, slows and is held', async () => {
    const { bays } = await loadHull('dutchman-1'),
      guest = await guestOf('kristang-destroyer'),
      bay = bays![4],
      rest = berth(bay, guest);
    if ('refused' in rest) throw new Error(rest.refused);
    const end = seated(bay, 3000, guest, rest.reach);
    const home = new Vector3().setFromMatrixPosition(end);
    let before = Infinity;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const now = approach(bay, 3000, guest, rest, t);
      const away = (new Vector3().setFromMatrixPosition(now.matrix).distanceTo(home) * 3000) / 400;
      expect(away).toBeLessThanOrEqual(before);
      if (t === 0) expect(away).toBeGreaterThan(guest.metres);
      before = away;
    }
    expect(before).toBeLessThan(0.01);
    expect(approach(bay, 3000, guest, rest, 0)).toMatchObject({ reach: 0, shut: 0 });
    expect(approach(bay, 3000, guest, rest, 1)).toMatchObject({ reach: rest.reach, shut: 1 });
  });

  it('gets a port made for her if she has none, whatever fleet she is from', async () => {
    const { bays } = await loadHull('dutchman-1');
    let taken = 0;
    for (const ship of capitals) {
      const mesh = hullGeometry(ship.hull);
      if (!mesh) continue;
      const port = portFor(mesh, { kind: 'clamp' });
      expect([...port.at, ...port.out].every(Number.isFinite), ship.name).toBe(true);
      const rest = dock(bays![0], 3000, { mesh, metres: 300 });
      if ('refused' in rest) continue;
      taken++;
      expect(rest.matrix.elements.every(Number.isFinite)).toBe(true);
      expect(new Vector3().setFromMatrixScale(rest.matrix).x).toBeCloseTo(0.1, 6);
      expect(new Matrix4().copy(rest.matrix).determinant()).toBeGreaterThan(0);
    }
    expect(taken).toBeGreaterThan(5);
  });

  it('is held where the bay has room for her bow and stern, if she has no port', async () => {
    const { bays } = await loadHull('jeraptha-star-carrier');
    const vigil = { mesh: hullGeometry('vigil')!, metres: 720 };
    const [bay] = bays!,
      middling = portFor(vigil.mesh, { kind: 'clamp' }, 720).at[0];
    expect(berth(bay, vigil)).not.toHaveProperty('refused');
    // A bay that is short ahead of the clamp takes her further forward.
    const short = { ...bay, room: { ...bay.room, fore: 330, aft: 430 } };
    expect(portFor(vigil.mesh, short, 720).at[0]).toBeGreaterThan(middling);
    expect(berth(short, vigil)).not.toHaveProperty('refused');
  });
});
