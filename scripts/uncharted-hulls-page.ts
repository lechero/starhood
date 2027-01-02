// The half of scripts/uncharted-hulls.ts that runs in the browser.
import { oldHullGeometry, type HullLook } from '../src/engine/old-hulls';
import { shipPainter, views, type View } from '../src/engine/ship-picture';
import { hullClasses, hullIds, type HullId, type UseId } from '../src/lib/uncharted/old-hulls';
import type { Level } from '../src/lib/uncharted/refits';

const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
const webp = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob>((done) => { canvas.toBlob((blob) => done(blob!), 'image/webp', quality); });
export async function take(only: HullId[], review: boolean) {
  try {
    const [wide, high] = review ? [420, 300] : [400, 288], painter = shipPainter(wide, high), paint = (hull: HullId, look: HullLook, view: View) => painter.paint(document.createElement('canvas'), hull, look, view);
    for (const hull of hullIds.filter((id) => only.includes(id))) {
      const uses: (UseId | undefined)[] = [undefined, ...hullClasses[hull].uses];
      if (!review) {
        for (const use of uses) await post('name=hull-' + hull + (use ? '-' + use : '') + '.webp', await webp(paint(hull, { use, sound: 52, seed: 2 }, 'board'), 0.86));
        continue;
      }
      const flies = uses.find((use) => use === 'freighter' || use === 'tanker' || use === 'liner'), all = (n: Level) => ({ engine: n, hold: n, crew: n, guard: n });
      const rows: [string, HullLook][] = [
        ...uses.map((use): [string, HullLook] => [use ?? 'found', { use, sound: 52, seed: 2 }]),
        // And what each step of a refit adds to her.
        ...(flies && hullClasses[hull].trim ? ([1, 2, 3] as const).map((n): [string, HullLook] => [flies + ' refitted ' + n, { use: flies, seed: 2, fit: all(n) }]) : []),
      ];
      const sheet = document.createElement('canvas'), list = Object.keys(views) as View[];
      [sheet.width, sheet.height] = [wide * list.length, high * rows.length];
      const pen = sheet.getContext('2d')!;
      for (const [j, [name, look]] of rows.entries()) for (const [i, view] of list.entries()) {
        pen.drawImage(paint(hull, look, view), i * wide, j * high);
        pen.fillStyle = '#fff'; pen.font = '14px system-ui'; pen.fillText(hull + ' · ' + name + ' · ' + view, i * wide + 10, j * high + 20);
      }
      await post('name=' + hull + '.webp', await webp(sheet, 0.9));
      await post('said=1', hull + ': ' + uses.map((use) => (use ?? 'found') + ' ' + oldHullGeometry(hull, { use }).index!.count / 3).join(', ') + ' triangles');
    }
    await post('done=1', '');
  } catch (error) {
    await post('done=1', String((error as Error).stack ?? error));
  }
}
