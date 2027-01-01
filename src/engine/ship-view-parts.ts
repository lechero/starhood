import { buildMoored, buildStation } from './orbital-station';
import type { PlayerHullSpec } from './player-hull';
import type { DeckStatus } from './ship-ports';
import { paintSky } from './sky';
import { paintClouds, paintCorona } from './textures';

/** What the main view is made of, one piece at a time. Every piece is kept
 * where the view looks for it, so building the view afterwards is quick. */
export function* shipViewParts(hull?: PlayerHullSpec, moored?: DeckStatus['local']): Generator<void> {
  if (hull?.parts) yield* hull.parts(moored?.port);
  if (moored) {
    buildStation(moored.port, moored.dock, hull?.pier?.setback);
    yield;
    yield* buildMoored(moored.port);
  }
  paintClouds();
  yield;
  paintCorona(256);
  yield;
  yield* paintSky();
}
