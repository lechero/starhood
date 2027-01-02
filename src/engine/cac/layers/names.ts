import { plotDistance } from '../../vessel-battle';
import { place, type Loss, type PlotMark, type Tag } from '../layout';
import { font, ink, shade, trackInk } from '../theme';
import { mourned } from './kills';
import type { AirTrack, PlotLayer, PlotScene } from '../types';
import { readHeight } from './floor';
import { groupOf } from './groups';
import { countdown, ourSalvos, salvoOf } from './threats';

interface Label extends Tag {
  color: string;
  name: string;
  /** In plain ink, after the name. */
  figure?: string;
  /** A second line, for the one in question. */
  more?: string;
  strong?: boolean;
  /** Whom a tap on it picks. Nobody, for somebody who is lost. */
  lead?: Pick<AirTrack, 'id' | 'flight'>;
}
const big = 12,
  small = 11;
const line = 16;

/** Everything that wants a label, the one that matters most first. */
function labels(scene: PlotScene): Label[] {
  const { ctx, frame, air, marks, chosen, marked, known, units, close } = scene;
  const coarse = scene.coarse || close;
  ctx.font = font(big, 600);
  const wide = ctx.measureText('0').width;
  ctx.font = font(small);
  const thin = ctx.measureText('0').width;
  const list: (Label & { rank: number })[] = [];
  const add = (
    rank: number,
    key: string,
    at: { x: number; y: number; rx: number; ry: number },
    text: Pick<Label, 'color' | 'name' | 'figure' | 'more' | 'strong' | 'lead' | 'must'>,
  ) => {
    const top = text.name.length * wide + (text.figure ? text.figure.length * thin + 8 : 0);
    const w = Math.ceil(Math.max(top, (text.more?.length ?? 0) * thin)) + 14;
    list.push({ rank, key, ...at, ...text, w, h: text.more ? 2 * line + 4 : line + 3 });
  };
  const about = (m: PlotMark, extra = 0) => ({ x: m.x, y: m.y, rx: m.width * 0.55 + extra, ry: m.width * 0.5 + extra });
  const markOf = new Map<number, PlotMark>();
  for (const m of marks) for (const t of m.members) markOf.set(t.id, m);

  for (const flight of air.flights) {
    const m = markOf.get(flight.lead.id);
    if (!m) continue;
    const mine = flight === chosen || flight.id === chosen?.id;
    add(mine ? 0 : 5, 'F' + flight.id, about(m, mine ? 7 : 0), {
      color: trackInk(flight.lead, false, mine),
      name: flight.name,
      more: mine && !coarse ? flight.action : undefined,
      strong: mine,
      must: mine && !close,
      lead: flight.lead,
    });
  }
  for (const group of air.groups) {
    // In the close-up only the one in question is called by name.
    const meant = close && marked?.group === group.id ? markOf.get(marked.id) : undefined;
    if (meant) add(1, 'T' + marked!.id, about(meant, 7), { color: ink.marked, name: marked!.name, lead: marked! });
    if (close) continue;
    const key = 'G' + known.get(group.id);
    const hot = marked?.group === group.id;
    if (group.kind === 'Ordnance') {
      const { first, due, lost } = salvoOf(air, group);
      const m = markOf.get(first.id);
      if (!m || first.kind === 'Slug') continue;
      const soon = due !== undefined && due < 60;
      add(hot ? 1 : soon ? 2 : 4, key, about(m), {
        color: lost ? ink.lost : ink.round,
        name: lost || due === undefined ? group.name : countdown(due),
        figure: lost ? 'lost' : due === undefined ? undefined : group.name,
        strong: hot || soon,
        must: hot,
        lead: first,
      });
      continue;
    }
    const { marks: own, x, y } = groupOf(group, marks);
    if (!own.length) continue;
    const many = group.members.length > 1;
    let rx = 0,
      ry = 0;
    for (const m of own) {
      rx = Math.max(rx, Math.abs(m.x - x) + m.width * 0.6);
      ry = Math.max(ry, Math.abs(m.y - y) + m.width * 0.6);
    }
    const room = many ? 9 : hot ? 7 : 0;
    const age = Math.min(...group.members.map((t) => t.age));
    const said = [
      group.closing > 1 ? 'hot' : 'cold',
      readHeight(group.at, units),
      age > 2 ? 'seen ' + countdown(age) + ' ago' : '',
    ].filter(Boolean);
    add(
      hot ? 1 : 3,
      key,
      { x, y, rx: rx + room, ry: ry + room },
      {
        color: group.members.every((t) => t.lost) ? ink.lost : hot ? ink.marked : ink.theirs,
        name: group.name + (many && group.kind === 'Craft' ? ' ×' + group.members.length : ''),
        figure: plotDistance(group.range, units),
        more: hot || (!coarse && air.groups.length < 7) ? said.join(' · ') : undefined,
        strong: hot,
        must: hot,
        lead: group.members[0],
      },
    );
    // One of several who is meant has her own name as well.
    const m = hot && many && marked ? markOf.get(marked.id) : undefined;
    if (m)
      add(1.5, 'T' + marked!.id, about(m, 7), { color: ink.marked, name: marked!.name, strong: true, lead: marked! });
  }
  for (const { key, members } of ourSalvos(air)) {
    const { first, due } = salvoOf(air, { members });
    const m = markOf.get(first.id);
    if (!m || due === undefined || first.kind === 'Slug') continue;
    add(6, key, about(m), { color: ink.ourRound, name: countdown(due), lead: first });
  }
  for (const m of marks) {
    const t = m.lead;
    if (!t.friendly || t.flight || t.kind !== 'Ship') continue;
    add(m.hot ? 1 : 7, 'S' + t.id, about(m, m.hot ? 7 : 0), {
      color: trackInk(t, m.hot),
      name: t.name,
      strong: m.hot,
      lead: t,
    });
  }
  // Several of a kind that were lost in one place share a label.
  const fallen: { id: number; x: number; y: number; name: string; one: string; n: number; loss: Loss }[] = [];
  for (const [id, loss] of scene.memory.losses) {
    const { x, y } = frame.project(loss.at);
    const name = loss.name.replace(/ \d+$/, '');
    const same = fallen.find(
      (f) => f.name === name && f.loss.friendly === loss.friendly && Math.hypot(f.x - x, f.y - y) < 90,
    );
    if (same) {
      same.n++;
      same.loss = loss;
    } else fallen.push({ id, x, y, name, one: loss.name, n: 1, loss });
  }
  for (const { id, x, y, name, one, n, loss } of fallen) {
    const room = loss.big ? 9 : 6;
    add(
      loss.big ? 2.5 : 4.5,
      'X' + id,
      { x, y, rx: room, ry: room },
      {
        color: shade(loss.friendly ? ink.ours : ink.theirs, 0.9 * Math.min(1, (mourned - loss.age) / 1.5)),
        name: (n > 1 ? name + ' ×' + n : one) + ' lost',
      },
    );
  }
  if (!close) {
    const waiting = air.tracks.filter((t) => t.held).length;
    add(
      7,
      'home',
      { ...frame.project([0, 0, 0]), rx: 20, ry: 15 },
      {
        color: ink.ship,
        name: air.carrier.name,
        figure: waiting ? waiting + ' on deck' : undefined,
        lead: { id: air.carrier.id },
      },
    );
  }
  const order = new Map(list.map((l, i) => [l, i]));
  return list.sort((a, b) => a.rank - b.rank || order.get(a)! - order.get(b)!);
}

// A name beside each mark, where nothing else stands. The flight in hand, the
// contact in question and the rounds that are nearly here choose first.
export const names: PlotLayer = {
  name: 'names',
  paint(scene) {
    const { ctx, hits, taken, free, memory, seconds, width, height, coarse, close } = scene;
    const bounds = close ? free : { x: 4, y: 4, w: width - 8, h: height - 8 };
    const inside = labels(scene).filter((l) => l.x > 0 && l.y > 0 && l.x < width && l.y < height);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (const { tag, x, y, alpha } of place(inside, taken, bounds, memory, seconds)) {
      const label = tag as Label;
      const { w, h, color, name, figure, more, strong, lead } = label;
      // One that had to go far off is tied to what it names.
      const near = { x: Math.max(x, Math.min(x + w, tag.x)), y: Math.max(y, Math.min(y + h, tag.y)) };
      const d = Math.hypot(near.x - tag.x, near.y - tag.y);
      const out = Math.max(tag.rx, tag.ry);
      if (d > out + 12) {
        ctx.strokeStyle = shade(color, 0.45 * alpha);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tag.x + ((near.x - tag.x) * out) / d, tag.y + ((near.y - tag.y) * out) / d);
        ctx.lineTo(near.x, near.y);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ink.plate;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      if (strong) {
        ctx.strokeStyle = shade(color, 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.font = font(big, 600);
      ctx.fillStyle = color;
      ctx.fillText(name, x + 7, y + line / 2 + 2);
      if (figure) {
        const head = ctx.measureText(name).width;
        ctx.font = font(small);
        ctx.fillStyle = ink.text;
        ctx.fillText(figure, x + head + 15, y + line / 2 + 2);
      }
      if (more) {
        ctx.font = font(small);
        ctx.fillStyle = ink.quiet;
        ctx.fillText(more, x + 7, y + line * 1.5 + 1);
      }
      ctx.globalAlpha = 1;
      if (!lead) continue;
      hits.push({
        x: x + w / 2,
        y: y + h / 2,
        radius: Math.max(coarse ? 22 : 12, Math.min(w / 2, 36)),
        track: lead.id,
        flight: lead.flight,
      });
    }
  },
};
