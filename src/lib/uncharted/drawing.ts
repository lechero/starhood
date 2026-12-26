// What a drawn paper of this page is made of: plain marks in named parts.
// The deck plan, the deed and the table map are each one such drawing, worked
// out by a pure function. A component only turns the marks into SVG, and
// `markup` prints the same marks as text, so a drawing can be looked at, and
// printed, without a screen.

export type Mark =
  | { is: 'rect'; x: number; y: number; w: number; h: number; r?: number; k?: string }
  | { is: 'circle'; x: number; y: number; r: number; k?: string }
  | { is: 'ellipse'; x: number; y: number; rx: number; ry: number; k?: string }
  | { is: 'path'; d: string; k?: string }
  | { is: 'text'; x: number; y: number; s: string; k?: string; anchor?: 'middle' | 'end'; turn?: number }
  | { is: 'image'; x: number; y: number; w: number; h: number; href: string; k?: string };

/** One thing on a drawing: a room, a pin, a stamp, or a piece of the sheet itself. */
export interface Part {
  id: string;
  /** Its kind, as a class. */
  k: string;
  state?: string;
  /** A name and one line of text, for a screen reader and for a tap. A part without a name is decoration. */
  name?: string;
  line?: string;
  /** It can be picked, and this is what the listener is handed. */
  pick?: string;
  marks: Mark[];
}
export interface Drawing {
  /** The paper it is, as a class. */
  k: string;
  w: number;
  h: number;
  name: string;
  parts: Part[];
}

const n = (v: number) => String(Math.round(v * 10) / 10);
export const rect = (x: number, y: number, w: number, h: number, k?: string, r?: number): Mark => ({ is: 'rect', x, y, w, h, r, k });
export const circle = (x: number, y: number, r: number, k?: string): Mark => ({ is: 'circle', x, y, r, k });
export const ellipse = (x: number, y: number, rx: number, ry: number, k?: string): Mark => ({ is: 'ellipse', x, y, rx, ry, k });
export const path = (d: string, k?: string): Mark => ({ is: 'path', d, k });
export const line = (x1: number, y1: number, x2: number, y2: number, k?: string): Mark =>
  path('M' + n(x1) + ' ' + n(y1) + 'L' + n(x2) + ' ' + n(y2), k);
/** A closed outline through these points. */
export const shape = (points: [number, number][], k?: string, open = false): Mark =>
  path(points.map(([x, y], i) => (i ? 'L' : 'M') + n(x) + ' ' + n(y)).join('') + (open ? '' : 'Z'), k);
export const text = (x: number, y: number, s: string, k?: string, anchor?: 'middle' | 'end', turn?: number): Mark => ({
  is: 'text', x, y, s, k, anchor, turn,
});
/** About how wide a line of text is drawn, in the units of the drawing. */
export const widthOf = (s: string, size: number, mono = false) => s.length * size * (mono ? 0.6 : 0.54);

/** What a part is called aloud: its name, then its line. */
export const spoken = (part: Pick<Part, 'name' | 'line'>) => (part.line ? part.name + '. ' + part.line : (part.name ?? ''));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cls = (k?: string) => (k ? ' class="' + k + '"' : '');
function markOf(m: Mark): string {
  switch (m.is) {
    case 'rect':
      return '<rect' + cls(m.k) + ' x="' + n(m.x) + '" y="' + n(m.y) + '" width="' + n(m.w) + '" height="' + n(m.h) + '"' + (m.r ? ' rx="' + n(m.r) + '"' : '') + '/>';
    case 'circle':
      return '<circle' + cls(m.k) + ' cx="' + n(m.x) + '" cy="' + n(m.y) + '" r="' + n(m.r) + '"/>';
    case 'ellipse':
      return '<ellipse' + cls(m.k) + ' cx="' + n(m.x) + '" cy="' + n(m.y) + '" rx="' + n(m.rx) + '" ry="' + n(m.ry) + '"/>';
    case 'path':
      return '<path' + cls(m.k) + ' d="' + m.d + '"/>';
    case 'text':
      return (
        '<text' + cls(m.k) + ' x="' + n(m.x) + '" y="' + n(m.y) + '"' + (m.anchor ? ' text-anchor="' + m.anchor + '"' : '') +
        (m.turn ? ' transform="rotate(' + n(m.turn) + ' ' + n(m.x) + ' ' + n(m.y) + ')"' : '') + '>' + esc(m.s) + '</text>'
      );
    case 'image':
      return '<image' + cls(m.k) + ' x="' + n(m.x) + '" y="' + n(m.y) + '" width="' + n(m.w) + '" height="' + n(m.h) + '" href="' + esc(m.href) + '" preserveAspectRatio="none"/>';
  }
}
/** The drawing as one SVG document, with its styles inside it when they are given. */
export function markup(drawing: Drawing, css = ''): string {
  const parts = drawing.parts.map(
    (p) =>
      '<g id="' + esc(p.id) + '" class="pp-part ' + p.k + '"' + (p.state ? ' data-state="' + p.state + '"' : '') +
      (p.name ? ' role="' + (p.pick ? 'button' : 'img') + '" aria-label="' + esc(spoken(p)) + '"' : ' aria-hidden="true"') + '>' +
      (p.name ? '<title>' + esc(p.name) + '</title>' + (p.line ? '<desc>' + esc(p.line) + '</desc>' : '') : '') +
      p.marks.map(markOf).join('') + '</g>',
  );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" class="pp ' + drawing.k + '" viewBox="0 0 ' + drawing.w + ' ' + drawing.h + '" width="' + drawing.w +
    '" height="' + drawing.h + '" role="img" aria-label="' + esc(drawing.name) + '">' + (css ? '<style>' + css + '</style>' : '') + parts.join('') + '</svg>'
  );
}
