/** A control, by its centre and size, in pixels from the centre of the window. */
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The marker's drawn size. Its anchor is the middle of the reticle, with the
 * name and distance underneath. */
export interface BeaconSize {
  w: number;
  h: number;
}

const GAP = 6;
const ABOVE = 0.25;

// Where the anchor may not go if the marker is to stay off the control.
function around({ x, y, w, h }: Block, size: BeaconSize) {
  return {
    left: x - w / 2 - size.w / 2 - GAP,
    right: x + w / 2 + size.w / 2 + GAP,
    top: y - h / 2 - size.h * (1 - ABOVE) - GAP,
    bottom: y + h / 2 + size.h * ABOVE + GAP,
  };
}

/** The space the marker itself takes up. */
export const beaconBlockAt = (x: number, y: number, { w, h }: BeaconSize): Block => ({
  x,
  y: y + h * (0.5 - ABOVE),
  w,
  h,
});

/** The marker slides out from the centre towards its target and stops at the
 * window's edge, where the offset is divided by `edge`. Stop it before the
 * first control in its path instead, so that it still lies on the bearing. */
export function beaconEdge(dx: number, dy: number, edge: number, blocks: Block[], size: BeaconSize) {
  // The marker's place on the window's edge. A target behind the camera has
  // enormous offsets, so measure the path in window units.
  const x = dx / edge,
    y = dy / edge;
  let reach = 1;
  for (const block of blocks) {
    const box = around(block, size);
    // A sheet over the centre leaves no clear path to stop on.
    if (box.left < 0 && box.right > 0 && box.top < 0 && box.bottom > 0) continue;
    let enter = 0,
      leave = reach;
    for (const [d, low, high] of [
      [x, box.left, box.right],
      [y, box.top, box.bottom],
    ]) {
      if (d === 0) {
        if (low >= 0 || high <= 0) leave = -1;
        continue;
      }
      enter = Math.max(enter, Math.min(low / d, high / d));
      leave = Math.min(leave, Math.max(low / d, high / d));
    }
    if (enter < leave) reach = enter;
  }
  return edge / Math.max(0.01, reach);
}

/** On narrow windows the marker keeps to a band above or below the hull. When
 * a control takes up part of that band, move it aside or towards the hull,
 * whichever is nearer. */
export function beaconBand(x: number, y: number, blocks: Block[], size: BeaconSize) {
  const boxes = blocks
    .map((block) => around(block, size))
    .filter((box) => box.left >= 0 || box.right <= 0 || box.top >= 0 || box.bottom <= 0);
  // Clearing one control can run into the next one beside it.
  for (let pass = 0; pass < boxes.length; pass++)
    for (const box of boxes)
      if (x > box.left && x < box.right && y > box.top && y < box.bottom) {
        const inward = y > 0 ? box.top : box.bottom;
        const aside = x > 0 ? box.left : box.right;
        // Never cross over the hull to get clear.
        if (inward * y > 0 && Math.abs(inward - y) <= Math.abs(aside - x)) y = inward;
        else x = aside;
      }
  return { x, y };
}
