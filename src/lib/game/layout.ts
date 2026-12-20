// The same pixel anchors position the WebGL objects and their accessible
// controls. Navigation is a schematic courier chart, not an ephemeris.
export function layout(w: number, h: number) {
  const narrow = w < 760 && h > 520;
  const size = Math.min(w * 0.89, h * (narrow ? 0.51 : h < 570 ? 0.58 : 0.68));
  const y = narrow ? h * 0.51 : h * 0.47;
  const mapWidth = Math.min(w * 0.84, h * 1.62);
  const mapHeight = h * (narrow ? 0.46 : 0.57);
  const points = narrow
    ? [
        [18, 30],
        [70, 16],
        [50, 51],
        [15, 80],
        [84, 74],
      ]
    : [
        [16, 55],
        [37, 20],
        [50, 67],
        [70, 38],
        [88, 66],
      ];
  return {
    w,
    h,
    narrow,
    size,
    y,
    beacon: { x: w * 0.831, y: h * (narrow ? 0.267 : 0.222), r: Math.max(20, Math.min(50, size * 0.066)) },
    map: points.map(([x, py], i) => ({
      x: w / 2 + (x / 100 - 0.5) * mapWidth,
      y: y + (py / 100 - 0.5) * mapHeight,
      r: Math.min(68, size * [0.09, 0.055, 0.08, 0.048, 0.115][i]),
    })),
  };
}
export type Layout = ReturnType<typeof layout>;
