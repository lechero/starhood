import { describe, expect, it } from 'vitest';
import { bedBays } from './test-bed';
import {
  deskFor,
  doors,
  fire,
  firing,
  held,
  load,
  mirror,
  modulesFor,
  opens,
  seek,
  standardModule,
  tick,
  type BayDesk,
} from './desk';
import { BAY_SECONDS, bayAt, CEASE, FIRE, READY } from './timeline';

const run = (desk: BayDesk, seconds = 20) => {
  for (let t = 0; t < seconds && desk.until !== undefined; t += 0.05) desk = tick(desk, 0.05);
  return desk;
};
const fresh = deskFor(bedBays);

describe('the bay controls', () => {
  it('offer the modules of the size, and start with what she carries', () => {
    expect(modulesFor({ size: 'XS' }).map((p) => p.id)).toEqual([
      'bay-rack',
      'bay-swarm',
      'bay-railpod',
      'bay-decoy',
      'bay-recon',
    ]);
    expect(modulesFor({ size: 'S' }).map((p) => p.id)).toEqual(['bay-rotary', 'bay-torpedo', 'bay-lance']);
    expect(standardModule({ size: 'S' })).toBe('bay-rotary');
    expect(standardModule({ size: 'S', module: 'bay-lance' })).toBe('bay-lance');
    expect(deskFor([])).toEqual({ bay: '', module: '', seconds: 0 });
  });

  it('open the doors and wait, and shut them again', () => {
    const open = run(doors(fresh));
    expect(open.seconds).toBe(READY);
    expect(opens(open)).toBe(true);
    const shut = run(doors(open));
    expect(shut.seconds).toBe(0);
    expect(opens(shut)).toBe(false);
  });

  it('never let a door or a module jump when they turn back halfway', () => {
    for (let s = 0; s <= BAY_SECONDS; s += 0.05) {
      if (s > READY && s < 5.6) continue;
      const here = bayAt(s),
        there = bayAt(mirror(s));
      expect(there.doors, `doors at ${s}`).toBeCloseTo(here.doors, 1);
      expect(there.out, `module at ${s}`).toBeCloseTo(here.out, 1);
    }
  });

  it('fire from shut doors, hold, go on and end with the doors shut', () => {
    let desk = fire(fresh);
    expect(firing(desk)).toBe(true);
    while (desk.seconds < 3) desk = tick(desk, 0.05);
    desk = fire(desk);
    expect(held(desk)).toBe(true);
    expect(tick(desk, 1)).toBe(desk);
    desk = run(fire(desk));
    expect(desk).toEqual(fresh);
  });

  it('let a shot end before the doors shut', () => {
    const middle = seek(fresh, 3.5),
      after = doors(middle);
    expect(after.seconds).toBe(3.5);
    expect(after.until).toBe(BAY_SECONDS);
  });

  it('fire again while the module goes in, without a shot from shut doors', () => {
    const again = fire(seek(fresh, 6));
    expect(again.seconds).toBeLessThan(FIRE);
    expect(bayAt(again.seconds).out).toBeCloseTo(bayAt(6).out);
  });

  it('show another module out of its bay', () => {
    for (const s of [0, 0.6, READY, CEASE - 1, 6, 7]) {
      const next = run(load(seek(fresh, s), 'bay-decoy'));
      expect([next.module, next.seconds]).toEqual(['bay-decoy', READY]);
    }
  });
});
