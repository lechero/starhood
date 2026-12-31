import { Matrix4 } from 'three';

import { Kit, paint } from './kit';

/** A dock shuttle, nose along x, about sixty pixels long. */
export function shuttleShape() {
  const kit = new Kit(1);
  const side: [number, number][] = [
    [-24, -7],
    [16, -8],
    [29, -3.5],
    [31, -1],
    [18, 5],
    [8, 9],
    [-22, 9],
    [-26, 4],
  ];
  kit.prism(side, -8, 8, paint.ivory);
  for (const s of [1, -1]) {
    kit.prism(
      [
        [-23, -6],
        [15, -7],
        [27, -3],
        [12, -1],
        [-23, -0.5],
      ],
      s * 8.4 - 1,
      s * 8.4 + 1,
      paint.pale,
    );
    kit.box([-9, 4, s * 8.6], [8, 8, 1.4], paint.orange);
    for (let i = 0; i < 4; i++) kit.box([0 + i * 3.6, 3.4, s * 8.8], [2.2, 2.2, 1.2], paint.lamp, 1);
    // Engines on short wings.
    kit.box([-14, 0, s * 13], [14, 2.4, 12], paint.steel);
    kit.drum([-17, 0, s * 19], 'x', 4.6, 21, paint.ivory, 0, 5.4, 14);
    kit.drum([-13, 0, s * 19], 'x', 5.7, 4, paint.orange, 0, 5.7, 14);
    kit.drum([-28.5, 0, s * 19], 'x', 3.6, 3, paint.dark, 0, 3.6, 14);
    kit.drum([-30.3, 0, s * 19], 'x', 3, 1, paint.ice, 1, 3, 12);
  }
  // Canopy.
  kit.prism(
    [
      [9, 8],
      [18, 4.6],
      [24, 2.4],
      [15, 2.4],
      [8, 5],
    ],
    -6.4,
    6.4,
    paint.pitch,
  );
  kit.in(new Matrix4().makeTranslation(-20, 13, 0), () => {
    kit.box([0, 0, 0], [9, 8, 1.6], paint.orange);
  });
  return kit.build();
}
