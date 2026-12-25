// A sign for something that has no body to show: a company, a navy, a clan or
// a species nobody has described. It is a few shapes in a box of 64 by 64,
// drawn in one colour, the owner's own. It must be clear at 16 pixels.
//
// Each shape is an SVG path. `half` is the same colour, dimmed, for a field or
// a shadow. `cut` takes the colour of the page behind it. `line` is a path that
// is drawn as a line of one weight, and not filled.
export type Shade = 'full' | 'half' | 'cut' | 'line';
export const lineWeight = 4.3;
export type Emblem = [path: string, shade?: Shade][];
