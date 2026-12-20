import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { ramp, type Site } from './catalog';
import { padSpacing } from './route';
import { Parts } from './parts';

const palettes = {
  moon: [0x656772, 0x939098],
  vesta: [0x594740, 0xb48768],
  psyche: [0x514443, 0x9b775e],
  pallas: [0x435356, 0x8a9e97],
  ceres: [0x617689, 0xd4e6f4],
  earth: [0, 0],
  mars: [0, 0],
};
function noise(x: number, y: number) {
  const a = Math.sin(x * 12.761 + y * 75.34) * 43786.841;
  return a - Math.floor(a);
}
export function landscape(site: Site) {
  const dig = site.id === 'quarry';
  const seed = site.name.length;
  const [low, high] = palettes[site.world];
  const craters = Array.from({ length: 48 }, (_, i) => {
    const a = 2.4 * i,
      r = 169 + noise(i, seed) * 226;
    return { x: r * Math.cos(a), y: r * Math.sin(a), radius: 12 + noise(seed, i) * 33 };
  });
  function height(x: number, y: number) {
    const radius = Math.hypot(x, y);
    const rim = ramp(radius, 102, 205);
    let h =
      -0.19 +
      rim *
        (13 +
          5 * Math.sin(0.066 * x) +
          8 * Math.cos(0.045 * y + seed) +
          6 * Math.sin(x * 0.087 + y * 0.067) +
          2.5 * Math.cos(y * 0.14 - x * 0.226) +
          3 * noise(x, y));
    h += ramp(radius, 182, 356) * (26 + 20 * Math.sin(0.018 * x - 0.04 * y) + 9 * Math.cos(0.09 * x));
    h += noise(x * 0.37, y * 0.33) * 0.14;
    if (rim > 0)
      for (const c of craters) {
        const u = ((x - c.x) ** 2 + (y - c.y) ** 2) / (c.radius * c.radius);
        if (u < 1.6)
          h += rim * c.radius * (0.11 * Math.exp(-((u - 0.92) ** 2) * 12) - 0.39 * (1 - ramp(u, 0.04, 0.94)));
      }
    if (dig) {
      const r = Math.hypot(x + 37, y + 5);
      for (const edge of [20, 26, 32, 38]) h -= 3.1 * (1 - ramp(r, edge - 1.6, edge));
    }
    // Grade both freight aprons below the crawler road.
    // Round off the distant edge so the approach reveals a horizon.
    h -= ramp(radius, 410, 1110) * radius * 0.92;
    const blend = ramp(Math.max(Math.abs(x) - 68, Math.abs(y + 116 + padSpacing / 2) - 48 - padSpacing / 2), 0, 22);
    return -0.19 * (1 - blend) + blend * (site.world === 'moon' ? h * 0.43 : h);
  }
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const base = new Color(low),
    tip = new Color(high),
    color = new Color();
  // Concentrate triangles around the settlement and stretch the outer
  // samples into a cratered horizon.
  const n = 176;
  const axis = (i: number) => {
    const a = i / (n / 2) - 1;
    return 146 * a + 670 * a ** 9;
  };
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = axis(i),
        y = axis(j),
        h = height(x, y);
      positions.push(x, y, h);
      color
        .copy(base)
        .lerp(
          tip,
          0.42 + 0.17 * Math.sin(x * 0.074 - y * 0.035) + 0.21 * noise(i, j) + 0.14 * Math.sin(x * 0.3 + y * 0.17),
        );
      if (h < -1.2) color.multiplyScalar(0.45 + 0.46 * Math.abs(Math.sin(h * 2.7)));
      color.toArray(colors, colors.length);
      const v = j * (n + 1) + i;
      if (i && j) indices.push(v - n - 2, v - n - 1, v, v - n - 2, v, v - 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const ground = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.name = 'Regolith';
  ground.receiveShadow = true;
  const p = new Parts();
  for (let i = 0; i < 1650; i++) {
    const r = 108 + noise(seed, i) * 156,
      a = i * 2.39996323;
    const x = r * Math.cos(a),
      y = r * Math.sin(a);
    const w = 0.26 + noise(i, 13) ** 6 * 4;
    if (Math.abs(x) < 74 && Math.abs(y + 116 + padSpacing / 2) < 54 + padSpacing / 2) continue;
    p.stone(x, y, height(x, y), w, i % 2 ? low : high);
  }
  const terrain = p.build('Ejecta field');
  terrain.add(ground);
  return terrain;
}
