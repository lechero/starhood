import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mindPictures, type PicturePage } from './picture-care';

/** As much of a picture as the care touches. `asked` counts how often its file was asked for. */
class Img {
  tagName = 'IMG';
  isConnected = true;
  complete = true;
  naturalWidth = 300;
  asked = 0;
  private kept = new Map<string, string>();
  constructor(src: string) {
    this.kept.set('src', src);
  }
  getAttribute = (name: string) => this.kept.get(name) ?? null;
  setAttribute(name: string, value: string) {
    if (name === 'src') this.asked++;
    this.kept.set(name, value);
  }
  removeAttribute = (name: string) => void this.kept.delete(name);
  get lost() {
    return this.kept.has('data-lost');
  }
}

class Page extends EventTarget {
  images: Img[] = [];
  say(type: 'error' | 'load', target: unknown) {
    const event = new Event(type);
    Object.defineProperty(event, 'target', { value: target });
    this.dispatchEvent(event);
  }
}

let page: Page;
let line: EventTarget;
let leave: () => void;
const mind = () => (leave = mindPictures(page as unknown as PicturePage, line));
beforeEach(() => {
  vi.useFakeTimers();
  page = new Page();
  line = new EventTarget();
});
afterEach(() => {
  leave();
  vi.useRealTimers();
});

describe('a picture that does not arrive', () => {
  it('is hidden, asked for again and shown once it comes', () => {
    mind();
    const img = new Img('/uncharted/pods/B-bar-small.webp');
    page.say('error', img);
    expect(img.lost).toBe(true);
    expect(img.asked).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(img.asked).toBe(1);
    page.say('load', img);
    expect(img.lost).toBe(false);
    vi.advanceTimersByTime(600_000);
    expect(img.asked).toBe(1);
  });

  it('is left alone after a few tries, until the line is back', () => {
    mind();
    const img = new Img('/gone.webp');
    page.say('error', img);
    for (let i = 0; i < 20; i++) {
      const before = img.asked;
      vi.advanceTimersByTime(60_000);
      if (img.asked > before) page.say('error', img);
    }
    expect(img.asked).toBe(6);
    line.dispatchEvent(new Event('online'));
    expect(img.asked).toBe(7);
  });

  it('is forgotten once its card is closed or it shows another one', () => {
    mind();
    const closed = new Img('/a.webp');
    const turned = new Img('/b.webp');
    page.say('error', closed);
    page.say('error', turned);
    closed.isConnected = false;
    turned.setAttribute('src', '/c.webp');
    vi.advanceTimersByTime(60_000);
    expect(closed.asked).toBe(0);
    expect(turned.asked).toBe(1);
  });

  it('is noticed when it failed before the page was awake', () => {
    const early = new Img('/early.webp');
    early.naturalWidth = 0;
    page.images = [early, new Img('/fine.webp')];
    mind();
    expect(page.images.map((img) => img.lost)).toEqual([true, false]);
  });

  it('leaves a drawn picture and other things alone', () => {
    mind();
    const drawn = new Img('data:image/svg+xml,x');
    page.say('error', drawn);
    page.say('error', { tagName: 'SCRIPT' });
    expect(drawn.lost).toBe(false);
  });
});
