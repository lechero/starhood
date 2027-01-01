import { SECONDS_PER_DAY as DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { sampleCourse, type Course } from '../lib/flight/navigation';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { deposit, positionKm, protectedAt, keyOf, type Belt, type Outpost } from '../lib/world/belt';
import { BELT_BODIES } from '../lib/world/system';
import { paintOutpost } from './outpost-model';
import { fbm } from './noise';
import { paintHull } from './hull-view';

interface View {
  id: string;
  epoch: number;
  belt?: Belt;
  choice: number;
  site?: Outpost;
  course: Course | null;
}

type Point = [number, number];
type Project = (km: Vec3) => Point | null;
const silver = '#dcd8d1',
  gold = '#ffbd69';
const vesta = BELT_BODIES.find((b) => b.id === 'vesta')!;

// Sample a rough height field once per close approach. Adjacent slopes
// catch sunlight from the top left. The drill beams light the near limb.
function oreSprite(seed: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(size, size);
  const relief = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const ridges = fbm(u, v, 5, 5, seed, 6);
      const depth = 0.76 + 0.32 * (ridges - 0.5) - (2 * u - 1) ** 2 - (2 * v - 1) ** 2;
      if (depth > 0) relief[y * size + x] = Math.sqrt(depth) + 0.18 * ridges;
    }
  for (let i = size; i < relief.length - size; i++) {
    if (!relief[i]) continue;
    const dx = (relief[i + 1] - relief[i - 1]) * 48;
    const dy = (relief[i + size] - relief[i - size]) * 48;
    const sun = Math.max(0, (dx + dy + 0.45) / Math.hypot(dx, dy, 1));
    const vein = fbm((i % size) / size, i / (size * size), 17, 23, seed + 7);
    const light = sun * (80 + 190 * vein);
    image.data.set(
      [16 + light, 21 + light * (vein > 0.76 ? 0.58 : 0.93), 38 + light * (vein > 0.76 ? 0.25 : 0.84), 255],
      4 * i,
    );
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// The chart and the perspective overlay share a picking surface and a
// heliocentric kilometre ephemeris. Only the flat chart gets range rings.
export class BeltLayer {
  view: View | null = null;
  private hits: { index: number; x: number; y: number }[] = [];
  private sprite?: { name: string; image: HTMLCanvasElement };
  private pulse?: number;
  private start = 0;
  private reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private installations: { key: string; body: ReturnType<typeof deposit>['body'] }[] = [];
  private stationHits: { key: string; x: number; y: number }[] = [];
  constructor(
    private choose: (index: number) => void,
    private open: (key: string) => void,
  ) {}

  updateSites(id: string, epoch: number, sites: Outpost[]) {
    this.installations = sites.map((site) => ({
      key: keyOf(site),
      body: deposit(id, epoch, site.batch, site.index).body,
    }));
    this.stationHits.length = 0;
  }

  // Offset labels at system scale. Anchor lines always end at the actual
  // asteroid position, even after a later survey has replaced the field.
  drawSites(c: CanvasRenderingContext2D, jd: number, project: Project) {
    this.stationHits.length = 0;
    if (!this.installations.length) return;
    const w = c.canvas.clientWidth,
      h = c.canvas.clientHeight;
    c.save();
    c.font = '500 11px "Geist Mono Variable",monospace';
    c.textAlign = 'center';
    for (const { key, body } of this.installations) {
      const p = project(positionKm(body, jd));
      if (!p || p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) continue;
      const x = Math.max(42, Math.min(w - 42, p[0] + (p[0] > w / 2 ? -58 : 58)));
      let y = p[1] + (p[1] < 95 ? 45 : -40);
      while (this.stationHits.some((h) => Math.abs(h.x - x) < 82 && Math.abs(h.y - y) < 25)) y += 26;
      if (y > h - 15) continue;
      c.beginPath();
      c.moveTo(...p);
      c.lineTo(x, y);
      c.lineWidth = 1;
      c.strokeStyle = '#ffbe7199';
      c.stroke();
      c.fillStyle = gold;
      c.fillRect(p[0] - 2, p[1] - 2, 4, 4);
      c.fillStyle = '#241f22ed';
      c.beginPath();
      c.roundRect(x - 37, y - 11, 74, 22, 5);
      c.fill();
      c.stroke();
      c.fillStyle = gold;
      c.fillText('▣ ' + body.name, x, y + 4);
      this.stationHits.push({ x, y, key });
    }
    c.restore();
  }

  pickSite(x: number, y: number) {
    const site = this.stationHits.find((t) => Math.abs(t.x - x) < 40 && Math.abs(t.y - y) < 16);
    if (!site) return false;
    this.open(site.key);
    return true;
  }

  pick(x: number, y: number) {
    if (!this.view || this.view.site || this.view.belt?.run) return false;
    let dist = 24,
      index = -1;
    for (const hit of this.hits) {
      const d = Math.hypot(x - hit.x, y - hit.y);
      if (d < dist) {
        index = hit.index;
        dist = d;
      }
    }
    if (index < 0) return false;
    this.choose(index);
    return true;
  }

  focus(time: number) {
    const v = this.view!;
    const b = v.belt;
    const jd = v.epoch + time / DAY;
    if (v.site) return positionKm(deposit(v.id, v.epoch, v.site.batch, v.site.index).body, jd);
    if (b?.run?.phase === 'alongside') return positionKm(deposit(v.id, v.epoch, b.batch, b.run.index).body, jd);
    if (v.course && b?.run?.phase === 'haul') return sampleCourse(v.course, time).position;
    return positionKm(vesta, jd);
  }

  draw(c: CanvasRenderingContext2D, time: number, project: Project, unit?: number) {
    this.hits.length = 0;
    const v = this.view;
    if (!v) return;
    const b = v.belt,
      run = b?.run;
    const jd = v.epoch + time / DAY;
    if (v.site) {
      const { body } = deposit(v.id, v.epoch, v.site.batch, v.site.index);
      const point = project(positionKm(body, jd));
      if (!point) return;
      if (this.sprite?.name !== body.name)
        this.sprite = { name: body.name, image: oreSprite(Number(body.name.slice(2))) };
      // Delay the close-up until the camera has reached the local field.
      const scale = Math.min(
        1.6,
        c.canvas.clientWidth / 404,
        c.canvas.clientHeight / 410,
        unit ? Math.max(0.08, unit * 16_000) : Infinity,
      );
      paintOutpost(
        c,
        this.sprite.image,
        v.site,
        point[0],
        point[1] - 20 * scale,
        scale,
        time,
        this.reduced ? 0 : performance.now(),
      );
      return;
    }
    const host = positionKm(vesta, jd);
    const base = project(host);
    const real = performance.now();
    if (b?.pulse !== this.pulse) {
      this.pulse = b?.pulse;
      this.start = real;
    }
    c.save();
    const label = (x: number, y: number, t: string, color: string) => {
      c.textAlign = 'center';
      c.font = '550 11px "Geist Mono Variable",monospace';
      c.lineJoin = 'round';
      c.lineWidth = 5;
      c.strokeStyle = '#0d0f13';
      c.strokeText(t, x, y);
      c.fillStyle = color;
      c.fillText(t, x, y);
    };
    const ring = (x: number, y: number, r: number, color: string, width = 1) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.stroke();
    };
    if (base && unit && unit * PULSE_RANGE > 60 && run?.phase !== 'alongside') {
      const [x, y] = base;
      const r = PULSE_RANGE * unit;
      c.setLineDash([3, 5]);
      for (let i = 1; i <= 3; i++) ring(x, y, (r * i) / 3, '#d2cfc74d');
      c.setLineDash([]);
      for (let i = 0; i < 60; i++) {
        const a = (i * TAU) / 60;
        const radius = r - (i % 5 ? 4 : 10);
        c.strokeStyle = '#d7d4cc66';
        c.beginPath();
        c.moveTo(x + radius * Math.cos(a), y + radius * Math.sin(a));
        c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
        c.stroke();
      }
      const wave = (real - this.start) / 1600;
      if (b && wave < 1 && !this.reduced) {
        c.globalAlpha = 1 - wave;
        ring(x, y, r * wave, silver, 2);
        c.globalAlpha = 1;
      }
      label(x, y - r + 28, '3 M km', silver);
    }
    if (v.course) {
      const course = v.course;
      c.beginPath();
      let pen = false;
      // In Vesta's frame remove the host's motion from the approach.
      // The instantaneous ship and claim positions stay heliocentric.
      const relative = run?.phase === 'approach' || run?.port === 'rheasilvia';
      const local = (p: Vec3, origin: Vec3): Vec3 =>
        relative ? [p[0] - origin[0] + host[0], p[1] - origin[1] + host[1], p[2] - origin[2] + host[2]] : p;
      const path = run?.phase === 'approach' ? course.originPath : course.targetPath;
      for (const [i, p] of course.samples.entries()) {
        const pt = project(local(p.position, path[i]));
        if (!pt) {
          pen = false;
          continue;
        }
        if (pen) c.lineTo(...pt);
        else c.moveTo(...pt);
        pen = true;
      }
      c.lineWidth = 6;
      c.strokeStyle = '#ffae482d';
      c.stroke();
      c.lineWidth = 1.6;
      c.strokeStyle = gold;
      c.stroke();
      const p = project(local(course.samples.at(-1)!.position, path.at(-1)!));
      if (p && !relative) {
        ring(...p, 7, gold);
        label(p[0], p[1] - 14, 'Arrival', gold);
      }
    }
    if (b && run?.phase !== 'sale' && run?.phase !== 'haul') {
      for (const rock of b.claims) {
        const selected = rock.index === (run?.index ?? v.choice);
        if (run && !selected) continue;
        const { body } = deposit(v.id, v.epoch, b.batch, rock.index);
        const point = project(positionKm(body, jd));
        if (!point) continue;
        const [x, y] = point;
        const here = run?.phase === 'alongside';
        const width = c.canvas.clientWidth,
          height = c.canvas.clientHeight;
        const radius = here ? Math.min(115, width * 0.13, height * 0.24) : selected ? 11 : 8;
        const installed = b.outposts?.some((s) => s.batch === b.batch && s.index === rock.index);
        const color = installed
          ? silver
          : !rock.left
            ? '#9b9da1'
            : protectedAt(rock, time)
              ? silver
              : selected
                ? gold
                : '#d5d4d1';
        this.hits.push({ index: rock.index, x, y });
        c.save();
        c.translate(x, y);
        if (!here) {
          const rockLight = c.createRadialGradient(-radius * 0.4, -radius * 0.5, 0, 0, 0, radius);
          rockLight.addColorStop(0, '#e4d1b3');
          rockLight.addColorStop(0.58, '#857971');
          rockLight.addColorStop(1, '#242433');
          c.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = (i * TAU) / 16,
              r = radius * (0.89 + 0.13 * Math.cos(i * 17 + rock.index));
            c.lineTo(r * Math.cos(a), r * Math.sin(a));
          }
          c.closePath();
          c.fillStyle = rockLight;
          c.fill();
        } else {
          if (this.sprite?.name !== body.name)
            this.sprite = { name: body.name, image: oreSprite(Number(body.name.slice(2))) };
          const d = radius;
          c.drawImage(this.sprite.image, -d, -d, 2 * d, 2 * d);
          const beam = run.cutAt !== null;
          const hullX = -2.24 * d;
          paintHull(c, { hull: 'Prospector', load: run.tonnes }, gold, hullX, 0, 0, 1.94 * d, true);
          if (beam) {
            c.shadowColor = gold;
            c.shadowBlur = 10;
            c.strokeStyle = '#ffcc78';
            c.lineWidth = 1.6;
            for (const sign of [-1, 1]) {
              const y = sign * d * (this.reduced ? 0.12 : 0.12 + 0.09 * Math.sin(real / 450));
              c.beginPath();
              c.moveTo(-1.38 * d, sign * 0.15 * d);
              c.lineTo(-0.8 * d, y);
              c.stroke();
              c.fillStyle = '#ffedbe';
              for (let j = 0; j < 12; j++) {
                const t = this.reduced ? j / 12 : (real / 800 + j / 12) % 1;
                c.globalAlpha = 1 - t;
                c.beginPath();
                c.arc(
                  -d * (0.84 + t * (0.24 + 0.17 * Math.sin(j))),
                  y + sign * d * t * (0.26 + 0.2 * Math.cos(j * 2)),
                  1.5 - t,
                  0,
                  TAU,
                );
                c.fill();
              }
              c.globalAlpha = 1;
            }
            c.shadowBlur = 0;
          }
          label(hullX, d * 0.58, beam ? 'EXTRACTING' : 'STANDBY', beam ? gold : silver);
        }
        if (selected) {
          c.setLineDash([6, 4]);
          ring(0, 0, radius + 6, color, 1.5);
          c.setLineDash([]);
        }
        const offset = here ? radius + 21 : radius + 17;
        label(
          0,
          base && !here && y < base[1] ? -offset + 6 : offset,
          body.name + (installed ? ' · Outpost' : ''),
          color,
        );
        c.restore();
      }
    }
    if (v.course) {
      const p = project(sampleCourse(v.course, time).position);
      const forward = sampleCourse(v.course, time + 60);
      const future = positionKm(vesta, v.epoch + forward.elapsed / DAY);
      const q = project(
        run?.phase === 'approach'
          ? [
              forward.position[0] - future[0] + host[0],
              forward.position[1] - future[1] + host[1],
              forward.position[2] - future[2] + host[2],
            ]
          : forward.position,
      );
      if (p && q) {
        ring(...p, 22, silver);
        paintHull(
          c,
          { hull: 'Prospector', load: run?.tonnes ?? 0 },
          gold,
          ...p,
          Math.atan2(q[1] - p[1], q[0] - p[0]),
          38,
        );
      }
    }
    c.restore();
  }
}
