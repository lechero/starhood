type Key = string | number;
type Choices<Slot> = Iterable<Slot> | ((previous?: Slot) => Iterable<Slot>);

function* candidates<Slot>(last: Slot | undefined, choices: Choices<Slot>) {
  if (last !== undefined) yield last;
  yield* typeof choices === 'function' ? choices(last) : choices;
}

// Each overlay has its own layout, even when two of them share a canvas
// during a zoom. Remember only the last frame's successful choices. The
// caller still projects the anchor and checks clearance on every draw.
export function labelSlots<Slot>() {
  const frames = new WeakMap<CanvasRenderingContext2D, Map<Key, Slot>>();
  return (ctx: CanvasRenderingContext2D) => {
    const previous = frames.get(ctx);
    const current = new Map<Key, Slot>();
    frames.set(ctx, current);
    return function choose<T>(id: Key, choices: Choices<Slot>, place: (slot: Slot) => T | false | undefined) {
      for (const slot of candidates(previous?.get(id), choices)) {
        const placed = place(slot);
        if (placed === false || placed === undefined) continue;
        current.set(id, slot);
        return placed;
      }
    };
  };
}
