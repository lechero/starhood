import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CacSound } from './sound';

/** As much of an AudioContext as the desk uses. It notes what was started. */
function studio() {
  const started: string[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const gains: ReturnType<typeof param>[] = [];
  const node = (kind: string) => ({
    connect: (to: unknown) => to,
    start: () => started.push(kind),
    stop: vi.fn(),
    type: '',
    loop: false,
    buffer: undefined,
    gain: (() => {
      const gain = param();
      if (kind === 'gain') gains.push(gain);
      return gain;
    })(),
    frequency: param(),
    Q: param(),
    threshold: param(),
    ratio: param(),
    attack: param(),
    release: param(),
  });
  const ctx = {
    currentTime: 0,
    sampleRate: 100,
    destination: {},
    createGain: () => node('gain'),
    createDynamicsCompressor: () => node('limiter'),
    createBiquadFilter: () => node('filter'),
    createOscillator: () => node('tone'),
    createBufferSource: () => node('noise'),
    createBuffer: (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: vi.fn(async () => {}),
    suspend: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  };
  const make = vi.fn(() => ctx as unknown as AudioContext);
  return { ctx, make, started, gains, sound: new CacSound(make) };
}

describe('the sound of the desk', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('makes no context before the player asks for it', () => {
    const { sound, make, started } = studio();
    sound.hush(false);
    sound.cue('alarm');
    sound.talk(2);
    expect(make).not.toHaveBeenCalled();
    expect(started).toEqual([]);
  });
  it('is silent while the clock is held, and lets the context sleep', () => {
    const { sound, ctx, started, gains } = studio();
    sound.start();
    expect(started).toEqual(['noise']);
    sound.cue('splash');
    expect(started).toHaveLength(1);
    sound.hush(false);
    expect(ctx.resume).toHaveBeenCalledOnce();
    sound.cue('splash');
    expect(started.length).toBeGreaterThan(1);
    const before = started.length;
    sound.hush(true);
    expect(gains[0].setTargetAtTime.mock.lastCall?.[0]).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(ctx.suspend).toHaveBeenCalledOnce();
    sound.cue('splash');
    sound.talk(1);
    expect(started).toHaveLength(before);
  });
  it('does not let the alarm run on', () => {
    const { sound, ctx, started } = studio();
    sound.start();
    sound.hush(false);
    sound.cue('alarm');
    const once = started.length;
    ctx.currentTime = 2;
    sound.cue('alarm');
    expect(started).toHaveLength(once);
    ctx.currentTime = 5;
    sound.cue('alarm');
    expect(started.length).toBeGreaterThan(once);
  });
  it('gives the context back when it is switched off', () => {
    const { sound, ctx } = studio();
    sound.start();
    sound.stop();
    expect(ctx.close).toHaveBeenCalledOnce();
    expect(sound.on).toBe(false);
  });
});
