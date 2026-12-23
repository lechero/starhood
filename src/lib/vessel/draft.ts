import { berthId, orbitLimits, type Order, type Plan } from './orders';

// The order a commander is composing at a Helm, before it is given. The
// fleet chart draws it, so the plan can be judged against the whole orbit.
export type DraftPlan = { hull: string; plan: Plan };
let draft: DraftPlan | undefined;

export const draftPlan = () => draft;
export function showDraft(next?: DraftPlan) {
  draft = next;
}

// What the commander pointed at on the fleet chart: a contact by its chart
// key, and the orbit through the point in ring radii.
export type ChartAim = { id?: string; radius?: number };

// The order a chart aim asks of the hull in hand. A ship or a station of
// the ring is one to meet. Open space is an orbit to hold, kept inside the
// limits the book flies. `known` says whether the book can meet that id.
export function aimedOrder(
  aim: ChartAim,
  hull: string,
  known: (id: string) => boolean,
): Order | undefined {
  const [kind, , slot] = aim.id?.split('/') ?? [];
  const target =
    kind === 'fleet' ? aim.id!.slice(6) : kind === 'station' && /^\d+$/.test(slot ?? '') ? berthId(Number(slot)) : undefined;
  if (target && target !== hull && known(target)) return { kind: 'rendezvous', target };
  if (aim.radius === undefined || !Number.isFinite(aim.radius)) return;
  return { kind: 'orbit', radius: Math.min(orbitLimits.max, Math.max(orbitLimits.min, aim.radius)) };
}
