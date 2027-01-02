import type { Cue } from './calls';

// The sound of the controller's desk, made as it is heard: no file is loaded
// and nobody speaks. It is quiet enough for headphones, and a limiter at the
// end keeps it so when much happens at once.

/** Loudest to softest, as gains before the limiter. */
const level = {
  master: 0.5,
  bed: 0.016,
  hiss: 0.012,
  click: 0.07,
  lock: 0.035,
  launch: 0.1,
  splash: 0.16,
  alarm: 0.06,
};
// Seconds before the same cue is heard again.
const rest: Record<Cue, number> = { launch: 1.5, splash: 0.35, lock: 2.5, alarm: 4 };

type Context = AudioContext;
export class CacSound {
  private ctx?: Context;
  private out?: GainNode;
  private noise?: AudioBuffer;
  private bed?: AudioBufferSourceNode;
  private heard = new Map<Cue, number>();
  private still = true;
  private sleep?: ReturnType<typeof setTimeout>;
  constructor(private make: () => Context = () => new AudioContext({ latencyHint: 'interactive' })) {}

  get on() {
    return !!this.ctx;
  }
  /** Only from a tap or a key: a browser lets no page make a sound before. */
  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = this.make());
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -24;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.2;
    const out = (this.out = ctx.createGain());
    out.gain.value = 0;
    out.connect(limiter);
    limiter.connect(ctx.destination);
    const noise = (this.noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate));
    const data = noise.getChannelData(0);
    // The same noise every time. It closes on itself, so the loop has no seam.
    let seed = 7;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (2 * seed) / 2147483647 - 1;
    }
    // Air in the ducts of the room.
    const bed = (this.bed = ctx.createBufferSource());
    bed.buffer = noise;
    bed.loop = true;
    const low = this.filter('lowpass', 320, 0.4);
    const gain = ctx.createGain();
    gain.gain.value = level.bed / level.master;
    bed.connect(low).connect(gain).connect(out);
    bed.start();
    this.still = true;
  }
  stop() {
    const { ctx } = this;
    if (!ctx) return;
    clearTimeout(this.sleep);
    this.ctx = this.out = this.bed = undefined;
    this.heard.clear();
    void ctx.close();
  }
  /** Silent while the clock is held or nobody looks. The context sleeps then. */
  hush(still: boolean) {
    const { ctx, out } = this;
    if (!ctx || !out || still === this.still) return;
    this.still = still;
    clearTimeout(this.sleep);
    if (still) {
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      this.sleep = setTimeout(() => void ctx.suspend(), 400);
      return;
    }
    void ctx.resume();
    out.gain.setTargetAtTime(level.master, ctx.currentTime, 0.15);
  }

  /** The radio opens, hisses for as long as somebody speaks, and closes. */
  talk(seconds: number, urgent = false) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    this.burst(t, 0.03, urgent ? 2600 : 1900, level.click);
    this.burst(t + 0.05, seconds, 2400, level.hiss, 0.7);
    this.burst(t + 0.05 + seconds, 0.05, 1300, level.click * 0.8);
  }
  cue(cue: Cue) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    if (t - (this.heard.get(cue) ?? -Infinity) < rest[cue]) return;
    this.heard.set(cue, t);
    if (cue === 'lock') for (let i = 0; i < 3; i++) this.tone(t + i * 0.11, 0.07, 820, 820, level.lock);
    if (cue === 'alarm')
      for (let i = 0; i < 2; i++) {
        this.tone(t + i * 0.36, 0.16, 587, 587, level.alarm, 'triangle');
        this.tone(t + i * 0.36 + 0.18, 0.16, 440, 440, level.alarm, 'triangle');
      }
    if (cue === 'splash') {
      this.tone(t, 0.5, 96, 38, level.splash);
      this.burst(t, 0.28, 420, level.splash * 0.35);
    }
    if (cue === 'launch') {
      this.tone(t, 0.8, 54, 130, level.launch);
      this.burst(t, 0.8, 700, level.launch * 0.3);
    }
  }

  private get ready() {
    return !!this.ctx && !this.still;
  }
  private filter(type: BiquadFilterType, frequency: number, q = 0.8) {
    const filter = this.ctx!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  }
  /** A gain that opens and closes softly, so that nothing ticks. */
  private swell(at: number, seconds: number, peak: number) {
    const gain = this.ctx!.createGain();
    const edge = Math.min(0.02, seconds / 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak / level.master, at + edge);
    gain.gain.setValueAtTime(peak / level.master, at + seconds - edge);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    gain.connect(this.out!);
    return gain;
  }
  private tone(at: number, seconds: number, from: number, to: number, peak: number, type: OscillatorType = 'sine') {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    osc.connect(this.swell(at, seconds, peak));
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }
  private burst(at: number, seconds: number, frequency: number, peak: number, q = 1.4) {
    const source = this.ctx!.createBufferSource();
    source.buffer = this.noise!;
    source.loop = true;
    source.connect(this.filter('bandpass', frequency, q)).connect(this.swell(at, seconds, peak));
    source.start(at, (at * 0.37) % 1.5);
    source.stop(at + seconds + 0.02);
  }
}

const key = 'starhood:cac-sound';
/** Off until the player asks for it, and as they left it after that. */
export const soundWanted = () => {
  try {
    return localStorage.getItem(key) === 'on';
  } catch {
    return false;
  }
};
export const rememberSound = (on: boolean) => {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // A private window keeps nothing, and the switch still works.
  }
};
