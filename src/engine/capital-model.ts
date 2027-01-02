import {
  AdditiveBlending,
  Box3,
  Group,
  Mesh,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  type BufferGeometry,
  type Texture,
  type Material,
} from 'three';
import { plumeMaterial } from './ship-effects';
import { TAU } from '../lib/astro/constants';
import { auroraMaterial } from './aurora/mesh';
import { explorerGeometry } from './aurora/fittings';
import { metresPerUnit } from './aurora/shell';
import { armCount, platformArm, platformCore } from './capital-hulls';
import {
  modelMetres,
  isCanon,
  isCraft,
  isFighter,
  craft,
  type Capital,
  type Hull,
  type Detail,
  type FieldTest,
  type Craft,
} from './capitals';
import { makePetrel } from './aurora/petrel';
import { petrelMetres } from './aurora/airframes';
import { bayPose } from './craft/bays/poses';
import { bayRig, type BayShow } from './craft/bays/rig';
import { watches } from './craft/bays/timeline';
import { craftGeometry } from './craft/hulls';
import { craftPlans, isCraftId, ofCraft, type CraftId } from './craft/plans';
import { karuzara } from './karuzara';
import { canonFleet, type CanonHull } from './canon-fleet';
import { simurghGeometry } from './carrier/hull';
import { drives as simurghDrives, lips as simurghLips, metres as simurghMetres } from './carrier/ship';
import type { Changes } from '../lib/fitting/locker';
import { wornParts } from './fitting/worn';
import { fleetRange } from './fleet-range';
import { frigateGeometry } from './frigates';
import { canonGeometry } from './canon-hulls';
import { isArmed } from './fleet-arsenal';
import { kitMaterial } from './station-kit';
import { jungFighterGeometry } from './jung-fighter';
import {
  isJung,
  isJungArmed,
  isJungCraft,
  isJungShip,
  jungCraft,
  jungFleet,
  jungMetres,
  jungShips,
  jungSmall,
} from './jung-fleet';
import { jungGeometry, jungMuzzles } from './jung/hulls';
import { seiikiGeometry } from './seiiki';
import { merchantPlans } from './uncharted/merchant-plans';
import { merchantGeometry } from './uncharted/merchant-ships';

// The row and its camera were laid out for 39 m to 400 units.
export const lineupMetresPerUnit = 39 / 400;

export function aircraft(hull: Craft) {
  const geometry =
    hull === 'jung'
      ? jungFighterGeometry()
      : hull === 'seiiki'
        ? seiikiGeometry()
        : isJungCraft(hull)
          ? jungGeometry(hull)
          : craftGeometry(hull);
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const scale = 400 / (bounds.max.x - bounds.min.x);
  geometry.userData.displayScale = scale;
  return geometry.scale(scale, scale, scale);
}

export function hullGeometry(hull: Hull) {
  if (isCraft(hull)) return aircraft(hull);
  if (isJungShip(hull)) return jungGeometry(hull);
  switch (hull) {
    case 'karuzara':
      return undefined; // the rock is already a composite model
    case 'ton-emora':
      return platformCore();
    case 'vigil':
    case 'wayfarer':
      return frigateGeometry(hull);
    case 'simurgh':
      return simurghGeometry();
    default:
      return canonGeometry(hull);
  }
}

// Drive halos for the hulls built from concept sheets: y, z and size.
const plumes: Record<CanonHull, number[][]> = {
  defender: [
    [13.6, 14.4, 46],
    [31.2, 10.4, 33],
  ],
  intrepid: [
    [13.6, 17.6, 46],
    [31.2, 13.6, 33],
  ],
  cruiser: [
    [9.6, 8.8, 30],
    [25.6, 8.8, 25],
  ],
  scout: [
    [44.8, 28.8, 44],
    [44.8, -22.4, 32],
  ],
  avendahl: [
    [15, 4, 50],
    [40, -4, 42],
  ],
  battleship: [
    [17, 15, 44],
    [13, -13, 34],
  ],
  'ev-01': [
    [4.8, -8.8, 22],
    [14.4, -8.8, 22],
  ],
};
// Some sterns overhang their drives, so the halos sit further forward.
const nozzles: Partial<Record<Hull, number>> = { intrepid: -187.4, avendahl: -186, battleship: -192, 'ev-01': -197.6 };

// Hulls span about 400 modeling units. The display scales
// the whole group to fit, preserving the scale of the reference ship.
export function makeCapital(
  ship: Capital,
  dot: Texture,
  /** Makes the paint for a hull of so many meters, with so many modeling units to one. */
  paint: (metres: number, unit: number) => Material = () => auroraMaterial(),
  /** The same for the rooms behind her bay doors, and what is in them. */
  lining: (metres: number, unit: number) => Material = () => auroraMaterial(),
) {
  const base = ship.hull === 'karuzara' ? karuzara() : undefined;
  const root = base?.root ?? new Group();
  root.name = ship.name;
  const platform = ship.hull === 'ton-emora';
  const frigate = !ship.merchant && (ship.hull === 'vigil' || ship.hull === 'wayfarer');
  const geometry = ship.merchant ? merchantGeometry(ship.merchant) : hullGeometry(ship.hull);
  const arm = platform ? platformArm() : undefined;
  // Scale from the actual mesh bounds, excluding the drive halos.
  const extent = arm ?? geometry;
  extent?.computeBoundingBox();
  const bounds = extent?.boundingBox;
  const metresPerModelUnit = ship.span / (!bounds ? 400 : arm ? 2 * bounds.max.x : bounds.max.x - bounds.min.x);
  const skin = paint(ship.span, 1 / metresPerModelUnit);
  // The frigates are kit-built, with window bands the hull material cannot light.
  const body = geometry ? new Mesh(geometry, frigate ? kitMaterial(3, 0.55) : skin) : undefined;
  if (body) {
    body.name = ship.kind;
    root.add(body);
  }
  const jung = isJungShip(ship.hull) ? jungFleet[ship.hull] : undefined;
  const glow = new SpriteMaterial({
    map: dot,
    color: platform || jung ? 0xff5420 : 0x5bddff,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  // A transfer can light the drives at the actual nozzle lips of each
  // class. Chart markers and ships in the registry never allocate plumes.
  let exhaust: { group: Group; shader: ReturnType<typeof plumeMaterial> } | undefined;
  function light(parent: Mesh, x: number, y: number, z: number, r: number) {
    const sprite = new Sprite(glow);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(r);
    parent.add(sprite);
  }
  if (body && ship.merchant) {
    for (const [offset, z, radius] of merchantPlans[ship.merchant].drives)
      for (const side of [-1, 1]) light(body, -195, side * offset, z, radius * 2.2);
  } else if (arm && body) {
    for (let i = 0; i < armCount; i++) {
      const sector = new Mesh(arm, skin);
      sector.name = 'Battery arm ' + (i + 1);
      sector.rotation.z = (TAU * i) / armCount;
      root.add(sector);
      for (const side of [-1, 1]) light(sector, 201, side * 11, 0, 18);
    }
    for (const side of [-1, 1]) light(body, 0, 0, side * 54, 42);
  } else if (body && frigate) {
    for (const s of [-1, 1]) {
      light(body, -201, s * 19, 0, 42);
      light(body, -201, s * (ship.hull === 'vigil' ? 54 : 48), -5, 28);
    }
  } else if (body && isCanon(ship.hull)) {
    const x = nozzles[ship.hull] ?? -201;
    for (const [y, z, r] of plumes[ship.hull]) for (const s of [-1, 1]) light(body, x, s * y, z, r);
  } else if (body && ship.hull === 'simurgh') {
    const k = 1 / metresPerModelUnit;
    for (const [y, z, r] of simurghDrives) for (const s of [-1, 1]) light(body, (simurghLips - 3) * k, s * y * k, z * k, r * 3.4 * k);
  } else if (body && jung) {
    // A drive on the keel line has one halo. The others are mirrored.
    for (const [y, z, r, x = jung.lips] of jung.drives) for (const s of y ? [-1, 1] : [1]) light(body, x, s * y, z, r);
  }
  let reference: Mesh | undefined;
  let lineup: Group | undefined;
  let range: ReturnType<typeof fleetRange> | undefined;
  let worn: ReturnType<typeof wornParts> | undefined;
  // Her hull with the skin open over the bays, and the doors in the holes. Only for who looks.
  let opened: { hull: BufferGeometry; rig: ReturnType<typeof bayRig>; lining: Material } | undefined;
  const plan = !ship.merchant && isCraftId(ship.hull) ? craftPlans[ship.hull] : undefined,
    displayScale: number = geometry?.userData.displayScale ?? 1;
  function openBays(show: BayShow | undefined, reduced: boolean) {
    if (!body || !geometry || !plan?.bays.length) return;
    if (show && !opened) {
      const inside = lining(ship.span, 1 / metresPerModelUnit),
        hull = craftGeometry(ship.hull as CraftId, { openBays: true }).scale(displayScale, displayScale, displayScale);
      opened = {
        hull,
        rig: bayRig(plan, displayScale, inside, hull),
        lining: inside,
      };
      body.add(opened.rig.root);
    }
    if (!opened) return;
    body.geometry = show ? opened.hull : geometry;
    opened.rig.root.visible = !!show;
    if (show) opened.rig.update(show, reduced);
  }
  return {
    root,
    metresPerModelUnit,
    pose(detail: Detail, close: boolean, show?: BayShow): Pose {
      const bay = detail === 'Doors' && plan?.bays.find(({ id }) => id === show?.bay);
      if (bay && show) {
        const fires = watches(show.seconds);
        return opened?.rig.pose(bay.id, fires) ?? bayPose(bay, displayScale, fires);
      }
      if (!ship.merchant) return inspectionPose(ship.hull, detail, close);
      const { mount, range } = merchantPlans[ship.merchant];
      if (detail === 'Battery') return [...mount, 0.62, 0.86, range];
      if (detail === 'Bays') return [-184, 0, 0, -1.23, 1.26, 212];
      if (detail === 'Scale') return scalePose(bounds!.max.y, metresPerModelUnit);
      return [0, 0, 12, 0.63, 0.94, 585];
    },
    duty: base?.duty,
    thrust(power: number, phase: number) {
      if (!body) return;
      if (power > 0 && !exhaust) {
        const ports = body.children.filter((lamp) => lamp instanceof Sprite && lamp.material === glow);
        if (!ports.length) return;
        const group = new Group();
        const shader = plumeMaterial(true);
        const plume = new PlaneGeometry(1, 1, 1, 22);
        for (const lamp of ports) {
          const jet = new Mesh(plume, shader);
          jet.position.copy(lamp.position);
          jet.rotation.z = Math.PI / 2;
          jet.scale.setScalar(Math.min(1.6, lamp.scale.x / 25));
          jet.frustumCulled = false;
          group.add(jet);
        }
        body.add(group);
        exhaust = { group, shader };
      }
      if (!exhaust) return;
      exhaust.group.visible = power > 0;
      const { uniforms } = exhaust.shader;
      uniforms.power.value = power;
      uniforms.phase.value = phase;
      uniforms.reach.value = 94;
    },
    /** Show what a yard has fitted. A sister of the class keeps her standard fit. */
    dress(changes: Changes | undefined) {
      if (!worn && changes && body && !ship.unit) {
        worn = wornParts(ship.hull, skin);
        body.add(worn.root);
      }
      worn?.dress(changes);
    },
    update(detail: Detail, dt: number, reduced: boolean, test: FieldTest = 'idle', seconds = 0, show?: BayShow) {
      openBays(detail === 'Doors' ? show : undefined, reduced);
      if (detail === 'Weapons' && !ship.merchant && isArmed(ship.hull) && !range) {
        range = fleetRange(ship.hull, geometry?.userData.displayScale ?? 1, dot, skin);
        root.add(range.root);
      }
      range?.update(detail === 'Weapons' ? seconds : -1);
      return base?.update(detail, dt, reduced, test) ?? false;
    },
    compare(enabled: boolean) {
      if (body && isCraft(ship.hull)) {
        body.visible = !enabled;
        if (enabled && !lineup) {
          lineup = new Group();
          for (const c of craft) {
            if (!isCraft(c.hull)) continue;
            const m = new Mesh(aircraft(c.hull), skin);
            m.scale.setScalar(c.span / (400 * lineupMetresPerUnit));
            m.rotation.z = Math.PI / 2;
            m.name = c.name;
            lineup.add(m);
          }
          const petrel = makePetrel(skin);
          petrel.rig(0, 0);
          petrel.root.name = 'Petrel';
          petrel.root.rotation.z = Math.PI / 2;
          petrel.root.scale.setScalar(petrelMetres / lineupMetresPerUnit);
          lineup.add(petrel.root);
          // Pack measured wingspans at equal clearances, then centre the row.
          const box = new Box3();
          const clearance = 4 / lineupMetresPerUnit;
          let edge = 0;
          for (const craft of lineup.children) {
            box.setFromObject(craft, true);
            craft.position.x += edge - box.min.x;
            edge += box.max.x - box.min.x + clearance;
          }
          for (const craft of lineup.children) craft.position.x -= (edge - clearance) / 2;
          root.add(lineup);
        }
        if (lineup) lineup.visible = enabled;
        return;
      }
      if (enabled && !reference) {
        reference = new Mesh(explorerGeometry(), skin);
        reference.name = 'UES Aurora';
        reference.scale.setScalar(metresPerUnit / metresPerModelUnit);
        const beam = ship.merchant ? bounds?.max.y : isCanon(ship.hull)
          ? Math.max(...canonFleet[ship.hull].stations.map(([half]) => half)) * 0.4
          : (jung || ship.hull === 'simurgh') && bounds
            ? bounds.max.y
            : undefined;
        const clear = beam === undefined ? undefined : abeam(beam, metresPerModelUnit);
        reference.position.set(0, clear ?? (base ? -211 : platform ? -245 : frigate ? -317 : -151), 0);
        root.add(reference);
      }
      if (reference) reference.visible = enabled;
    },
    dispose() {
      if (opened && body && geometry) {
        body.geometry = geometry;
        opened.rig.dispose();
        opened.hull.dispose();
        opened.lining.dispose();
      }
      base?.dispose();
      worn?.dispose();
      root.removeFromParent();
      const meshes = new Set<Mesh | Sprite>();
      root.traverse((node) => {
        if (node instanceof Mesh || node instanceof Sprite) meshes.add(node);
      });
      for (const g of new Set([...meshes].filter((m) => m instanceof Mesh).map((m) => m.geometry))) g.dispose();
      for (const m of new Set([...meshes].flatMap((m) => m.material))) if (m !== skin && m !== glow) m.dispose();
      skin.dispose();
      glow.dispose();
    },
  };
}

// Park Aurora alongside with a gap that suits the larger of the two ships.
function abeam(beam: number, metres: number) {
  const other = 250 / metres;
  return -(beam + other + 0.16 * Math.max(beam, other));
}

type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
type Views = Record<Exclude<Detail, 'Section' | 'Weapons' | 'Doors'>, Pose> & { Section?: Pose; Doors?: undefined };
const fighterViews = (wide = false): Views => ({
  Hull: [0, 0, 8, 0.64, 0.85, wide ? 667 : 580],
  Battery: [55, 0, 24, 0.44, 1.02, 246],
  Bays: [-86, 0, 2, -1.02, 1.13, 392],
  Scale: [0, 0, 0, 0, 0.03, Math.max(2840, (1.3 * rowOfCraft) / lineupMetresPerUnit)],
});
// The row of all small craft in meters, with 4 m between them: their beams from their
// plans, and 92 m for the Jung craft, the Seiiki and the Petrel. The camera stands
// back for it, so that the whole row fits across a phone as well.
const rowOfCraft = craft.reduce((row, { hull }) => {
  if (!isCraftId(hull)) return row;
  const { outline, metres } = craftPlans[hull];
  return row + 4 + (metres * 2 * Math.max(...outline.filter((_, i) => i % 2))) / 100;
}, 92 + 4 * 4);
// Aurora stands abeam of the inspected ship, so the wide view is centred between the
// two and stands back far enough for the longer of them.
const jungBeam = (hull: (typeof jungShips)[number]) => {
  const { outline, hoop } = jungFleet[hull];
  return Math.max(hoop?.[1] ?? 0, ...outline.map(([half]) => half)) * 0.4;
};
function scalePose(beam: number, unit: number): Pose {
  const other = 1477 / unit;
  return [0, (abeam(beam, unit) * other) / (other + 400), 0, 0, 0.06, 1.85 * Math.max(400, other) + 60];
}
const jungViews = Object.fromEntries([
  ...jungShips.map((hull) => {
    const { battery, bays } = jungFleet[hull];
    // The camera stands further back from a broad hull.
    const stand = 600 + Math.max(0, jungBeam(hull) - 60) * 2.2;
    return [hull, { Hull: [0, 0, 5, 0.62, 0.96, stand], Battery: battery, Bays: bays, Scale: scalePose(jungBeam(hull), jungMetres[hull] / 400) }];
  }),
  ...jungCraft.map((hull) => {
    const { battery, bays } = jungSmall[hull];
    return [hull, { ...fighterViews(true), Battery: battery, Bays: bays }];
  }),
]) as Record<(typeof jungShips)[number] | (typeof jungCraft)[number], Views>;
const views: Record<Hull, Views> = {
  karuzara: {
    Hull: [-15, -16, 0, 0.49, 1.18, 685],
    Section: [-8, -10, -20, 0.21, 0.5, 662],
    Battery: [0, 0, -2, -0.29, 0.61, 49],
    Bays: [21.6, -7.65, -1.16, 0.33, 0.79, 10.6],
    Scale: [-16, -28, 0, 0, 0.035, 749],
  },
  vigil: {
    Hull: [-12, 0, 4, 0.63, 0.94, 540],
    Battery: [-54, 0, 37, 0.79, 1.17, 211],
    Bays: [-54, -76, 0, 0.33, 1.28, 123],
    Scale: [0, -185, 0, 0, 0.06, 1100],
  },
  wayfarer: {
    Hull: [-10, 0, 3, -0.56, 0.81, 560],
    Battery: [-8, 0, 13, 0.44, 1.02, 331],
    Bays: [133, -65, -1, -0.28, 1.27, 126],
    Scale: [0, -187, 0, 0, 0.06, 1210],
  },
  defender: {
    Hull: [0, 0, 0, 0.62, 0.98, 560],
    Battery: [16, 0, 30, 0.72, 0.98, 178],
    Bays: [-112, -40, 8, -2.35, 1.12, 250],
    Scale: [0, -48, 0, 0, 0.06, 760],
  },
  intrepid: {
    Hull: [0, 0, 0, 0.62, 0.96, 565],
    Battery: [16, 0, 34, 0.72, 0.98, 186],
    Bays: [6, -66, -8, -0.38, 1.24, 172],
    Scale: [0, -48, 0, 0, 0.06, 770],
  },
  cruiser: {
    Hull: [0, 0, 4, 0.66, 0.98, 548],
    Battery: [-26, 0, 30, 0.7, 0.96, 230],
    Bays: [-30, -78, 0, -0.42, 1.26, 128],
    Scale: [0, -62, 0, 0, 0.06, 820],
  },
  scout: {
    Hull: [0, 0, 8, 0.62, 0.94, 570],
    Battery: [118, 0, 22, 0.52, 0.92, 220],
    Bays: [-96, 0, 34, -2.3, 0.86, 300],
    Scale: [0, -1100, 0, 0, 0.06, 11800],
  },
  ...ofCraft(({ wide, views }) => ({ ...fighterViews(wide), ...views })),
  jung: fighterViews(true),
  // Her glazing is on the nose and her drives are in the stern.
  seiiki: { ...fighterViews(true), Battery: [128, 0, 30, 0.5, 1.0, 300], Bays: [-150, 0, 6, -2.5, 1.16, 520] },
  avendahl: {
    Hull: [0, 0, 0, 0.66, 0.96, 560],
    Battery: [104, 0, 44, 0.62, 0.94, 226],
    Bays: [62, -95, -4, -0.4, 1.26, 150],
    Scale: [0, -28, 0, 0, 0.06, 690],
  },
  battleship: {
    Hull: [0, 0, 0, 0.66, 0.98, 560],
    Battery: [104, 0, 6, 0.6, 0.9, 214],
    Bays: [176, 0, -10, 0.36, 1.32, 120],
    Scale: [0, -48, 0, 0, 0.06, 760],
  },
  'ev-01': {
    Hull: [0, 0, 0, 0.64, 0.92, 545],
    Battery: [-44, 0, 38, 0.6, 0.98, 190],
    Bays: [84, -60, 2, -0.5, 1.2, 170],
    Scale: [0, -260, 0, 0, 0.06, 1560],
  },
  simurgh: {
    Hull: [0, 0, 2, 0.66, 0.98, 640],
    Battery: [104, 0, 2, 0.62, 1.02, 150],
    Bays: [24, -52, 2, 1.04, 1.3, 150],
    Scale: scalePose(92, simurghMetres / 400),
  },
  ...jungViews,
  'ton-emora': {
    Hull: [0, 0, 0, 0.42, 0.81, 665],
    Battery: [122, -3, 15, 0.88, 1.0, 198],
    Bays: [146, -42, 1, 0.84, 1.3, 126],
    Scale: [0, -29, 0, 0, 0.07, 784],
  },
};
export function inspectionPose(hull: Hull, detail: Detail, close = false): Pose {
  if (detail === 'Weapons') {
    if (close && isJung(hull) && isJungArmed(hull)) {
      // Stand off the first muzzle, by more on the small hulls with big guns.
      const [x, y, z] = jungMuzzles(hull)[0];
      return [x - 14, -Math.abs(y), z, 0.66, 1.14, jungMetres[hull] > 500 ? 120 : 210];
    }
    if (close) {
      if (hull === 'ton-emora') return [185, 0, 0, 0.79, 1.15, 136];
      if (hull === 'avendahl') return [142, 0, 50, 0.66, 1.12, 150];
      if (hull === 'battleship') return [116, -24, 8, 0.66, 1.1, 170];
      if (hull === 'simurgh') return [112, -17, 4, 0.66, 1.12, 84];
      if (hull === 'vigil') return [118, 0, 24, 0.76, 1.23, 111];
      if (hull === 'wayfarer') return [153, -28, 33, 0.69, 1.19, 121];
      if (hull === 'defender') return [22, -32, 36, 0.66, 1.16, 84];
      if (hull === 'intrepid') return [30, -40, 40, 0.66, 1.14, 88];
      if (hull === 'cruiser') return [-20, -71, 34, 0.66, 1.14, 84];
      return (isCraftId(hull) && craftPlans[hull].views?.muzzle) || [101, -44, 8, 0.78, 1.15, 214];
    }
    if (hull === 'ton-emora') return [0, 0, -18, 0.17, 0.55, 1350];
    return [isFighter(hull) ? 124 : 84, 0, 1, -0.23, 0.86, isCraftId(hull) && craftPlans[hull].wide ? 925 : 844];
  }
  return views[hull][detail] ?? views[hull].Hull;
}
