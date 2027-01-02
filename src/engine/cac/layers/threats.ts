import type { Vec3 } from '../../../lib/astro/kepler';
import { clock } from '../../vessel-battle';
import type { AirGroup, PlotLayer, PlotScene } from '../types';
import { ink, shade } from '../theme';
import { line3 } from './floor';

/** A salvo in the air: its rounds with the first to arrive in front, whom it
 * is after, and the seconds it has left. */
export function salvoOf(air: PlotScene['air'], group: Pick<AirGroup, 'members'>) {
  const rounds = [...group.members].sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.range - b.range);
  const [first] = rounds;
  const prey = first.target === air.carrier.id ? undefined : air.tracks.find((t) => t.id === first.target);
  const at: Vec3 | undefined = first.target === air.carrier.id ? [0, 0, 0] : prey?.at;
  return { rounds, first, at, due: first.due, lost: rounds.every((t) => t.lost) };
}
/** Our own rounds are in no group on the picture, for nobody shoots at them. Here they fly in salvos too. */
export function ourSalvos(air: PlotScene['air']) {
  const sets = new Map<string, AirGroup['members']>();
  for (const t of air.tracks) {
    if (!t.friendly || t.flight || t.target === undefined) continue;
    if (t.kind !== 'Missile' && t.kind !== 'Torpedo' && t.kind !== 'Drone' && t.kind !== 'Slug') continue;
    const key = t.kind + t.target;
    const list = sets.get(key);
    if (list) list.push(t);
    else sets.set(key, [t]);
  }
  return [...sets].map(([key, members]) => ({ key: 'O' + key, members }));
}
export const countdown = (due: number) => (due < 60 ? due.toFixed(due < 10 ? 1 : 0) + ' s' : clock(due));

// Where each salvo is going. The dashes run to the one it is after, and run
// faster the less time is left. A ring closes about her in the last half minute.
export const threats: PlotLayer = {
  name: 'threats',
  paint(scene) {
    const { ctx, frame, air, marked, now, still } = scene;
    const line = (salvo: ReturnType<typeof salvoOf>, hostile: boolean) => {
      const { rounds, first, at, due, lost } = salvo;
      const color = lost ? ink.lost : hostile ? ink.round : ink.ourRound;
      const hot = rounds.some((t) => t.id === marked?.id);
      // Those that follow hang on one thin string.
      if (rounds.length > 1) {
        const last = rounds.at(-1)!;
        ctx.strokeStyle = shade(color, hostile ? 0.28 : 0.16);
        ctx.lineWidth = 1;
        line3(scene, [last.at, first.at], 16);
        ctx.stroke();
      }
      if (!at || lost) return;
      const near = due === undefined ? 0 : Math.max(0, Math.min(1, 1 - due / 120));
      ctx.strokeStyle = shade(color, hostile ? 0.45 + 0.5 * near : 0.22 + 0.3 * near);
      ctx.lineWidth = (hostile ? 1.25 : 1) + near + Number(hot);
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = still ? 0 : -now * (24 + 130 * near * near);
      line3(scene, [first.at, at], 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      if (!hostile || due === undefined || due > 30) return;
      const p = scene.spots.get(first.target!) ?? frame.project(at);
      const size = 20 + 1.6 * due;
      ctx.strokeStyle = shade(color, 0.95 - due / 50);
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, a - 0.45, a + 0.45);
        ctx.stroke();
      }
    };
    for (const { members } of ourSalvos(air)) line(salvoOf(air, { members }), false);
    for (const group of air.groups) if (group.kind === 'Ordnance') line(salvoOf(air, group), true);
  },
};
