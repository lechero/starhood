import { BufferAttribute, BufferGeometry, CanvasTexture, InstancedMesh, Matrix4, MeshBasicMaterial, SRGBColorSpace, Vector3, type Material } from 'three';
import { armSpacing } from '../docking';
import { StationKit } from '../station-kit';
import { flags, paintFlag } from './pier-flags';
import type { Host } from './port-host';

// Whose port this is: a lit board under the truss of each pair of arms, with the
// seal and the name, and a flag beside it. Cloth does not fly where there is no
// wind, so the flag is made of slats, and now and then they turn to its other
// side, one after the other. Two draws for both trusses.

// ── Where it hangs ─────────────────────────────────────────────────────
// In its own frame: along the truss, up, and out to whoever comes in.

const along = new Vector3(225, 0, 76).normalize(), lean = 0.65;
const up = new Vector3(-along.z, 0, along.x).multiplyScalar(Math.cos(lean)).add(new Vector3(0, Math.sin(lean), 0)), out = new Vector3().crossVectors(along, up);
/** The truss it hangs from is at the height of the pier's head, 225 metres from the rail. */
export const SIGN_AT = new Vector3(0, 225, 0);
/** Board and flag: from, to, foot and head, in metres. */
export const BOARD = [36, 128, -42, -15] as const, FLAG = [137, 185, -42, -14] as const;
const SLATS = 12;
/** One for each pair of arms. */
export const signPlaces = [0, -armSpacing].map((z) => new Matrix4().makeBasis(along, up, out).setPosition(SIGN_AT.x, SIGN_AT.y, SIGN_AT.z + z));

const WIDE = 1024, HIGH = 512, LINE = 272;
/** The frame and its lamps, in the paint of the station. */
export function signFrame(ink: number) {
  const k = new StationKit(0.6), steel = 0x8d9dae, navy = 0x1a2a3c, lit = 0xffe2b0;
  const [a, b, foot, head] = BOARD, [c, d, low, high] = FLAG;
  // Two hangers for each, from the lower chords of the truss.
  for (const x of [a + 10, b - 10, c + 6, d - 6]) {
    const top = x > b ? high : head;
    for (const z of [-5, 5]) k.tube([x, top, 0], [x + (z > 0 ? 3 : -3), -6, z], 0.7, steel, { sides: 5 });
    k.box(x, top + 0.9, 0, 4, 1.6, 4, navy);
  }
  // The board: a case, a rail of its colour above and below, and lamps that light the name.
  k.box((a + b) / 2, (foot + head) / 2, -1.1, b - a + 2, head - foot + 2, 1.6, navy);
  for (const y of [foot - 1.6, head + 1.6]) k.box((a + b) / 2, y, 0, b - a + 4, 1.1, 3.4, ink, 0, 0.5);
  for (const x of [a - 2, b + 2]) k.box(x, (foot + head) / 2, 0, 1.3, head - foot + 4.4, 3.4, steel);
  for (let i = 0; i < 6; i++) {
    const x = a + ((i + 0.5) * (b - a)) / 6;
    k.tube([x, head + 2, 0.6], [x, head + 3.4, 5.4], 0.3, steel, { sides: 4 });
    k.box(x, head + 3, 5.8, 5, 0.7, 1.2, lit, 0, 1.9);
  }
  // The flag: a rail above and below that the slats turn in, and a motor at the corner.
  for (const y of [low - 1.2, high + 1.2]) k.box((c + d) / 2, y, 0, d - c + 3, 1.4, 2.6, steel);
  for (const x of [c - 1.4, d + 1.4]) k.tube([x, low - 1.2, 0], [x, high + 1.2, 0], 0.7, steel, { sides: 6 });
  k.pod(c - 1.4, high + 2.6, 0, 5, 3.4, 4.6, navy, { round: 0.5 });
  k.ball(d + 1.4, low - 2, 0, 1, ink, 2);
  k.ball(a - 2, foot - 2, 0, 1, ink, 2);
  return k.geometry();
}
/** What is written and painted: the board on both sides, and the slats. `turn` is the middle of a slat and when it turns. */
export function signFace() {
  const xyz: number[] = [], uv: number[] = [], turn: number[] = [], index: number[] = [];
  const quad = (x0: number, x1: number, y0: number, y1: number, z: number, [u0, u1, v0, v1]: readonly [number, number, number, number], mid = 0, when = -1) => {
    const n = xyz.length / 3, back = z < 0, s = back ? [x1, x0] : [x0, x1];
    xyz.push(s[0], y0, z, s[1], y0, z, s[1], y1, z, s[0], y1, z);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let i = 0; i < 4; i++) turn.push(mid, when);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const split = 1 - LINE / HIGH, [a, b, foot, head] = BOARD, [c, d, low, high] = FLAG;
  quad(a, b, foot, head, 0.3, [0, 1, split, 1]);
  quad(a, b, foot, head, -2.2, [0, 1, split, 1]);
  for (let i = 0; i < SLATS; i++) {
    const w = (d - c) / SLATS, x = c + i * w, mid = x + w / 2, e = 0.12;
    quad(x + e, x + w - e, low, high, 0.2, [(0.5 * i) / SLATS, (0.5 * (i + 1)) / SLATS, 0, split], mid, i / SLATS);
    // Seen from behind it starts at the other end.
    quad(x + e, x + w - e, low, high, -0.2, [0.5 + (0.5 * (SLATS - 1 - i)) / SLATS, 0.5 + (0.5 * (SLATS - i)) / SLATS, 0, split], mid, i / SLATS);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('turn', new BufferAttribute(new Float32Array(turn), 2));
  g.setIndex(index);
  return g;
}
/** Seconds that a side of the flag shows, and the share of it that the slats need to turn. */
const SHOWS = 11, TURNS = 0.24;

function write(pen: CanvasRenderingContext2D, host: Host) {
  const line = (text: string, x: number, y: number, size: number, most: number, tone: string, weight = 700) => {
    pen.font = `${weight} ${size}px 'Geist Variable', Geist, system-ui, sans-serif`;
    const wide = pen.measureText(text).width;
    if (wide > most) pen.font = `${weight} ${Math.floor((size * most) / wide)}px 'Geist Variable', Geist, system-ui, sans-serif`;
    pen.fillStyle = tone;
    pen.fillText(text, x, y);
  };
  const flag = flags[host.id];
  pen.fillStyle = '#0b1420';
  pen.fillRect(0, 0, WIDE, HIGH);
  // The seal stands on a field of the flag, and the name beside it.
  pen.fillStyle = flag.field;
  pen.fillRect(0, 0, 262, LINE);
  pen.fillStyle = host.ink;
  pen.fillRect(262, 0, 7, LINE);
  pen.save();
  pen.translate(131 - 96, LINE / 2 - 96);
  pen.scale(8, 8);
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = 1.9;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke(new Path2D(host.seal));
  pen.restore();
  pen.textBaseline = 'alphabetic';
  // A name of more than one word stands in two rows, parted where they come out most alike.
  const words = host.name.split(' '), rows = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')]).slice(1);
  const [first, second] = rows.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0] ?? [host.name, ''];
  if (second) {
    line(first, 300, 98, 98, 704, '#f6fbff');
    line(second, 300, 190, 98, 704, '#f6fbff');
  } else line(first, 300, 158, 150, 704, '#f6fbff');
  line(host.place, 302, 248, 46, 700, host.ink, 600);
  pen.save();
  pen.translate(0, LINE);
  paintFlag(pen, flag, host.seal, WIDE / 2, HIGH - LINE);
  pen.translate(WIDE / 2, 0);
  paintFlag(pen, flag, host.seal, WIDE / 2, HIGH - LINE, true);
  pen.restore();
}

/** `paint` is the material of the station the pier belongs to. */
export function pierSign(paint: Material) {
  const uniforms = { clock: { value: 0 } };
  let made: { frame: InstancedMesh; face: InstancedMesh; map: CanvasTexture; pen: CanvasRenderingContext2D; skin: MeshBasicMaterial } | undefined, shown = '';
  function make(ink: number) {
    const plate = document.createElement('canvas');
    plate.width = WIDE;
    plate.height = HIGH;
    const map = new CanvasTexture(plate);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const skin = new MeshBasicMaterial({ map });
    skin.onBeforeCompile = (shader) => {
      shader.uniforms.uTurn = uniforms.clock;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 turn; uniform float uTurn;').replace('#include <begin_vertex>', `#include <begin_vertex>
        if(turn.y>=0.){
          float at=uTurn/${SHOWS.toFixed(1)}-turn.y*${(TURNS / 2).toFixed(3)}, a=3.14159265*(floor(at)+smoothstep(0.,${(TURNS / 2).toFixed(3)},fract(at)));
          float c=cos(a), s=sin(a), dx=transformed.x-turn.x, dz=transformed.z;
          transformed.x=turn.x+c*dx+s*dz;
          transformed.z=c*dz-s*dx;
        }`);
    };
    skin.customProgramCacheKey = () => 'sign at the pier';
    const both = (geometry: BufferGeometry, material: Material, name: string) => {
      const mesh = new InstancedMesh(geometry, material, signPlaces.length);
      signPlaces.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = name;
      return mesh;
    };
    return { frame: both(signFrame(ink), paint, 'Sign of the port'), face: both(signFace(), skin, 'Name and flag of the port'), map, pen: plate.getContext('2d')!, skin };
  }
  return {
    get parts() { return made ? [made.frame, made.face] : []; },
    /** `seconds` are real ones, and stop while the clock does. `still`: the flag shows its face. */
    update(root: { add(...o: InstancedMesh[]): unknown }, host: Host | undefined, seconds: number, still: boolean) {
      if (!host) {
        if (made) made.frame.visible = made.face.visible = false;
        return;
      }
      const ink = Number.parseInt(host.ink.slice(1), 16);
      if (!made) { made = make(ink); root.add(made.frame, made.face); }
      made.frame.visible = made.face.visible = true;
      // It starts with its face to us. Two turns are a whole one, so nothing leaps when the seconds begin again.
      uniforms.clock.value = still ? SHOWS * 1.3 : (seconds % (SHOWS * 200)) + SHOWS * 1.3;
      const key = [host.id, host.name, host.place].join('/');
      if (key === shown) return;
      if (shown) {
        made.frame.geometry.dispose();
        made.frame.geometry = signFrame(ink);
      }
      shown = key;
      write(made.pen, host);
      made.map.needsUpdate = true;
    },
    dispose() {
      if (!made) return;
      for (const mesh of [made.frame, made.face]) { mesh.geometry.dispose(); mesh.dispose(); }
      made.skin.dispose();
      made.map.dispose();
      made = undefined;
    },
  };
}
