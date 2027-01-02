import type { PlotLayer } from '../types';
import { font, ink } from '../theme';
import { ring } from './floor';

// The weapon in hand, and our own rounds on the way. The rings say from how far
// it tells against the contact that is marked. A round has a line to what it
// was sent after, and the seconds it still needs.
export const weapons: PlotLayer = {
  name: 'weapons',
  paint(scene) {
    const { ctx, frame, air, weapon, marked, taken } = scene;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(11);
    const label = (text: string, x: number, y: number, color: string) => {
      const w = ctx.measureText(text).width + 10;
      if (taken.some((b) => x - w / 2 < b.x + b.w && x + w / 2 > b.x && Math.abs(y - b.y - b.h / 2) < 16)) return;
      ctx.fillStyle = ink.plate;
      ctx.fillRect(x - w / 2, y - 8, w, 16);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      taken.push({ x: x - w / 2, y: y - 8, w, h: 16 });
    };
    weapon?.rings.forEach(({ metres, name }, i) => {
      const size = metres * frame.pixels;
      if (size < 14 || size > 4000) return;
      const color = i ? ink.round : ink.ourRound;
      ring(scene, metres, weapon.at);
      ctx.fillStyle = color + '0d';
      ctx.fill();
      ctx.strokeStyle = color + (i ? '90' : 'c8');
      ctx.lineWidth = i ? 1 : 1.5;
      ctx.stroke();
      // On the side that faces the viewer, so that it does not sit on the label of the guns.
      const { yaw } = scene.view;
      const [x, y, z] = weapon.at;
      const p = frame.project([x - metres * Math.sin(yaw), y - metres * Math.cos(yaw), z]);
      label(name, p.x, p.y, color);
    });
    for (const round of air.tracks) {
      if (!round.shot || round.shot.lured) continue;
      const from = frame.project(round.at);
      const prey = air.tracks.find((t) => t.id === round.target);
      if (prey) {
        const to = frame.project(prey.at);
        ctx.strokeStyle = ink.ourRound + (prey.id === marked?.id ? 'd0' : '60');
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      label(Math.ceil(round.shot.due) + ' s', from.x, from.y + 17, ink.ourRound);
    }
  },
};
