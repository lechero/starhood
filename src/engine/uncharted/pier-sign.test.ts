import { Box3, Mesh, ShaderMaterial, Vector3, type Object3D } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { seals } from '../../components/uncharted/Seal';
import { lagrangePoint } from '../../lib/flight/lagrange';
import { merchantArms } from '../../lib/flight/ship-docking';
import { designFor, facilitiesFor, orbitalPort, stationWorlds, type Port } from '../../lib/flight/ship-stations';
import { ownerIds } from '../../lib/uncharted/owners';
import { stationGeometry } from '../orbital-station';
import { roads, wayOut } from './company-places';
import { flags } from './pier-flags';
import { BOARD, FLAG, signFace, signFrame, signPlaces } from './pier-sign';
import { tracks } from './port-hands';
import { showPier } from './windfall-look';
import { windfallHull } from './windfall';

const pier = windfallHull.pier!;
const PIECES = 50;
/** The room of each sign, in pieces small enough to lie close about it: it hangs aslant. */
const pieces = signPlaces.flatMap((place) => Array.from({ length: PIECES }, (_, i) => {
  const from = BOARD[0] - 3, to = FLAG[1] + 3, x0 = from + (i * (to - from)) / PIECES, x1 = from + ((i + 1) * (to - from)) / PIECES, box = new Box3();
  for (const x of [x0, x1]) for (const y of [-45, -10]) for (const z of [-2.4, 7]) box.expandByPoint(new Vector3(x, y, z).applyMatrix4(place));
  return box;
}));
const all = pieces.reduce((sum, piece) => sum.union(piece), new Box3());
const hits = (box: Box3) => all.intersectsBox(box) && pieces.some((piece) => piece.intersectsBox(box));

describe('the sign at the pier', () => {
  afterEach(() => showPier(undefined));
  it('has a flag and a seal for every power, and no two flags alike', () => {
    for (const id of ownerIds) { expect(flags[id], id).toBeDefined(); expect(seals[id], id).toMatch(/^[Mm]/); }
    expect(new Set(ownerIds.map((id) => flags[id].cut + flags[id].field)).size).toBe(ownerIds.length);
    expect(new Set(ownerIds.map((id) => flags[id].cut)).size).toBe(ownerIds.length);
  });
  it('hangs clear of every boat and every guest, whichever arm Windfall has', () => {
    showPier(() => ({ trader: '#40c0ff', lighter: '#40c0ff', courier: '#40c0ff', cutter: '#40c0ff' }));
    const berths = pier.make(new ShaderMaterial()), port = orbitalPort('earth', null), box = new Box3();
    for (const arm of merchantArms) for (let t = 20; t < 760; t += 2) {
      berths.update(port, arm, t);
      berths.root.updateMatrixWorld(true);
      berths.root.children[1].traverseVisible((o: Object3D) => { if (o instanceof Mesh && hits(box.setFromObject(o))) throw new Error(`${o.name || o.parent!.name} meets the sign at ${t}, Windfall at ${arm}`); });
    }
    berths.dispose();
  }, 60_000);
  it('hangs clear of the lanes of the company and of the trains', () => {
    for (const gaze of ['low', 'high', 'lee', 'under'] as const) {
      for (const place of [...roads.port[gaze], ...roads.way[gaze]]) for (let out = 0; out <= 1; out += 0.01) {
        const { off } = wayOut(place, out), [long, beam, deep] = place.vast ? [540, 240, 270] : [460, 190, 114];
        const at = new Vector3(place.at[0] + off[0] + long / 2, place.at[1] + off[1], place.at[2] + off[2]);
        expect(hits(new Box3().setFromCenterAndSize(at, new Vector3(long, beam, deep))), gaze + place.at).toBe(false);
      }
      const [y, z] = tracks[gaze];
      expect(hits(new Box3(new Vector3(-9000, y - 6, z - 6), new Vector3(9000, y + 6, z + 6)))).toBe(false);
    }
  });
  it('hangs clear of the station itself, at every sort of it', () => {
    const kinds = new Map<string, Port>();
    for (const world of stationWorlds) for (const port of facilitiesFor(world)) if (designFor(port) !== 'buoy' && !kinds.has(designFor(port))) kinds.set(designFor(port), port);
    for (const id of ['sun-earth-l4', 'sun-mars-l5', 'sun-jupiter-l4', 'sun-jupiter-l5']) if (lagrangePoint(id)) for (let slot = 0; slot < 8; slot++) { const port = orbitalPort(id, slot), key = 'way/' + designFor(port); if (designFor(port) !== 'buoy' && !kinds.has(key)) kinds.set(key, port); }
    expect(kinds.size).toBeGreaterThan(5);
    const at = new Vector3();
    for (const [kind, port] of kinds) {
      const p = stationGeometry(port, false, true, 0.6, pier.setback, false).getAttribute('position');
      let inside = 0;
      for (let i = 0; i < p.count; i++) if (all.containsPoint(at.fromBufferAttribute(p, i)) && pieces.some((box) => box.containsPoint(at))) inside++;
      expect(inside, kind).toBe(0);
    }
  }, 30_000);
  it('costs two draws, and little', () => {
    const corners = signFrame(0x78ebe4).index!.count * signPlaces.length + signFace().index!.count * signPlaces.length;
    expect(corners / 3).toBeLessThan(6_000);
    const face = signFace(), turn = face.getAttribute('turn');
    // The board stands still, and every slat turns about its own middle.
    expect([0, 1, 2, 3].every((i) => turn.getY(i) < 0)).toBe(true);
    const p = face.getAttribute('position');
    for (let i = 8; i < p.count; i++) expect(Math.abs(p.getX(i) - turn.getX(i))).toBeLessThan(2.1);
  });
});
