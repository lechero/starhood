import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import {
  dressOf, figureCanvas, figureOf, fillerOf, frames, framings, groundOf, openLots,
  palette, postCanvas, postOf, standing, streetOf, type Framing, type KitFile, type Lot,
} from '../src/lib/uncharted/port-kit';
import { decorations } from '../src/lib/uncharted/street';
import { newGame } from '../src/lib/uncharted/game';
import { townIds, type TownId } from '../src/lib/uncharted/types';

type Source = (asset: KitFile) => string;

async function street(source: Source, out: string, id: TownId, framing: Framing, variant: 'street' | 'bare' | 'swap' = 'street') {
  const swap = variant === 'swap';
  const frame = frames[framing];
  const layers: OverlayOptions[] = [];
  const posts = standing(id, framing);
  const lots = [...posts];
  if (swap) [lots[0], lots[3]] = [lots[3], lots[0]];
  async function add(asset: KitFile, lot: Lot) {
    const scale = (lot.size * frame.post * frame.width) / (100 * postCanvas.side);
    const person = asset.kind === 'keeper';
    const height = Math.round(scale * (person ? postCanvas.adult * figureCanvas.height / (figureCanvas.height - 2 * figureCanvas.clear) : postCanvas.side));
    const { data, info } = await sharp(source(asset)).resize({ height }).png().toBuffer({ resolveWithObject: true });
    const center = lot.x * frame.width / 100 + (person ? scale * postCanvas.keeper : 0);
    const foot = lot.y * frame.height / 100;
    const baseline = person ? 1 - figureCanvas.clear / figureCanvas.height : postCanvas.ground / postCanvas.side;
    layers.push({ input: data, left: Math.round(center - info.width / 2), top: Math.round(foot - height * baseline) });
  }
  for (const [i, post] of posts.entries()) await add(postOf(dressOf[id], post.place), lots[i]);
  for (const [i, post] of posts.entries()) if (post.keeper) await add(figureOf(post.keeper), lots[i]);
  if (variant === 'street') {
    for (const { asset, x, y, width } of decorations(id, framing, newGame(7), 'pier')) {
      if (existsSync(source(asset))) await add(asset, { id: asset.file, x, y, size: width / frame.post });
    }
  } else if (swap) {
    for (const lot of openLots(id, framing)) await add(fillerOf(dressOf[id]), lot);
  }
  const name = id + '-' + framing + (variant === 'street' ? '' : '-' + variant) + '.png';
  await sharp(source(groundOf(id, framing))).composite(layers).png().toFile(join(out, name));
}

// The same scale on both mattes, including a single line of all thirty keepers.
async function sheet(source: Source, out: string, rows: KitFile[]) {
  const kind = rows[0].kind;
  const scale = kind === 'keeper' ? 0.25 : kind === 'ground' ? 0.22 : 0.4;
  const width = Math.ceil(Math.max(...rows.map((row) => row.width ?? figureCanvas.wide)) * scale);
  const height = Math.ceil(Math.max(...rows.map((row) => row.height)) * scale);
  const columns = kind === 'keeper' ? rows.length : Math.min(rows.length, 6);
  const layers: OverlayOptions[] = [];
  for (const [i, one] of rows.entries()) {
    const { data, info } = await sharp(source(one)).resize({ height: Math.round(one.height * scale) }).png().toBuffer({ resolveWithObject: true });
    layers.push({
      input: data, left: (i % columns) * width + Math.floor((width - info.width) / 2),
      top: Math.floor(i / columns) * height + height - info.height,
    });
  }
  for (const [matte, background] of [['white', '#fff'], ['navy', palette.ink]]) {
    await sharp({ create: { width: columns * width, height: Math.ceil(rows.length / columns) * height, channels: 3, background } })
      .composite(layers).png().toFile(join(out, kind + '-' + matte + '.png'));
  }
}

// At thumbnail size, test the roof shapes without any help from colour or names.
// The middle square of each room must still show what happens at the counter.
async function closeups(source: Source, out: string, rows: KitFile[]) {
  const silhouette = rows[0].kind === 'post';
  const side = silhouette ? 96 : 240;
  const layers: OverlayOptions[] = [];
  for (const [i, row] of rows.entries()) {
    const crop = sharp(source(row)).resize(side, side);
    const input = silhouette
      ? await crop.extractChannel('alpha').negate().threshold(128).png().toBuffer()
      : await crop.png().toBuffer();
    layers.push({ input, left: (i % 6) * side, top: Math.floor(i / 6) * side });
  }
  await sharp({ create: { width: side * 6, height: side * Math.ceil(rows.length / 6), channels: 3, background: '#fff' } })
    .composite(layers).png().toFile(join(out, silhouette ? 'post-shapes.png' : 'room-squares.png'));
}

export async function review(root: string, out: string, selected: KitFile[]) {
  mkdirSync(out, { recursive: true });
  const source: Source = (asset) => join(root, asset.file.slice('/uncharted/'.length));
  const names = new Set(selected.map((one) => one.file));
  for (const id of townIds) {
    for (const framing of framings) {
      const streetFiles = streetOf(id, framing);
      if (!streetFiles.some((one) => names.has(one.file)) || !streetFiles.every((one) => existsSync(source(one)))) continue;
      await street(source, out, id, framing);
      if (id === 'highport') {
        await street(source, out, id, framing, 'bare');
        await street(source, out, id, framing, 'swap');
      }
    }
  }
  for (const assets of Object.values(Object.groupBy(selected, (one) => one.kind))) {
    if (!assets) continue;
    await sheet(source, out, assets);
    if (assets[0].kind === 'post' || assets[0].kind === 'room') await closeups(source, out, assets);
  }
}
