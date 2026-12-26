import { describe, expect, it } from 'vitest';

import { ARMS, DISC_SCALE_KPC, MILKY_WAY, WARP, armById } from '../../data/galaxy-arms';
import { DEG } from './constants';
import { raDecToEcliptic } from './frames';
import {
  type DiscLight,
  DiscModel,
  armMeasured,
  armPath,
  armPitch,
  armRadius,
  armWidth,
  eclipticToGalactic,
  fromDisc,
  galacticLonLat,
  galacticToEcliptic,
  CORE,
  HALO,
  HEIGHTS,
  coreHeight,
  coreLight,
  flareAt,
  packDisc,
  rasterise,
  scatterStars,
  toDisc,
  toLonLat,
  warpHeight,
} from './galaxy';

const arm = (id: string) => armById(id)!;
const angle = (a: number[], b: number[]) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / DEG;

describe('galactic frame', () => {
  it('puts the galactic centre and pole where the IAU frame defines them', () => {
    expect(angle(galacticToEcliptic([1, 0, 0]), raDecToEcliptic(266.40499, -28.93617))).toBeLessThan(1e-4);
    expect(angle(galacticToEcliptic([0, 0, 1]), raDecToEcliptic(192.85948, 27.12825))).toBeLessThan(1e-4);
  });

  it('tilts the galactic plane 60.2° to the ecliptic', () => {
    const pole = galacticToEcliptic([0, 0, 1]);
    expect(Math.acos(pole[2]) / DEG).toBeCloseTo(60.19, 1);
  });

  it('round-trips between the two frames', () => {
    const v = galacticLonLat(209.01, -19.38, 414);
    const back = eclipticToGalactic(galacticToEcliptic(v));
    for (let c = 0; c < 3; c++) expect(back[c]).toBeCloseTo(v[c], 9);
    const { l, b, distance } = toLonLat(back);
    expect(l).toBeCloseTo(209.01, 8);
    expect(b).toBeCloseTo(-19.38, 8);
    expect(distance).toBeCloseTo(414, 8);
  });

  it('measures the disc from the Sun', () => {
    // The midplane passes 20.8 pc under the Sun.
    expect(Math.hypot(...fromDisc(MILKY_WAY, MILKY_WAY.r0Kpc, 0))).toBeCloseTo(MILKY_WAY.sunHeightPc, 9);
    expect(toDisc(MILKY_WAY, [0, 0, 0]).z).toBeCloseTo(MILKY_WAY.sunHeightPc, 9);
    expect(Math.hypot(...fromDisc(MILKY_WAY, 0, 0))).toBeCloseTo(8150, 0);
    // A point ahead of the Sun in the disc's rotation lies toward l = 90°.
    expect(toLonLat(fromDisc(MILKY_WAY, 8.15, 10, MILKY_WAY.sunHeightPc)).l).toBeGreaterThan(80);
    const there = toDisc(MILKY_WAY, fromDisc(MILKY_WAY, 11.3, -74, 120));
    expect(there.r).toBeCloseTo(11.3, 5);
    expect(there.beta).toBeCloseTo(-74, 4);
    expect(there.z).toBeCloseTo(120, 3);
  });
});

describe('the disc’s own frame', () => {
  it('centres the disc on Sagittarius A*, which is not quite at l = 0, b = 0', () => {
    const centre = toLonLat(fromDisc(MILKY_WAY, 0, 0));
    expect(centre.l).toBeCloseTo(359.9442, 6);
    expect(centre.b).toBeCloseTo(-0.0462, 6);
    const hole = toDisc(MILKY_WAY, galacticLonLat(359.9442, -0.0462, 8150));
    expect(hole.r * 1000).toBeLessThan(0.1);
    expect(Math.abs(hole.z)).toBeLessThan(0.1);
  });

  it('leans a tenth of a degree from the galactic plane to do it', () => {
    const [x, y, z] = fromDisc(MILKY_WAY, 8.15, 0, MILKY_WAY.sunHeightPc + 1);
    // One parsec straight up from the Sun, by the disc's reckoning.
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 9);
    expect(Math.acos(z) / DEG).toBeCloseTo(0.1, 2);
    expect(x).toBeLessThan(0);
  });

  it('lies parallel to the galactic plane when no centre is given', () => {
    const flat = { ...MILKY_WAY, centre: undefined };
    expect(fromDisc(flat, flat.r0Kpc, 0)).toEqual([0, 0, -flat.sunHeightPc]);
    expect(fromDisc(flat, 0, 0)).toEqual([8150, 0, -flat.sunHeightPc]);
  });
});

describe('spiral arms', () => {
  it('lists every arm from its inner end outward', () => {
    for (const a of ARMS) {
      for (let k = 1; k < a.nodes.length; k++) expect(a.nodes[k].beta, a.id).toBeLessThan(a.nodes[k - 1].beta);
      expect(armRadius(a, a.nodes[0].beta + 1)).toBeNull();
      for (const label of a.labels) expect(armRadius(a, label.beta), `${a.id} ${label.text}`).not.toBeNull();
    }
  });

  it('follows the published kinked spirals', () => {
    // ln(R/R_kink) = −(β − β_kink)·tan ψ, Reid et al. 2019 table 2.
    const reid = (rKink: number, betaKink: number, pitch: number, beta: number) =>
      rKink * Math.exp(-(beta - betaKink) * DEG * Math.tan(pitch * DEG));
    expect(armRadius(arm('local'), 0)).toBeCloseTo(reid(8.26, 9, 11.4, 0), 6);
    expect(armRadius(arm('local'), 30)).toBeCloseTo(reid(8.26, 9, 11.4, 30), 6);
    expect(armRadius(arm('perseus'), -10)).toBeCloseTo(reid(8.87, 40, 10.3, -10), 6);
    expect(armRadius(arm('perseus'), 90)).toBeCloseTo(reid(8.87, 40, 8.7, 90), 6);
    expect(armRadius(arm('sagittarius-carina'), 10)).toBeCloseTo(reid(6.04, 24, 17.1, 10), 6);
    expect(armRadius(arm('scutum-centaurus'), 60)).toBeCloseTo(reid(4.91, 23, 12.1, 60), 6);
    // The Outer arm is the Norma arm one turn on.
    expect(armRadius(arm('norma-outer'), 18 - 360)).toBeCloseTo(12.24, 6);
    expect(armPitch(arm('local'), 0)).toBeCloseTo(11.4, 6);
    expect(armPitch(arm('sagittarius-carina'), 60)).toBeCloseTo(1.0, 6);
  });

  it('knows which stretches were measured', () => {
    expect(armMeasured(arm('local'), 0)).toBe(true);
    expect(armMeasured(arm('local'), -20)).toBe(false);
    expect(armMeasured(arm('norma-outer'), -100)).toBe(false);
    expect(armMeasured(arm('norma-outer'), -330)).toBe(true);
    expect(armMeasured(arm('scutum-centaurus'), -120)).toBe(false);
    expect(armMeasured(arm('far-3kpc'), 180)).toBe(false);
  });

  it('places the Sun at the inner edge of the Orion Arm, between Sagittarius and Perseus', () => {
    const local = armRadius(arm('local'), 0)!;
    expect(local - MILKY_WAY.r0Kpc).toBeGreaterThan(0.3);
    expect(local - MILKY_WAY.r0Kpc).toBeLessThan(1.5 * armWidth(local));
    expect(MILKY_WAY.r0Kpc - armRadius(arm('sagittarius-carina'), 0)!).toBeCloseTo(1.28, 1);
    expect(armRadius(arm('perseus'), 0)! - MILKY_WAY.r0Kpc).toBeCloseTo(1.92, 1);
  });

  it('never lets two arms cross', () => {
    // Inner to outer along any ray from the centre, the order of the long arms never changes.
    const order = ['norma-outer', 'scutum-centaurus', 'sagittarius-carina', 'perseus'];
    for (let beta = -175; beta <= 180; beta += 5) {
      const crossings: { r: number; turn: number; rank: number }[] = [];
      order.forEach((id, rank) => {
        for (let turn = -2; turn <= 1; turn++) {
          const r = armRadius(arm(id), beta + 360 * turn);
          if (r !== null) crossings.push({ r, turn, rank });
        }
      });
      crossings.sort((a, b) => a.r - b.r);
      // Going outward each arm must come round in turn: an arm on a later wind lies outside every arm on an earlier one.
      for (let k = 1; k < crossings.length; k++) {
        const inner = crossings[k - 1];
        const outer = crossings[k];
        expect(outer.r - inner.r, `β ${beta}`).toBeGreaterThan(0.25);
        if (inner.rank === outer.rank) expect(outer.turn).toBeLessThan(inner.turn);
      }
    }
  });

  it('meets the sky where the arms are seen end-on', () => {
    // The longitude at which a sight line from the Sun runs along an arm in the fourth quadrant.
    const tangent = (id: string, from: number, to: number) => {
      let least = 360;
      for (let beta = from; beta >= to; beta -= 0.25) {
        const { l } = toLonLat(fromDisc(MILKY_WAY, armRadius(arm(id), beta)!, beta));
        if (l > 180) least = Math.min(least, l);
      }
      return least;
    };
    expect(Math.abs(tangent('sagittarius-carina', 0, -90) - 285.6)).toBeLessThan(4);
    expect(Math.abs(tangent('scutum-centaurus', 0, -90) - 306.1)).toBeLessThan(4);
    expect(Math.abs(tangent('norma-outer', 0, -100) - 327.5)).toBeLessThan(2);
  });

  it('passes through the one parallax from beyond the centre', () => {
    const seen = toLonLat(
      fromDisc(MILKY_WAY, armRadius(arm('scutum-centaurus'), -192.4)!, -192.4, MILKY_WAY.sunHeightPc),
    );
    expect(seen.l).toBeCloseTo(7.47, 0);
    expect(seen.distance / 1000).toBeCloseTo(20.4, 0);
  });

  it('samples a centreline through every node', () => {
    const path = armPath(arm('local'), MILKY_WAY, 2);
    expect(path.beta[0]).toBe(46);
    expect(path.beta.at(-1)).toBe(-32);
    expect([...path.beta]).toContain(9);
    // Measured between β = 34° and −8°, and not beyond.
    const flags = [...path.beta].map((beta, k) => [beta, path.measured[k]]);
    expect(flags.filter(([beta]) => beta <= 34 && beta > -8).every(([, m]) => m === 1)).toBe(true);
    expect(flags.filter(([beta]) => beta > 34 || beta <= -8).every(([, m]) => m === 0)).toBe(true);
    expect(path.width[3]).toBeGreaterThan(250);
  });
});

describe('disc model', () => {
  const model = new DiscModel(MILKY_WAY, ARMS, DISC_SCALE_KPC);
  const light = (r: number, beta: number): DiscLight => {
    const out = { old: 0, young: 0, nebulae: 0, dust: 0, core: 0 };
    return { ...model.sample(r * Math.cos(beta * DEG), r * Math.sin(beta * DEG), out) };
  };
  /** Young light averaged along a stretch of arc, to see past the clumps. */
  const young = (at: (beta: number) => number, from: number, to: number) => {
    let sum = 0;
    for (let beta = from; beta <= to; beta += 0.5) sum += light(at(beta), beta).young;
    return sum;
  };

  it('gathers young stars on the arms', () => {
    const perseus = arm('perseus');
    const outer = arm('norma-outer');
    const on = young((beta) => armRadius(perseus, beta)!, 0, 30);
    // Half way out to the Outer arm, a kiloparsec from either.
    const between = young((beta) => (armRadius(perseus, beta)! + armRadius(outer, beta - 360)!) / 2, 0, 30);
    expect(on).toBeGreaterThan(between * 8);
  });

  it('lays the bar at its angle, near end ahead of the Sun', () => {
    const along = light(3, MILKY_WAY.barAngleDeg).old;
    const across = light(3, MILKY_WAY.barAngleDeg + 90).old;
    expect(along).toBeGreaterThan(across * 2);
    expect(light(3, MILKY_WAY.barAngleDeg + 180).old).toBeCloseTo(along, 1);
    expect(light(0.2, 0).core).toBeGreaterThan(0.8);
    expect(light(11, 100).core).toBeLessThan(0.01);
  });

  it('fades out at the edge of the disc', () => {
    expect(light(22, 40).old).toBeLessThan(1e-9);
    expect(light(8.15, 0).old).toBeGreaterThan(light(14, 0).old * 3);
  });

  it('warps up toward l = 90° and down toward 270°, beyond the Sun only', () => {
    expect(warpHeight(WARP, MILKY_WAY.r0Kpc, 90)).toBe(0);
    expect(warpHeight(WARP, 16, 107.4)).toBeCloseTo(1.0, 1);
    expect(warpHeight(WARP, 16, -72.6)).toBeCloseTo(-1.0, 1);
    expect(toLonLat(fromDisc(MILKY_WAY, 14, 60)).l).toBeLessThan(180);
  });

  const grid = rasterise(model, 96, 20);

  it('packs the disc into four channels, leaving the bar and bulge to be worked out', () => {
    const map = packDisc(grid);
    expect(map.data.length).toBe(96 * 96 * 4);
    const cell = (i: number, j: number, c: number) => (map.data[(j * 96 + i) * 4 + c] / 255) ** 2 * map.scale[c];
    // The corner lies beyond the disc's edge.
    expect(cell(1, 1, 0)).toBe(0);
    // Old disc stars thin out with distance from the centre, and nothing here is brighter than the scale says.
    expect(cell(54, 48, 0)).toBeGreaterThan(cell(84, 48, 0) * 2);
    expect(Math.max(...map.data)).toBe(255);
    // At the very centre nearly all the old light is the bulge's, which the map leaves out.
    const centre = (48 * 96 + 48) * 4;
    expect(grid.core[48 * 96 + 48]).toBeGreaterThan(0.8);
    expect(cell(48, 48, 0)).toBeLessThan(grid.old[centre / 4] * 0.2);
  });

  it('stands the bulge up in two lobes along the bar, and keeps the bar beyond them thin', () => {
    expect(coreHeight(0)).toBeCloseTo(HEIGHTS.core.centre);
    expect(coreHeight(1.3)).toBeCloseTo(HEIGHTS.core.lobe);
    expect(coreHeight(-1.3)).toBe(coreHeight(1.3));
    expect(coreHeight(4)).toBeCloseTo(HEIGHTS.core.bar);
    // Seen from above, the bar ends where the frame says it does.
    expect(coreLight(MILKY_WAY.barHalfLengthKpc * 1.1, 0, MILKY_WAY.barHalfLengthKpc)).toBeLessThan(1e-3);
    expect(coreLight(0, 0, MILKY_WAY.barHalfLengthKpc)).toBeCloseTo(CORE.bar.light + CORE.bulge.light);
    expect(flareAt(MILKY_WAY.r0Kpc)).toBe(1);
    expect(flareAt(20)).toBeCloseTo(1.5);
  });

  it('scatters the same stars every time, inside the disc', () => {
    const options = { old: 4000, young: 2500, nebulae: 200, seed: 11, warp: WARP };
    const a = scatterStars(grid, MILKY_WAY, options);
    const b = scatterStars(grid, MILKY_WAY, options);
    expect(a.count).toBe(6700);
    expect(a.positions).toEqual(b.positions);
    let far = 0;
    let high = 0;
    for (let k = 0; k < a.count; k++) {
      const place = toDisc(MILKY_WAY, a.positions.subarray(k * 3, k * 3 + 3));
      far = Math.max(far, place.r);
      if (Math.abs(place.z) > 3000) high++;
      expect(a.sizes[k]).toBeGreaterThan(0);
    }
    expect(far).toBeLessThan(21);
    // A disc, not a ball: hardly anything stands three kiloparsecs out of the plane.
    expect(high).toBeLessThan(a.count * 0.01);
  });

  it('gives the Galaxy its thickness: a bulge above the disc, a thick disc, and a halo round both', () => {
    const disc = scatterStars(grid, MILKY_WAY, { old: 20_000, young: 0, nebulae: 0, seed: 5 });
    const rms = (from: number, to: number) => {
      let sum = 0;
      let count = 0;
      for (let k = 0; k < disc.count; k++) {
        const place = toDisc(MILKY_WAY, disc.positions.subarray(k * 3, k * 3 + 3));
        if (place.r < from || place.r >= to) continue;
        sum += place.z * place.z;
        count++;
      }
      return Math.sqrt(sum / count);
    };
    // sech² with a scale of 300 pc spreads to 272 pc; one star in eight from the thick disc makes it about 390.
    expect(rms(6, 10)).toBeGreaterThan(330);
    expect(rms(6, 10)).toBeLessThan(450);
    // The bulge's lobes stand taller than the disc beside them.
    expect(rms(0.8, 1.8)).toBeGreaterThan(rms(6, 10));

    const halo = scatterStars(grid, MILKY_WAY, { old: 0, young: 0, nebulae: 0, halo: 3000, seed: 5 });
    expect(halo.count).toBe(3000);
    let high = 0;
    let far = 0;
    let squash = 0;
    for (let k = 0; k < halo.count; k++) {
      const place = toDisc(MILKY_WAY, halo.positions.subarray(k * 3, k * 3 + 3));
      if (Math.abs(place.z) > 3000) high++;
      far = Math.max(far, Math.hypot(place.r * 1000, place.z / HALO.flattening));
      squash += Math.abs(place.z) / 1000 / Math.hypot(place.r, place.z / 1000);
    }
    // A swarm, not a disc: a good third of it stands more than three kiloparsecs off the plane.
    expect(high).toBeGreaterThan(halo.count * 0.3);
    expect(far).toBeLessThan(HALO.toKpc * 1000 * 1.001);
    // A round swarm would average 0.5 here; this one is flattened toward the plane.
    expect(squash / halo.count).toBeLessThan(0.45);
  });

  it('can keep to the Sun’s neighbourhood', () => {
    const near = rasterise(model, 64, 4, [MILKY_WAY.r0Kpc, 0]);
    const stars = scatterStars(near, MILKY_WAY, { old: 500, young: 500, nebulae: 0, seed: 3, withinKpc: 3.5 });
    for (let k = 0; k < stars.count; k++) {
      expect(Math.hypot(stars.positions[k * 3], stars.positions[k * 3 + 1])).toBeLessThan(3600);
    }
  });
});
