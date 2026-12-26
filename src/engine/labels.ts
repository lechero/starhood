export interface LabelSpec {
  id: string;
  text: string;
  /** Alternate distance text. Leave names and other interactive labels alone. */
  lightText?: string;
  /** Styling hook: a body kind, or `region`. */
  kind: string;
  /** Lower wins when labels collide. */
  priority: number;
  /** Whether clicking it selects something. */
  interactive: boolean;
  /** Tooltip for an interactive label. Defaults to "Focus <text>". */
  title?: string;
  /** A small figure after the text, e.g. a planet count. */
  badge?: string;
  /** Labels that share a group can be capped together (see `LabelLayer.cap`). */
  group?: string;
  /** A colour of its own, handed to the stylesheet as `--sh-tint`. */
  tint?: string;
  /** Centred on its point rather than starting beside it: for names written across an area. */
  centred?: boolean;
}

interface Slot {
  el: HTMLElement;
  spec: LabelSpec;
  width: number;
  x: number;
  y: number;
  r: number;
  wanted: boolean;
  shown: boolean;
  transform: string;
  dotHidden: boolean;
  /** Drawn to the left of its marker, because the right was taken. */
  flipped: boolean;
}

/**
 * HTML labels over the canvas. The engine calls `place` for each label every
 * frame, then `commit`, which drops labels that would collide and touches the
 * DOM only where something changed.
 */
export class LabelLayer {
  private readonly slots: Slot[] = [];
  private order: number[] = [];
  private focus = -1;
  private readonly caps = new Map<string, number>();
  private lightTime = false;
  enabled = true;

  constructor(
    private readonly host: HTMLElement,
    specs: LabelSpec[],
    private readonly onPick: (id: string, event?: MouseEvent) => void,
  ) {
    this.add(specs);
  }

  /** Append labels; returns the index of the first one. */
  add(specs: LabelSpec[]): number {
    const base = this.slots.length;
    const fragment = document.createDocumentFragment();
    for (const spec of specs) {
      const el = document.createElement(spec.interactive ? 'button' : 'div');
      el.className = 'sh-label';
      el.dataset.kind = spec.kind;
      el.style.display = 'none';
      if (spec.tint) el.style.setProperty('--sh-tint', spec.tint);
      if (spec.interactive) {
        (el as HTMLButtonElement).type = 'button';
        el.title = spec.title ?? `Focus ${spec.text}`;
        el.addEventListener('click', (event) => this.onPick(spec.id, event as MouseEvent));
      }
      const text = this.lightTime ? spec.lightText ?? spec.text : spec.text;
      el.append(document.createElement('i'), text);
      if (spec.badge) {
        const badge = document.createElement('b');
        badge.textContent = spec.badge;
        el.append(badge);
      }
      fragment.append(el);
      this.slots.push({
        el,
        spec,
        // A centred label is set in spaced capitals, which run wider.
        width: text.length * (spec.centred ? 8.8 : 6.4) + 16 + (spec.badge ? spec.badge.length * 6 + 8 : 0),
        x: 0,
        y: 0,
        r: 0,
        wanted: false,
        shown: false,
        transform: '',
        dotHidden: false,
        flipped: false,
      });
    }
    this.host.append(fragment);
    this.order = this.sortOrder();
    return base;
  }

  setLightTime(enabled: boolean) {
    if (enabled === this.lightTime) return;
    this.lightTime = enabled;
    for (const slot of this.slots) {
      if (!slot.spec.lightText) continue;
      const text = enabled ? slot.spec.lightText : slot.spec.text;
      slot.el.childNodes[1].nodeValue = text;
      slot.width = text.length * 6.4 + 16;
    }
  }

  /** The star field is always appended last and can be upgraded from the bundled sky. */
  truncate(from: number) {
    for (const slot of this.slots.splice(from)) slot.el.remove();
    this.order = this.sortOrder();
  }

  /** Show at most `max` labels of a group at once: the ones that win space first. */
  cap(group: string, max: number): void {
    this.caps.set(group, max);
  }

  setFocus(index: number): void {
    if (index === this.focus) return;
    const prev = this.slots[this.focus];
    if (prev) delete prev.el.dataset.focus;
    this.focus = index;
    const next = this.slots[index];
    if (next) next.el.dataset.focus = '';
    this.order = this.sortOrder();
  }

  /** Position in CSS pixels, with the on-screen radius of whatever is being labelled. */
  place(index: number, x: number, y: number, r: number, wanted: boolean): void {
    const s = this.slots[index];
    s.x = x;
    s.y = y;
    s.r = r;
    s.wanted = wanted;
  }

  /** `reserved` is space already spoken for, as flat [left, top, right, bottom] boxes: no label is put there. */
  commit(viewportWidth: number, reserved: readonly number[] = []): number[] {
    const taken: number[] = [...reserved]; // flat [left, top, right, bottom]
    const free = (left: number, right: number, top: number, bottom: number) => {
      if (left < 0 || right > viewportWidth) return false;
      for (let k = 0; k < taken.length; k += 4) {
        if (left < taken[k + 2] && right > taken[k] && top < taken[k + 3] && bottom > taken[k + 1]) return false;
      }
      return true;
    };
    const shownIn = new Map<string, number>();
    for (const index of this.order) {
      const s = this.slots[index];
      let show = this.enabled && s.wanted;
      const group = s.spec.group;
      if (show && group && (shownIn.get(group) ?? 0) >= (this.caps.get(group) ?? Infinity)) show = false;
      const offset = s.r > 4 ? s.r + 4 : 0;
      let flipped = false;
      if (show) {
        const top = s.y - 8;
        const bottom = s.y + 8;
        const right = s.x + offset - 4;
        const left = s.x - offset + 4 - s.width;
        // A label with no dot of its own can sit on either side of what it names. It stays on
        // the side it had last frame if that is still free, so labels do not flutter.
        if (s.spec.centred) {
          const start = s.x - s.width / 2;
          show = free(start, start + s.width, top, bottom);
          if (show) taken.push(start, top, start + s.width, bottom);
        } else {
          const sides = offset === 0 ? [false] : s.flipped ? [true, false] : [false, true];
          const side = sides.find((flip) => {
            const start = flip ? left : right;
            return free(start, start + s.width, top, bottom);
          });
          if (side === undefined) show = index === this.focus;
          else flipped = side;
          if (show) taken.push(flipped ? left : right, top, (flipped ? left : right) + s.width, bottom);
        }
        if (show && group) shownIn.set(group, (shownIn.get(group) ?? 0) + 1);
      }

      if (show !== s.shown) {
        s.el.style.display = show ? '' : 'none';
        s.shown = show;
      }
      if (!show) continue;
      s.flipped = flipped;
      const transform = s.spec.centred
        ? `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`
        : flipped
          ? `translate(${(s.x - offset).toFixed(1)}px,${s.y.toFixed(1)}px) translate(-100%,-50%)`
          : `translate(${(s.x + offset).toFixed(1)}px,${s.y.toFixed(1)}px) translateY(-50%)`;
      if (transform !== s.transform) {
        s.el.style.transform = transform;
        s.transform = transform;
      }
      const dotHidden = s.r > 4;
      if (dotHidden !== s.dotHidden) {
        if (dotHidden) s.el.dataset.nodot = '';
        else delete s.el.dataset.nodot;
        s.dotHidden = dotHidden;
      }
    }
    return taken;
  }

  dispose(): void {
    for (const s of this.slots) s.el.remove();
  }

  private sortOrder(): number[] {
    return this.slots
      .map((_, i) => i)
      .sort((a, b) => {
        if (a === this.focus) return -1;
        if (b === this.focus) return 1;
        return this.slots[a].spec.priority - this.slots[b].spec.priority || a - b;
      });
  }
}
