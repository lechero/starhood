import { gold, ice, silver, white, type HullBuilder } from './mesh';

// Flush paint on each berth. Keep the centre bare for the landing shoes.
// The two apron circles and four lift markings repeat on both sides.
export function landingMark(b: HullBuilder, x: number, y: number, z: number, n: number, shuttle = false) {
  const size = shuttle ? 1.7 : 1;
  const point = (u: number, v: number): [number, number, number] => [x + u * size, y + v, z + 0.006];
  function bar(u: number, v: number, w: number, h: number, paint: number, glow = 0.25) {
    b.quad(point(u, v), point(u + w, v), point(u + w, v + h), point(u, v + h), paint, glow);
  }
  for (const s of [-1, 1]) {
    bar(-2.39, s * 1.78, 4.78, 0.05, silver);
    for (let j = 0; j < 9; j++) {
      const u = -2.32 + j * 0.54;
      bar(u, s * 1.94, 0.23, 0.038, j % 4 ? gold : ice, j % 4 ? 0.48 : 1.3);
    }
    for (const a of [-1, 1]) {
      bar(a * 2.38, s * 1.78, 0.06, -s * 0.64, white);
      const arc = Array.from({ length: 10 }, (_, j) => {
        const angle = 0.19 + j * 0.13;
        const edge = (r: number) => point(a * 1.32 * r * Math.cos(angle), s * r * Math.sin(angle));
        return [edge(1.48), edge(1.53)];
      });
      b.patch(arc, gold, 0.52);
    }
    for (let j = 0; j < 3; j++) {
      const u = 2.2 + j * 0.27;
      b.quad(point(u, s * 0.55), point(u + 0.12, s * 0.55), point(u + 0.3, 0), point(u + 0.18, 0), white, 0.55);
    }
  }
  // Stencilled stand number at the aft end, facing the approach.
  const strokes = [
    [0, 0.68, 0.46, 0.09],
    [0.37, 0.38, 0.09, 0.38],
    [0.37, 0, 0.09, 0.39],
    [0, 0, 0.46, 0.09],
    [0, 0, 0.09, 0.39],
    [0, 0.38, 0.09, 0.38],
    [0, 0.34, 0.46, 0.09],
  ];
  for (const i of [
    [1, 2],
    [0, 1, 6, 4, 3],
    [0, 1, 6, 2, 3],
    [5, 6, 1, 2],
  ][n - 1]) {
    const [u, v, w, h] = strokes[i];
    bar(-2.9 + u, v - 0.38, w, h, white, 0.48);
  }
}
