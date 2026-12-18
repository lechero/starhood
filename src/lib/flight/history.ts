import type { Vec3 } from '../astro/kepler';

export interface Fix {
  time: number;
  position: Vec3;
  earthAtFix: Vec3;
  section: number;
}

export interface Trail {
  samples: readonly Fix[];
  latest: Fix;
}

// Keep recent battle maneuvers at high resolution, then thin older
// observations. A section never spans a loss of contact or a single ping.
export class PositionLog {
  private samples: Fix[] = [];
  private latest?: Fix;
  private continuous = false;
  private compactAt = 600;

  lose() {
    this.continuous = false;
  }

  record(time: number, position: Vec3, earth: Vec3, live: boolean) {
    const last = this.latest;
    if (last && time < last.time) return;
    const duplicate = last?.time === time;
    const section = (last?.section ?? 0) + (last && !duplicate && (!this.continuous || !live) ? 1 : 0);
    const next = { time, position: [...position] as Vec3, earthAtFix: [...earth] as Vec3, section };
    const stored = this.samples.at(-1);
    // Keep the newest position separate from the sampled path, so a
    // display frame never has to copy a day's worth of positions.
    if (
      last &&
      !duplicate &&
      (!stored || stored.section !== last.section || last.time - stored.time >= 5 || section !== last.section)
    ) {
      this.samples = [...this.samples, last];
    }
    this.latest = next;
    this.continuous = live;
    if (time >= this.compactAt || this.samples.length > 600) {
      let newer: Fix | undefined;
      const kept: Fix[] = [];
      for (let i = this.samples.length - 1; i >= 0 && kept.length < 480; i--) {
        const fix = this.samples[i],
          age = time - fix.time;
        if (age > 86400) break;
        // Use fixed simulation-time buckets. Spacing relative to the newest
        // sample would repeatedly evict the previous bucket during compaction.
        const spacing = age > 3600 ? 600 : age > 600 ? 30 : 5;
        if (
          !newer ||
          fix.section !== newer.section ||
          Math.floor(newer.time / spacing) !== Math.floor(fix.time / spacing)
        ) {
          kept.push(fix);
          newer = fix;
        }
      }
      this.samples = kept.reverse();
      this.compactAt = time + 300;
    }
  }

  get trail(): Trail | undefined {
    return this.latest ? { samples: this.samples, latest: this.latest } : undefined;
  }
}

export function priorFix(trail: Trail) {
  const fix = trail.samples.at(-1);
  return fix?.section === trail.latest.section ? fix : undefined;
}

export const historyWindows = [600, 3600, 86400] as const;
export type HistoryWindow = (typeof historyWindows)[number];

// Returning separate runs also prevents a renderer from drawing a line
// between an old position and a later reacquisition.
export function runs(trail: Trail, now: number, window: HistoryWindow) {
  const paths: Fix[][] = [];
  const append = (fix: Fix) => {
    if (fix.time < now - window || fix.time > now) return;
    const current = paths.at(-1);
    if (!current || current[0].section !== fix.section) paths.push([fix]);
    else current.push(fix);
  };
  for (const sample of trail.samples) append(sample);
  append(trail.latest);
  return paths;
}
