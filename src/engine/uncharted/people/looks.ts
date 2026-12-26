import type { Look } from './look';

// Everybody of /uncharted who has a face: the keepers ashore, the two
// clerks, the four officers and the people looking for a berth. One row each,
// under the id the game uses. Nobody here is drawn after a real person or
// after anybody from another work: each row is a handful of numbers.

/** The colours of the houses people work for. */
export const livery = {
  /** Highport: Accord blue, with the gold of the Meridian piers. */
  highport: { main: 0x27467c, dark: 0x1a2f55, trim: 0xe9c56b, pale: 0xdfe8f5 },
  /** Shackleton Port: Selene silver over charcoal. */
  shackleton: { main: 0xb4bcc8, dark: 0x3c414c, trim: 0x2c3038, pale: 0xeef1f5 },
  /** Phobos Yard: Commonwealth rust, with sand. */
  phobos: { main: 0x9a3f27, dark: 0x5c2418, trim: 0xf0d2a8, pale: 0xf6e6cf },
  /** Occator Exchange: the company's teal, and the yellow of its line. */
  occator: { main: 0x1f7d78, dark: 0x124a48, trim: 0xffd34d, pale: 0xd8f3f0 },
} as const;

export const looks: Record<string, Look> = {
  'odile-brandt': {
    age: 58,
    build: 0.9,
    shoulders: 0.9,
    chest: 0.35,
    skin: 0xe9c3a6,
    eyes: 0x6a8296,
    face: { wide: 0.95, long: 1.03, jaw: 0.9, chin: 0.92, cheeks: 0.85, nose: 1.08, noseWide: 0.88, lips: 0.8, brows: 0.75, stern: 0.12, smile: 0.05 },
    hair: { style: 'updo', paint: 0x8d8a86, grey: 0.9 },
    outfit: { collar: 'stand', paint: livery.highport.main, trim: livery.highport.trim, piping: true, boards: livery.highport.trim },
    kit: ['headset'],
    head: [-0.2, 0.02, 0.03],
    turn: 0.42,
    backdrop: 'highport',
  },
  'tin-aguiar': {
    age: 42,
    build: 1.16,
    shoulders: 1.04,
    skin: 0xb9805a,
    eyes: 0x3a2618,
    face: { wide: 1.06, jaw: 1.1, cheeks: 1.15, nose: 1.02, noseWide: 1.12, lips: 1.05, brows: 1.3, smile: 0.7, long: 0.97 },
    hair: { style: 'curls', paint: 0x17120f, grey: 0.08 },
    beard: 'moustache',
    outfit: { collar: 'open', paint: 0xf1ece2, trim: 0xf1ece2 },
    over: { kind: 'apron', paint: livery.highport.dark, strap: livery.highport.trim },
    kit: ['towel'],
    head: [0.22, 0, -0.05],
    turn: -0.3,
    backdrop: 'highport',
  },
  'halvard-nkemelu': {
    age: 49,
    build: 1.2,
    shoulders: 1.12,
    skin: 0x4a2e20,
    eyes: 0x2a1a10,
    face: { wide: 1.04, long: 1.05, jaw: 1.12, chin: 1.1, nose: 1.0, noseWide: 1.25, lips: 1.25, brow: 1.15, brows: 1.0, stern: 0.1, smile: 0 },
    hair: { style: 'bald', paint: 0x15110f },
    beard: 'short',
    outfit: { collar: 'shirt', paint: livery.highport.main, trim: livery.highport.main, yoke: 0xe0782a, pocket: true, patch: livery.highport.trim },
    kit: ['ear-defenders'],
    head: [-0.12, 0.03, 0],
    turn: 0.3,
    backdrop: 'highport',
  },
};
