export interface LabelSpec {
  id: string;
  text: string;
  /** Styling hook: a body kind, or `region`. */
  kind: string;
  /** Lower wins when labels collide. */
  priority: number;
  /** Whether clicking it selects something. */
  interactive: boolean;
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
}

/**
 * HTML labels over the canvas. The engine calls `place` for each label every
 * frame, then `commit`, which drops labels that would collide and touches the
 * DOM only where something changed.
 */
export class LabelLayer {
  private readonly slots: Slot[];
  private order: number[];
  private focus = -1;
  enabled = true;

  constructor(
    private readonly host: HTMLElement,
    specs: LabelSpec[],
    onPick: (id: string) => void,
  ) {
    this.slots = specs.map((spec) => {
      const el = document.createElement(spec.interactive ? 'button' : 'div');
      el.className = 'sh-label';
      el.dataset.kind = spec.kind;
      el.style.display = 'none';
      if (spec.interactive) {
        (el as HTMLButtonElement).type = 'button';
        el.title = `Focus ${spec.text}`;
        el.addEventListener('click', () => onPick(spec.id));
      }
      el.append(document.createElement('i'), spec.text);
      host.append(el);
      return {
        el,
        spec,
        width: spec.text.length * 6.4 + 16,
        x: 0,
        y: 0,
        r: 0,
        wanted: false,
        shown: false,
        transform: '',
        dotHidden: false,
      };
    });
    this.order = this.sortOrder();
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

  commit(): void {
    const taken: number[] = []; // flat [left, top, right, bottom]
    for (const index of this.order) {
      const s = this.slots[index];
      let show = this.enabled && s.wanted;
      const offset = s.r > 4 ? s.r + 4 : 0;
      if (show) {
        const left = s.x + offset - 4;
        const right = left + s.width;
        const top = s.y - 8;
        const bottom = s.y + 8;
        for (let k = 0; k < taken.length; k += 4) {
          if (left < taken[k + 2] && right > taken[k] && top < taken[k + 3] && bottom > taken[k + 1]) {
            show = index === this.focus;
            break;
          }
        }
        if (show) taken.push(left, top, right, bottom);
      }

      if (show !== s.shown) {
        s.el.style.display = show ? '' : 'none';
        s.shown = show;
      }
      if (!show) continue;
      const transform = `translate(${(s.x + offset).toFixed(1)}px,${s.y.toFixed(1)}px) translateY(-50%)`;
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
