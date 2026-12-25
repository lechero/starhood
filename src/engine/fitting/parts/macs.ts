import type { Vec3 } from '../../../lib/astro/kepler';
import type { Size } from '../../../lib/fitting/hardpoints';
import {
  base,
  block,
  brass,
  charge,
  dark,
  door,
  drum,
  extrude,
  joint,
  plate,
  railing,
  ringRadius,
  rod,
  shell,
  spread,
  steel,
  tube,
  windows,
  type Pen,
} from '../shapes';

// Magnetic accelerator cannons, from the 25 m gun of a frigate to the gun a
// ship is built round: a barrel of stacked coils, each with a thin ring of
// light. The rings are the charge meter, so effects read their places here.

/** Where everything on the barrel sits. The mesh, the muzzle and the lights share it. */
export function macPlan(length: number, size: Size, fixed: boolean) {
  const c = 0.036 * length,
    r = ringRadius[size];
  const axis = fixed ? 0.045 * length : Math.max(0.5 * r, 0.16 * r + 1.35 * c);
  const breech = -0.3 * length,
    muzzle = 0.7 * length,
    front = fixed ? -0.06 * length : 0.7 * r;
  const run = muzzle - 0.05 * length - front;
  const count = Math.min(23, Math.round((run / length) * (4 + 1.1 * Math.sqrt(length))));
  const pitch = run / count;
  return { c, r, axis, breech, muzzle, front, pitch, coils: spread(count, front + pitch / 2, front + run - pitch / 2) };
}
type Plan = ReturnType<typeof macPlan>;

function barrel(pen: Pen, { c, axis, muzzle, front, pitch, coils }: Plan, length: number) {
  const w = pitch * 0.33;
  const crown = [
    [muzzle - 1.5 * c, 0.66 * c],
    [muzzle - 1.2 * c, 1.06 * c],
    [muzzle - 0.2 * c, 1.06 * c],
    [muzzle, 0.92 * c],
  ];
  if (!pen.near) {
    tube(
      pen,
      [
        [front - c, 0.85 * c],
        [muzzle - 1.2 * c, 0.85 * c],
      ],
      [shell],
      { z: axis, n: 6, ends: 'none' },
    );
    tube(pen, crown.slice(1), [dark, steel], { z: axis, n: 6, hole: 0.4 * c, deep: 0.5 * c });
    return;
  }
  const n = length < 100 ? 14 : 16,
    light = Math.min(0.12 * w, 0.4);
  const stations = coils.flatMap((x) => [
    [x - w, 0.66 * c],
    [x - 0.8 * w, c],
    [x - light, c],
    [x + light, c],
    [x + 0.8 * w, c],
    [x + w, 0.66 * c],
  ]);
  tube(pen, stations, [dark, shell, charge, shell, dark, joint], {
    z: axis,
    n,
    ends: 'none',
    glow: [0, 0, 0.55, 0, 0, 0],
  });
  tube(pen, crown, [dark, plate, steel], { z: axis, n: 16, hole: 0.4 * c, deep: 1.6 * c, ends: 'last' });
  tube(
    pen,
    [
      [front - 1.5 * c, 0.66 * c],
      [front + pitch * 0.2, 0.66 * c],
    ],
    joint,
    { z: axis, n: 16, ends: 'none' },
  );
  // Four tie bars run through the coils and carry the current.
  for (const y of [-0.62, 0.62])
    for (const z of [-0.62, 0.62])
      rod(pen, [front, y * c, axis + z * c], [muzzle - 1.3 * c, y * c, axis + z * c], 0.1 * c, brass, {
        n: 4,
        open: true,
      });
}

/** The gun in a cradle, for a ship that aims with her whole hull. */
function cradle(pen: Pen, plan: Plan, length: number) {
  const { c, axis, breech, front, pitch, coils } = plan;
  const foot = -0.02 * length,
    top = axis + 1.35 * c;
  // The breech: an eight-sided armored box with a capacitor along each side.
  const half = 1.5 * c;
  const section = [
    [-half, foot],
    [half, foot],
    [half, axis + 0.5 * c],
    [0.8 * c, top],
    [-0.8 * c, top],
    [-half, axis + 0.5 * c],
  ];
  extrude(pen, 'x', section, [breech + 1.2 * c, front - 0.3 * c], shell, { cut: 0.22 * c, cap: dark });
  if (!pen.near) {
    block(pen, [front, 0.45 * length], [-1.1 * c, 1.1 * c], [foot, 0.35 * c], dark, { cut: 0 });
    tube(
      pen,
      [
        [breech, c],
        [breech + 1.3 * c, c],
      ],
      dark,
      { z: axis, n: 6 },
    );
    return;
  }
  tube(
    pen,
    [
      [breech, 0.7 * c],
      [breech + 0.25 * c, c],
      [breech + 1.3 * c, c],
    ],
    [steel, dark],
    { z: axis, n: 12, cap: joint },
  );
  for (const side of [-1, 1]) {
    tube(
      pen,
      [
        [breech + 1.8 * c, 0.3 * c],
        [breech + 2.1 * c, 0.46 * c],
        [front - 1.1 * c, 0.46 * c],
        [front - 0.8 * c, 0.3 * c],
      ],
      [steel, dark, steel],
      { y: side * 1.75 * c, z: axis - 0.35 * c, n: 10 },
    );
    for (const x of spread(2, breech + 3 * c, front - 2 * c))
      block(
        pen,
        [x - 0.16 * c, x + 0.16 * c],
        side > 0 ? [1.4 * c, 2.3 * c] : [-2.3 * c, -1.4 * c],
        [foot, axis + 0.2 * c],
        shell,
      );
  }
  // The loader hatch, and the plate under it.
  block(pen, [breech + 1.9 * c, breech + 4 * c], [-0.7 * c, 0.7 * c], [top, top + 0.16 * c], plate, {
    cap: dark,
    cut: 0,
  });
  // A trough under the barrel, and saddles that clamp it between two coils.
  const reach = coils[Math.round(coils.length * 0.78)] + pitch / 2;
  extrude(
    pen,
    'x',
    [
      [-1.25 * c, foot],
      [1.25 * c, foot],
      [0.9 * c, 0.28 * c],
      [-0.9 * c, 0.28 * c],
    ],
    [front - 0.4 * c, reach],
    dark,
    { cut: 0.1 * c },
  );
  const saddles = length > 100 ? 4 : 3;
  for (let i = 1; i <= saddles; i++) {
    const x = coils[Math.round((coils.length * 0.78 * i) / saddles) - 1] + pitch / 2,
      w = Math.min(0.3 * pitch, 0.4 * c);
    for (const side of [-1, 1])
      extrude(
        pen,
        'x',
        [
          [side * 1.7 * c, foot],
          [side * 0.75 * c, foot],
          [side * 0.98 * c, axis - 0.1 * c],
          [side * 0.98 * c, axis + 0.55 * c],
          [side * 1.25 * c, axis + 0.55 * c],
        ],
        [x - w, x + w],
        shell,
        { cut: 0.08 * c },
      );
    tube(
      pen,
      [
        [x - w * 0.7, 1.08 * c],
        [x + w * 0.7, 1.08 * c],
      ],
      plate,
      { z: axis, n: 12 },
    );
  }
  if (length < 60) return;
  // The crew's way along the gun.
  const deck = axis + 0.5 * c;
  for (const side of [-1, 1]) {
    door(pen, [breech + 1.5 * c, side * half, Math.max(0.2, axis - 0.9 * c)], 'y', side);
    windows(pen, 5, [breech + 3 * c, breech + 5.5 * c], side * half, deck - 1.4);
  }
  railing(
    pen,
    [
      [breech + 1.5 * c, -0.7 * c, top],
      [front - 0.7 * c, -0.7 * c, top],
    ],
    10,
  );
  railing(
    pen,
    [
      [breech + 1.5 * c, 0.7 * c, top],
      [front - 0.7 * c, 0.7 * c, top],
    ],
    10,
  );
}

/** The gun in an armored housing that turns on the shared ring. */
function housing(pen: Pen, plan: Plan, length: number, size: Size) {
  const { c, r, axis, breech, front, muzzle } = plan;
  const floor = 0.16 * r,
    roof = axis + 1.12 * c + 0.1 * r;
  base(pen, size);
  // The shield at the front slopes back, and the sides lean in a little.
  const profile = [
    [-0.86 * r, floor],
    [0.62 * r, floor],
    [0.86 * r, floor + 0.22 * r],
    [0.42 * r, roof],
    [-0.66 * r, roof],
    [-0.98 * r, floor + 0.3 * r],
  ];
  if (!pen.near) {
    extrude(pen, 'y', profile, [-0.72 * r, 0.72 * r], shell);
    tube(
      pen,
      [
        [breech, 1.1 * c],
        [-0.7 * r, 1.1 * c],
      ],
      dark,
      { z: axis, n: 6 },
    );
    return;
  }
  drum(
    pen,
    [
      [0.1 * r, 0.8 * r],
      [floor + 0.06 * r, 0.8 * r],
    ],
    joint,
    { ends: 'none' },
  );
  // Two armored cheeks with the gun slung between them.
  const inner = 1.14 * c,
    outer = Math.max(0.74 * r, inner + 0.24 * r);
  for (const side of [-1, 1]) {
    const span = (a: number, b: number): [number, number] => (side > 0 ? [a, b] : [-b, -a]);
    extrude(pen, 'y', profile, span(inner, outer), shell, { cut: 0.05 * r });
    // An outer plate, short of the edges, so the armor reads as layers.
    extrude(
      pen,
      'y',
      [
        [-0.62 * r, floor + 0.12 * r],
        [0.5 * r, floor + 0.12 * r],
        [0.6 * r, floor + 0.24 * r],
        [0.36 * r, roof - 0.12 * r],
        [-0.56 * r, roof - 0.12 * r],
        [-0.74 * r, floor + 0.32 * r],
      ],
      span(outer - 0.02 * r, outer + 0.05 * r),
      plate,
      { cut: 0.03 * r },
    );
    // Capacitors behind the cheeks feed the coils.
    tube(
      pen,
      [
        [breech + 0.55 * c, 0.3 * c],
        [breech + 0.8 * c, 0.5 * c],
        [-0.8 * r, 0.5 * c],
      ],
      [steel, dark],
      { y: side * 1.3 * c, z: axis - 0.55 * c, n: 10 },
    );
    rod(
      pen,
      [-0.2 * r, side * inner * 0.8, axis + 0.7 * c],
      [front + 0.6 * c, side * inner * 0.62, axis + 0.8 * c],
      0.09 * r,
      joint,
      { n: 6 },
    );
  }
  block(pen, [-0.6 * r, 0.3 * r], [-inner - 0.06 * r, inner + 0.06 * r], [roof - 0.05 * r, roof + 0.05 * r], plate, {
    cap: shell,
  });
  block(pen, [-0.5 * r, -0.2 * r], [-0.24 * r, 0.24 * r], [roof + 0.04 * r, roof + 0.12 * r], dark);
  // The breech stands out behind as a counterweight.
  tube(
    pen,
    [
      [breech, 0.75 * c],
      [breech + 0.3 * c, 1.12 * c],
      [breech + 1.5 * c, 1.12 * c],
      [breech + 1.6 * c, 0.98 * c],
      [breech + 2.4 * c, 0.98 * c],
      [breech + 2.5 * c, 1.12 * c],
      [0.1 * r, 1.12 * c],
    ],
    [steel, shell, dark, brass, dark, shell],
    { z: axis, n: 16, cap: joint },
  );
  // A girder under the first half of the barrel.
  const reach = front + 0.5 * (muzzle - front);
  extrude(
    pen,
    'y',
    [
      [0.3 * r, axis - 0.8 * c],
      [reach, axis - 0.8 * c],
      [reach, axis - 1.08 * c],
      [0.6 * r, axis - 1.3 * c],
      [0.3 * r, axis - 1.3 * c],
    ],
    [-0.4 * c, 0.4 * c],
    dark,
    { cut: 0.06 * c },
  );
  if (r < 10) return;
  for (const side of [-1, 1]) {
    for (const x of size === 'XL' ? [-0.45, 0.2] : [-0.3])
      door(pen, [x * r, side * (outer + 0.05 * r), floor + 0.13 * r], 'y', side);
    windows(pen, 6, [-0.4 * r, 0.2 * r], side * (outer + 0.05 * r), roof - 0.2 * r);
    railing(
      pen,
      [
        [-0.62 * r, side * (outer - 0.08 * r), roof],
        [0.36 * r, side * (outer - 0.08 * r), roof],
      ],
      10,
    );
  }
}

export function mac(pen: Pen, length: number, size: Size, fixed: boolean): Vec3[] {
  const plan = macPlan(length, size, fixed);
  if (fixed) cradle(pen, plan, length);
  else housing(pen, plan, length, size);
  barrel(pen, plan, length);
  return [[plan.muzzle, 0, plan.axis]];
}
