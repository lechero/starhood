import { DEPTH, HEIGHT, dice, painted, shade, type Stage } from './kit';
import type { Built, Dressed } from './sets';

// The one thing a port has in every room of its own. Each set leaves a free
// piece of wall and a free piece of floor for it, and says where they are.

const brass = 0xc9a24a,
  steel = 0x8d97a5,
  dark = 0x141a22;
const sans = (px: number, weight = 800) => `${weight} ${px}px system-ui, Helvetica, sans-serif`;

/** A notice on the wall: a plate in one colour with words on it in another. */
function notice(s: Stage, x: number, z: number, wide: number, high: number, plate: string, ink: string, lines: string[], edge = ink) {
  s.hang(
    painted(wide, high, (pen, w, h) => {
      pen.fillStyle = plate;
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = edge;
      pen.lineWidth = h * 0.05;
      pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
      pen.fillStyle = ink;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      const line = (h * 0.8) / lines.length;
      pen.font = sans(Math.min(line * 0.72, (w * 1.5) / Math.max(...lines.map((text) => text.length))));
      lines.forEach((text, i) => pen.fillText(text, w / 2, h * 0.1 + line * (i + 0.55), w * 0.88));
    }),
    x,
    z,
    wide,
    high,
    false,
    0.05,
  );
}

/** A crate with something growing or lying in it. */
function crate(s: Stage, x: number, y: number, z: number, top: 'tomatoes' | 'basil', roll: () => number) {
  const { p } = s;
  p.box(x, y, z + 0.17, 0.62, 0.44, 0.34, 0xa8804c);
  for (const side of [-1, 1]) p.box(x, y + side * 0.225, z + 0.17, 0.64, 0.02, 0.1, 0x7a5a30);
  p.box(x, y - 0.225, z + 0.3, 0.64, 0.02, 0.06, 0x7a5a30);
  if (top === 'tomatoes')
    for (let i = 0; i < 8; i++) p.sphere(x - 0.21 + (i % 4) * 0.14, y - 0.1 + Math.floor(i / 4) * 0.19, z + 0.36, 0.07, 0.07, 0.06, roll() < 0.8 ? 0xd9321f : 0xe86a2a);
  else for (let i = 0; i < 9; i++) p.stone(x - 0.2 + (i % 3) * 0.2 + 0.05 * roll(), y - 0.12 + Math.floor(i / 3) * 0.12, z + 0.4 + 0.08 * roll(), 0.09, roll() < 0.5 ? 0x3f9a4a : 0x58b85c);
}

/** A tuft of green: a pot plant, or what hangs from a basket. */
function green(s: Stage, x: number, y: number, z: number, size: number, roll: () => number) {
  for (let i = 0; i < 9; i++)
    s.p.stone(x + (roll() - 0.5) * size, y + (roll() - 0.5) * size, z + roll() * size * 0.8, size * (0.2 + 0.16 * roll()), [0x3f9a4a, 0x58b85c, 0x2f7d4f, 0x8bc46a][i % 4]);
}

export function ownThing(s: Stage, d: Dressed, built: Built) {
  const { p } = s,
    [wx, wz, wide, high] = built.wall,
    // A notice of two lines, as large as the free wall lets it be.
    sign = (plate: string, ink: string, lines: string[], edge?: string) =>
      notice(s, wx, wz, Math.min(wide, high < 0.5 ? 3 : 2.1), high, plate, ink, high < 0.5 ? [lines.join(' ')] : lines, edge),
    [fx, fy] = built.floor,
    win = built.window,
    roll = dice(d.place.length * 97 + d.town.name.length);
  switch (d.look.own) {
    case 'carpet': {
      // The side with the carpet: deep blue with a gold edge, and a rope to queue behind.
      p.box(4.1, 2.9, 0.012, 6, 5.6, 0.02, 0x1d4a94);
      for (const [x, y, w, dp] of [
        [4.1, 0.2, 6, 0.09],
        [4.1, 5.6, 6, 0.09],
        [1.14, 2.9, 0.09, 5.5],
      ])
        p.box(x, y, 0.026, w, dp, 0.01, brass);
      for (const y of [1.2, 2.7]) {
        p.disc(1.14, y, 0.02, 0.16, 0.04, brass);
        p.disc(1.14, y, 0.5, 0.028, 0.96, brass);
        p.sphere(1.14, y, 1.0, 0.06, 0.06, 0.06, brass);
      }
      p.beam([1.14, 1.2, 0.93], [1.14, 1.95, 0.74], 0.022, 0x8a1f2a, false, true);
      p.beam([1.14, 1.95, 0.74], [1.14, 2.7, 0.93], 0.022, 0x8a1f2a, false, true);
      break;
    }
    case 'sparks': {
      // Signs about sparks, in a row, and sand and a bottle of foam under them.
      const size = Math.min(0.7, high, wide / 3 - 0.08);
      for (let i = -1; i <= 1; i++)
        s.hang(
          painted(size, size, (pen, w) => {
            pen.fillStyle = '#f5c518';
            pen.fillRect(0, 0, w, w);
            pen.strokeStyle = '#141a22';
            pen.lineWidth = w * 0.05;
            pen.strokeRect(w * 0.04, w * 0.04, w * 0.92, w * 0.92);
            // A spark, struck through.
            pen.fillStyle = '#141a22';
            pen.beginPath();
            for (let k = 0; k < 16; k++) {
              const a = (k * Math.PI) / 8,
                r = w * (k % 2 ? 0.1 : 0.26);
              pen.lineTo(w / 2 + Math.sin(a) * r, w * 0.42 - Math.cos(a) * r);
            }
            pen.fill();
            pen.strokeStyle = '#c8372a';
            pen.lineWidth = w * 0.07;
            pen.beginPath();
            pen.moveTo(w * 0.2, w * 0.14);
            pen.lineTo(w * 0.8, w * 0.7);
            pen.stroke();
            pen.fillStyle = '#141a22';
            pen.font = sans(w * 0.13);
            pen.textAlign = 'center';
            pen.fillText('NO SPARKS', w / 2, w * 0.9);
          }),
          wx + i * (size + 0.08),
          wz,
          size,
          size,
          false,
          0.05,
        );
      p.disc(fx, fy, 0.2, 0.2, 0.4, 0xc8372a);
      p.disc(fx, fy, 0.41, 0.22, 0.03, 0x8a1f2a);
      p.box(fx, fy, 0.43, 0.3, 0.3, 0.02, 0xd9c9a0);
      p.disc(fx + 0.5, fy + 0.1, 0.3, 0.11, 0.6, 0xc8372a);
      p.sphere(fx + 0.5, fy + 0.1, 0.6, 0.11, 0.11, 0.09, 0xc8372a);
      p.disc(fx + 0.5, fy + 0.1, 0.72, 0.03, 0.1, dark);
      p.beam([fx + 0.5, fy + 0.1, 0.74], [fx + 0.68, fy, 0.5], 0.014, dark, false, true);
      break;
    }
    case 'tomatoes': {
      // The food for the belt goes out through here, and it has right of way.
      for (const [i, [dx, dy, dz]] of [
        [-0.34, 0, 0],
        [0.34, 0, 0],
        [0, 0.02, 0.36],
        [1.02, 0.1, 0],
      ].entries())
        crate(s, fx + dx, fy + dy, dz, i === 3 ? 'basil' : 'tomatoes', roll);
      sign('#f3ead2', '#8a2a1c', ['TOMATOES HAVE', 'RIGHT OF WAY'], '#2f7d4f');
      break;
    }
    case 'line': {
      // The yellow line down the middle of the hall.
      p.box(1.25, 2.6, 0.012, 0.17, 7.4, 0.018, 0xffd21f);
      sign('#10242b', '#ffd21f', ['KEEP TO YOUR SIDE', 'OF THE LINE']);
      if (d.place === 'bar') {
        // The lock, and beside it the rack where every crew hangs up what it carries: a hook for every flag.
        const lx = 5.78;
        p.box(lx, DEPTH - 0.05, 1.32, 1.2, 0.1, 2.64, 0x1c2a30);
        p.box(lx, DEPTH - 0.11, 1.28, 0.96, 0.08, 2.4, 0x4f6a73);
        for (const z of [0.5, 2.1]) p.box(lx, DEPTH - 0.16, z, 0.96, 0.03, 0.06, 0x2f4750);
        p.sphere(lx, DEPTH - 0.16, 1.8, 0.2, 0.025, 0.2, 0x9fe8ff, true);
        p.sphere(lx, DEPTH - 0.17, 1.8, 0.24, 0.02, 0.24, 0x1c2a30);
        for (const turn of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4])
          p.beam([lx - 0.2 * Math.cos(turn), DEPTH - 0.2, 1.15 - 0.2 * Math.sin(turn)], [lx + 0.2 * Math.cos(turn), DEPTH - 0.2, 1.15 + 0.2 * Math.sin(turn)], 0.016, steel, false, true);
        p.sphere(lx, DEPTH - 0.21, 1.15, 0.05, 0.03, 0.05, brass);
        p.box(lx, DEPTH - 0.12, 2.8, 0.9, 0.05, 0.2, 0x7be0a4, 0, true);
        for (let i = 0; i < 6; i++) p.box(lx - 0.5 + i * 0.2, DEPTH - 0.45, 0.006, 0.1, 0.7, 0.012, i % 2 ? 0x1a1a1a : 0xffd21f, 0.5);
        const rx = 4.42,
          flags = [0x6fb3ff, 0xff8a5c, 0xd9dde6, 0xc9a06b, 0xd06a6a, 0xf2c36b];
        p.box(rx, DEPTH - 0.04, 1.55, 1.3, 0.06, 1.7, 0x16242a);
        p.box(rx, DEPTH - 0.09, 2.16, 1.2, 0.05, 0.05, steel);
        flags.forEach((flag, i) => {
          const x = rx - 0.5 + i * 0.2;
          p.box(x, DEPTH - 0.08, 2.3, 0.13, 0.02, 0.09, flag);
          p.box(x, DEPTH - 0.13, 2.13, 0.025, 0.09, 0.025, steel);
          if (i === 3) return;
          if (i % 2) {
            // A belt with a side arm in its holster.
            p.box(x, DEPTH - 0.14, 1.85, 0.05, 0.03, 0.56, 0x3a2a1c);
            p.box(x, DEPTH - 0.16, 1.5, 0.11, 0.06, 0.24, 0x2a1c12);
            p.box(x, DEPTH - 0.17, 1.64, 0.05, 0.04, 0.1, dark);
          } else {
            // A long gun, muzzle down.
            p.box(x, DEPTH - 0.14, 1.55, 0.045, 0.05, 1.1, 0x2b3038);
            p.box(x, DEPTH - 0.15, 1.95, 0.07, 0.07, 0.3, 0x5a3f2e);
            p.box(x, DEPTH - 0.17, 1.5, 0.03, 0.08, 0.14, 0x2b3038);
          }
        });
      }
      break;
    }
    case 'gardens': {
      // People live among gardens here: baskets overhead and a bed along the wall.
      for (const [x, y] of [
        [-1.4, 3.4],
        [1.7, 4.4],
        [4.6, 3.6],
      ]) {
        p.beam([x, y, HEIGHT - 0.3], [x, y, 3.42], 0.007, dark);
        p.sphere(x, y, 3.32, 0.24, 0.24, 0.16, 0x8a6a34);
        green(s, x, y, 3.34, 0.5, roll);
        for (let i = 0; i < 4; i++) p.beam([x + (roll() - 0.5) * 0.4, y + (roll() - 0.5) * 0.3, 3.3], [x + (roll() - 0.5) * 0.6, y + (roll() - 0.5) * 0.4, 2.7 + 0.3 * roll()], 0.012, 0x3f9a4a);
      }
      p.box(fx, fy, 0.2, 1.5, 0.5, 0.4, 0x8a6a34);
      for (let i = 0; i < 4; i++) green(s, fx - 0.55 + i * 0.37, fy, 0.42, 0.42, roll);
      sign('#f3ead2', '#3a5a2c', ['EVERYTHING BY VOTE.', 'LUNCH INCLUDED.']);
      break;
    }
    case 'shade': {
      // Crews work in the shade behind the mirrors: slats across the window, and the sun in bars on the floor.
      const low = win.z - win.high / 2;
      for (let i = 0; i < 9; i++) p.box(win.x, DEPTH - 0.16, low + 0.12 + (i * (win.high - 0.2)) / 8, win.wide + 0.1, 0.16, 0.035, 0x2a2321);
      for (let i = 0; i < 7; i++) p.box(win.x + 0.3, 4.7 - i * 0.42, 0.012, win.wide * 0.9, 0.19, 0.012, 0xffc070, 0.06, true);
      // The band's drum, kept where a squadron's dance can find it.
      p.disc(fx, fy, 0.34, 0.34, 0.5, 0xb8322a);
      p.disc(fx, fy, 0.6, 0.345, 0.03, 0xe9e2cf);
      p.disc(fx, fy, 0.09, 0.345, 0.03, brass);
      for (let i = 0; i < 3; i++) p.beam([fx + 0.3 * Math.cos(i * 2.1), fy + 0.3 * Math.sin(i * 2.1), 0.1], [fx + 0.46 * Math.cos(i * 2.1), fy + 0.46 * Math.sin(i * 2.1), 0], 0.014, steel);
      p.beam([fx - 0.1, fy - 0.1, 0.63], [fx + 0.2, fy + 0.05, 0.66], 0.012, 0xd9c9a0, false, true);
      sign('#1c1817', '#ffb347', ['STAY IN THE SHADE.', 'MIND THE EDGE.']);
      break;
    }
    case 'noise': {
      // The refinery never stops, so neither does the noise: ear muffs on hooks, and a sign about hands.
      const n = 6,
        z = wz - 0.1;
      p.box(wx, DEPTH - 0.04, z + 0.19, wide, 0.05, 0.05, steel);
      for (let i = 0; i < n; i++) {
        const x = wx - wide / 2 + 0.2 + (i * (wide - 0.4)) / (n - 1);
        p.box(x, DEPTH - 0.1, z + 0.17, 0.03, 0.1, 0.03, steel);
        p.box(x, DEPTH - 0.14, z + 0.14, 0.24, 0.03, 0.03, dark);
        for (const side of [-1, 1]) {
          p.box(x + side * 0.12, DEPTH - 0.14, z + 0.06, 0.02, 0.03, 0.16, dark);
          p.sphere(x + side * 0.12, DEPTH - 0.14, z - 0.04, 0.05, 0.07, 0.09, i % 3 === 1 ? 0xf5c518 : 0xe86a2a);
        }
      }
      // A bin of ore samples from the shift.
      p.box(fx, fy, 0.3, 0.7, 0.5, 0.6, 0x6f7c8e);
      p.box(fx, fy - 0.26, 0.42, 0.5, 0.02, 0.22, 0xf5c518);
      for (let i = 0; i < 3; i++) p.stone(fx - 0.2 + i * 0.2, fy, 0.66, 0.11, [0x9a958c, 0x6f6a62, 0xb9a98c][i]);
      if (d.place === 'bar') {
        // The first wedge Halden ever drove hangs over the counter.
        for (const side of [-1, 1]) p.beam([-0.4 + side * 0.3, 1.45, HEIGHT - 0.3], [-0.4 + side * 0.3, 1.45, 3.12], 0.007, dark);
        for (let i = 0; i < 6; i++) p.box(-0.4, 1.45, 3.08 - i * 0.07, 0.72 - i * 0.11, 0.22 - i * 0.03, 0.07, 0x8a8f96);
        p.box(-0.4, 1.33, 3.06, 0.3, 0.012, 0.08, brass);
      }
      break;
    }
    case 'locks': {
      // Small, bare and very heavily locked: bars across the window, a strongbox on the floor, the keys on the wall.
      const low = win.z - win.high / 2,
        bars = Math.round(win.wide / 0.32);
      for (let i = 1; i < bars; i++) p.disc(win.x - win.wide / 2 + (i * win.wide) / bars, DEPTH - 0.14, win.z, 0.022, win.high, 0x2a313c);
      for (const z of [low + 0.5, low + win.high - 0.5]) p.box(win.x, DEPTH - 0.14, z, win.wide, 0.05, 0.07, 0x2a313c);
      p.box(fx, fy, 0.4, 0.8, 0.62, 0.8, 0x39424f);
      p.box(fx, fy - 0.32, 0.4, 0.7, 0.03, 0.7, 0x4a5563);
      p.box(fx - 0.3, fy - 0.34, 0.4, 0.05, 0.05, 0.5, steel);
      p.box(fx + 0.2, fy - 0.35, 0.44, 0.12, 0.04, 0.16, brass);
      p.box(fx + 0.2, fy - 0.36, 0.3, 0.07, 0.03, 0.09, dark);
      p.box(wx, DEPTH - 0.05, wz, wide, 0.08, high, 0x2a313c);
      const keys = Math.floor((wide - 0.2) / 0.18);
      for (let i = 0; i < keys; i++) {
        const x = wx - ((keys - 1) * 0.18) / 2 + i * 0.18,
          z = wz + high / 2 - 0.1;
        p.box(x, DEPTH - 0.1, z, 0.03, 0.03, 0.03, steel);
        if (roll() < 0.8) {
          p.box(x, DEPTH - 0.11, z - 0.08, 0.03, 0.012, 0.13, brass);
          p.box(x, DEPTH - 0.115, z - 0.18, 0.07, 0.012, 0.07, [0xc8372a, 0xf5c518, 0x8aa2c8][i % 3]);
        }
      }
      break;
    }
    case 'patches': {
      // Patched with panels from forty kinds of ship, and the three rules over the lock.
      const hulls = [0x2c4a73, 0x8a2f2a, 0xb9c2cf, 0xf5a524, 0x3f6b4f, 0x6a5a8a, 0x77808c, 0xd9d2c4, 0x1d6f7a];
      const left = win.x - win.wide / 2 - 0.3,
        right = win.x + win.wide / 2 + 0.3;
      for (let i = 0; i < 26; i++) {
        const w = 0.7 + 1.1 * roll(),
          h = 0.5 + 0.9 * roll(),
          x = -6.6 + 13.2 * roll(),
          z = 0.45 + 3.5 * roll(),
          tone = hulls[Math.floor(roll() * hulls.length)];
        if (x + w / 2 > left && x - w / 2 < right && z + h / 2 > win.z - win.high / 2 - 0.3 && z - h / 2 < win.z + win.high / 2 + 0.3) continue;
        p.box(x, DEPTH - 0.012, z, w, 0.024, h, shade(tone, 0.6 + 0.25 * roll()));
        if (roll() < 0.5) p.box(x, DEPTH - 0.014, z + h * 0.3, w, 0.03, h * 0.12, shade(hulls[(i + 3) % hulls.length], 0.8));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(x + sx * (w / 2 - 0.06), DEPTH - 0.03, z + sz * (h / 2 - 0.06), 0.035, 0.02, 0.035, steel);
      }
      sign('#1a1010', '#ffb0a0', ['PAY FIRST.', 'NO PICTURES. NO QUESTIONS.'], '#d06a6a');
      // A barrel with a ship's door for a table.
      p.disc(fx, fy, 0.42, 0.3, 0.84, 0x5a3f2e);
      for (const z of [0.16, 0.42, 0.68]) p.disc(fx, fy, z, 0.31, 0.04, steel);
      p.box(fx, fy, 0.87, 0.9, 0.7, 0.05, hulls[1], 0.3);
      p.disc(fx + 0.1, fy - 0.1, 0.96, 0.05, 0.12, 0xcfe6f2);
      break;
    }
  }
}
