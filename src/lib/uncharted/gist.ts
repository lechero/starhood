/** A sentence this short says too little by itself: 'Here we are, Captain.' */
const SHORT = 42;
/** What fits in Pip's bubble as it is. */
const WHOLE = 84;

/** The first thing said that stands by itself, and what follows it. */
export function gist(text: string): { gist: string; rest: string } {
  if (text.length <= WHOLE) return { gist: text, rest: '' };
  const ends = [...text.matchAll(/[.!?…]”?(?=\s+[A-Z0-9“‘])/g)].map((end) => end.index + end[0].length);
  const cut = ends.find((end) => end >= SHORT);
  return cut ? { gist: text.slice(0, cut), rest: text.slice(cut).trim() } : { gist: text, rest: '' };
}
