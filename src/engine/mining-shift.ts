import type { Port } from './ship-ports';
import { beltSite } from '../lib/flight/ship-belt';
import { TAU } from '../lib/astro/constants';

export const shiftViews = ['Yard', 'Cutter', 'Hauler', 'Tug', 'Plant'] as const;
export type ShiftView = (typeof shiftViews)[number];
export const shiftSeconds = 30;

export function miningBerth(port: Port) {
  const site = beltSite(port.id);
  if (!site || port.slot === null) return;
  // The working claim stays in its existing slot. Other ports are support
  // facilities, never a second way to draw on that deposit.
  const slot = port.slot >= 8 ? port.slot - 7 : (8 + port.slot - site.slot) % 8;
  const kind = slot === 0 ? 'Claim' : slot % 3 === 1 ? 'Refinery' : slot % 3 === 2 ? 'Freight pier' : 'Survey post';
  const plant = {
    ceres: 'Ice condenser',
    pallas: 'Water extractor',
    psyche: 'Magnetic separator',
    vesta: 'Basalt crusher',
  }[site.id];
  return { site, kind, plant, slot, title: slot === 0 ? plant : kind };
}
export const workboats = {
  Cutter: {
    name: 'Kestrel',
    metres: 151,
    role: 'Rock cutter',
    description: 'Twin thermal heads cut into the captured rock. The cutter backs away while the heads cool.',
  },
  Hauler: {
    name: 'Mammoth',
    metres: 266,
    role: 'Ore hauler',
    description: 'Six armored bins ride a reinforced spine. The transfer crane lifts the forward bin into the intake.',
  },
  Tug: {
    name: 'Mite',
    metres: 116,
    role: 'Yard tug',
    description: 'A forward clamp holds the pressure tank as the tug steers it around the service loop.',
  },
} as const;

// Presentation time, independent of flight time and the player's ledger.
export function shiftAt(seconds: number) {
  const t = ((seconds % shiftSeconds) + shiftSeconds) % shiftSeconds;
  const ease = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const turn = (TAU * t) / shiftSeconds;
  const sweep = 3 * turn;
  const cutterPower = Math.max(0, Math.min(1, Math.sin(sweep - 0.64) * 4));
  const cutterX = 104 + 11 * Math.sin(sweep - 0.64);
  // Braking at each end leaves time to exchange a bin. The tug follows a
  // separate ellipse above the outboard pipework.
  const travel = ease(0, 7.6) - ease(19.4, 27);
  const align = ease(7.6, 10) - ease(17, 19.4);
  const hook = ease(10, 10.5) - ease(17, 17.5);
  const lift = ease(10.5, 12) - ease(15.5, 17);
  const transfer = ease(12, 13.4) - ease(14.1, 15.5);
  const cargo =
    t < 7.6
      ? 'Inbound'
      : t < 10
        ? 'Aligning'
        : t < 12
          ? 'Lifting bin'
          : t < 15.5
            ? 'Bin exchange'
            : t < 17
              ? 'Latching'
              : t < 27
                ? 'Outbound'
                : 'Loading';
  return { t, turn, cutterPower, cutterX, cargo, travel, align, hook, lift, transfer };
}
