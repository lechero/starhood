// Seeded randomness. The living Sol must come out the same for the same
// seed: a raid, a contract board or a fight is a function of what it is
// about, never of when the page happened to ask.

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Uniform numbers in [0, 1), the same sequence for the same seed (mulberry32). */
export function random(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(roll: () => number, list: readonly T[]): T => list[Math.floor(roll() * list.length)];
