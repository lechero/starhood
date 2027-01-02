import { approachMetres, enclosed, merchantArms, type Arm, type Berth, type DockAssignments } from '../lib/flight/ship-docking';
import { beltSite } from '../lib/flight/ship-belt';
import { metresPerUnit } from './aurora/profile';
import { facilityKey, hasModule } from './facilities';
import type { Port } from './ship-ports';

export const armSpacing = 440;
export const workboatMetresPerUnit = 4.65;
const contact = 21;
// Each pair shares a transfer mast. The outside arms only fit small ships.
export const armContacts: Record<Arm, [number, number, number]> = {
  'arm-a': [0, contact, 0],
  'arm-b': [0, contact, -armSpacing],
  'arm-c': [225, 63, 76],
  'arm-d': [225, 63, 76 - armSpacing],
};
export const axial = (y: number, scale: number) => contact + (y - contact) * scale;

/** The large stations of the balance points: see lagrange-works.ts. */
const lagrangeWorks = ['detector', 'radiators', 'packhouse', 'forecourt', 'rows', 'cutters'] as const;
/** The ports beyond the belt: see far-stations.ts. */
const farWorks = ['iceroof', 'ferry', 'pumps', 'longslip', 'lamp'] as const;
export function stationScale(port: Port) {
  if (hasModule(port, 'slips') || hasModule(port, 'frame') || hasModule(port, 'torus')) return 5.6;
  if (hasModule(port, 'moorings') || hasModule(port, 'shield') || lagrangeWorks.some((part) => hasModule(port, part)))
    return 5.15;
  if (hasModule(port, 'cradle') || farWorks.some((part) => hasModule(port, part))) return 5.15;
  if (hasModule(port, 'wheel') || hasModule(port, 'containers')) return workboatMetresPerUnit;
  return 3.85;
}

// The extra service sites on an orbital map have no transfer solution.
export function canReserve(port: Port) {
  if (port.slot === null) return port.id === 'earth';
  const claim = beltSite(port.id);
  if (claim) return port.slot === claim.slot;
  return Number.isInteger(port.slot) && port.slot >= 0 && port.slot < 8;
}

const arms = ['arm-a', 'arm-b'] as const;
const shipyard = [...arms, 'slip-1', 'slip-2'] as const;
const drydock = [...arms, 'cradle'] as const;
const lone = ['arm-a'] as const;
const merchantYard = [...merchantArms, 'slip-1', 'slip-2'] as const;
const merchantDock = [...merchantArms, 'cradle'] as const;
export function dockingOptions(port: Port, merchant = false): readonly Berth[] {
  // A survey buoy has one probe.
  if (hasModule(port, 'beacon')) return lone;
  if (hasModule(port, 'slips')) return merchant ? merchantYard : shipyard;
  if (hasModule(port, 'cradle')) return merchant ? merchantDock : drydock;
  return merchant ? merchantArms : arms;
}

export function assignedDock(port: Port, docks?: DockAssignments, merchant = false): Berth {
  const saved = docks?.[facilityKey(port)];
  return saved && dockingOptions(port, merchant).includes(saved) ? saved : 'arm-a';
}

// Ship centre in station metres. The side couplers meet the port rail.
// Inside a yard Aurora backs down the open lane with her bow facing out.
// A smaller hull lies closer to the arm: `halfBeam` is hers, in metres.
export function dockPose(port: Port, berth: Berth, halfBeam = 22 * metresPerUnit) {
  const scale = stationScale(port);
  if (berth === 'cradle') return { x: 0, y: axial(527, scale), z: 0, angle: Math.PI / 2 };
  if (berth === 'slip-1' || berth === 'slip-2')
    return { x: (berth === 'slip-1' ? -124 : 124) * scale, y: axial(480, scale), z: 6 * scale, angle: Math.PI / 2 };
  const [x, y, z] = armContacts[berth];
  return { x, y: y - halfBeam, z, angle: 0 };
}

export function stationReference(port: Port) {
  return dockPose(port, dockingOptions(port).findLast(enclosed) ?? 'arm-a');
}

export function approachDistance(berth: Berth, progress: number) {
  // Mirror the final constant-acceleration braking arc in the inspector.
  return approachMetres(berth) * (1 - progress) ** 2;
}

export function approachPose(port: Port, berth: Berth, progress: number) {
  const pose = dockPose(port, berth);
  pose.y += (enclosed(berth) ? 1 : -1) * approachDistance(berth, progress);
  return pose;
}

// Keep the entire terminal approach at hull scale before compressing
// distant objects into the renderer's finite depth range.
export function stationPerspective(metres: number) {
  const excess = Math.max(0, metres - 4000);
  const scale = 1 / (1 + excess / 10000);
  return { scale, gap: Math.min(metres, 4000) + excess * scale };
}
