# The finish of a ship

Every ship in the encyclopedia wears one finish: painted armor that takes light as metal does, with shadows, dirt and plating in true size. It lives in `src/engine/finish` and works on any model that has the attributes `position`, `normal`, `color` and `glow`. It changes nothing in a model, so the chart, the battle and the fitting screen draw the same hulls in their own light material.

## The five parts

| File          | What it does                                                                                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `finish.ts`   | The material. It lays plates on the hull in up to five sizes, from 310 by 92 meters down to 1.7 by 0.72. Each size fades out before it gets smaller than a pixel. Open armor, streaks, worn edges and work lights come with it. |
| `hollows.ts`  | A coarse solid map of the ship, 256 cells long. The material reads it to darken trenches and the feet of towers.                                                                                                                |
| `clutter.ts`  | What stands on the plating: hatches, vents, pipes, tanks, masts, deckhouses and command posts. They keep off lamps, letters, guns and edges, and stand on both sides alike.                                                     |
| `marks.ts`    | What can happen to a ship: holes from a battle, a stealth skin that hums and hides her, and a bad lamp. A ship pays only for what she has.                                                                                      |
| `daylight.ts` | The sun, a cold light from behind, the sky that metal reflects, and the shadows. They follow the camera, so nobody sees a ship from her dark side.                                                                              |

## Why the plates have a true size

A frigate of 160 meters and a dreadnought of 9.6 kilometers fill the same page. Before, both had the same pattern and looked equally large. Now a plate of 23 meters is a seventh of the frigate and a speck on the dreadnought, so the eye can tell them apart. Always give the material the real length:

```ts
const skin = finishMaterial({ metres: 160 }); // a hull of 400 modeling units
const boat = finishMaterial({ metres: 42, unit: 0.29 }); // 0.29 modeling units to a meter
```

The seams are cut to a true depth too. `relief` makes them deeper. The ships of Expeditionary Force have it at 100, so that every edge catches as much light as the finish allows and the plates of a dark hull show from afar.

The depth is right only when a unit of the hull is a unit of the picture. Do not scale the root of a ship down, or every seam gets deeper by as much. The stage has to for the ships of the Frontiers Saga, so `craftCoat` in `src/engine/station-view.ts` gives every small craft a very low `relief`.

`loose` is for a hull whose faces are wound either way, as a part and its mirror image often are. Without it a marking that is wound inside out lies in the shade of the hull it is painted on. The small craft and the Simurgh have it.

## A coat for a fleet

`src/engine/library-hulls.ts` holds one coat for each fleet of The New Species:

| Fleet                | Lamps      | Open armor | Dirt | Stands on her                        |
| -------------------- | ---------- | ---------- | ---- | ------------------------------------ |
| United Systems       | A few      | Much       | Some | Everything a navy needs              |
| United Systems, 4 km | A few      | Much       | Some | Whole buildings and command posts    |
| Republic             | Warm       | Little     | Some | Blisters and fins, on a smooth shell |
| Omni Union           | None       | Some       | Low  | Slabs and stacks                     |
| Gont insurrection    | A few      | Very much  | All  | Patches, pipes and tanks             |
| Early human navies   | Hardly any | Much       | Much | Everything a navy needs              |

These are our own choices. The book compares the ships in size and says little about their skin. One line fits the giants well: ships of the Tripoli's kind look like a squared metal rod, studded with small rods and bumps (`tripoli-4`).

The fleets of The Black Ship have theirs in the same table:

| Fleet      | Lamps        | Open armor | Dirt      | Stands on her                                                  |
| ---------- | ------------ | ---------- | --------- | -------------------------------------------------------------- |
| Black      | None         | Little     | None      | Nothing. A thin shine draws her edges                          |
| Astor      | Gold         | Some       | Low       | Everything a navy needs                                        |
| Royal Navy | Gold         | Much       | Some      | The same, and whole buildings over 4 km                        |
| Cayston    | A few        | Much       | All       | The same, and nobody paints her                                |
| Drazzan    | None         | None       | Some      | Nothing. Her shell was grown, so it has no plates and no seams |
| Ykanti     | Hardly any   | None       | None      | Nothing. Smooth and glossy as porcelain                        |
| Pirates    | Orange       | Very much  | All       | Patches, pipes and tanks                                       |
| Wood Shaft | Many, orange | Very much  | Very much | Patches, pipes and tanks                                       |
| Civil      | Warm         | Some       | Some      | Everything a navy needs                                        |
| Others     | A few        | Some       | Some      | Slabs and stacks                                               |

The story compares the hull of Noir Navio with polished obsidian (`b2-noir-navio-24`), and gives the shapes of the Drazzan ships but not their skin. The rest is our own choice: the Drazzan look like plants, so we let their ships grow. The Ur Diviner has a coat of her own, without a lamp or a hatch.

## To put a ship in the finish

```ts
const skin = finishMaterial({ metres });
const light = daylight(renderer, scene);
root.add(new Mesh(geometry, skin));
skin.shade(hollows(root, skin)); // once, when the model is complete
skin.follow(root); // only if the root is moved or scaled
light.render(camera, middle, reach); // in place of renderer.render
```

Set `castShadow` and `receiveShadow` on her meshes, and call `dispose` on the material and the light when you are done.

A part of the catalog is a machine and no hull. Give it `machine: true`. It then has a few large panels, because small plates on a box look like bricks.

On a phone or a tablet the shadow has 1,536 cells across in place of 4,096, and a hull carries at most 700 structures in place of 2,400.

## To check it

- `node --import tsx scripts/hull-check.ts tns-valor` says how long the map and the structures take, and what stands on her.
- `node --import tsx scripts/pictures.ts <folder>` takes pictures of any pages, one by one or on a sheet. The head of the file explains the address.
- `pnpm exec vitest run src/engine/finish` runs the tests.

At 1440 by 900 a frame took 1.6 to 2.7 milliseconds on an Apple laptop, and the map and the structures about 150 milliseconds together, once for each ship.

## What it leaves alone

UES Aurora wears her own paint, which carries her name. Karuzara is a rock with a town in it, and Vigil and Wayfarer have window bands from the station kit. These four keep the materials they had.

## The small pictures in the list

Every page with a model has a small picture of it in the list and in the links to other pages. A test names the pages that miss one. A universe with `waiting: true` has no pictures, because everything in `public` goes online. On the day you open it, the test asks for them. After you add a page or change how one looks:

1. Start the dev server.
2. Run `node --import tsx scripts/pictures.ts public/encyclopedia/index`. Add the address of the dev server when it is not `http://localhost:3002`.
3. Open `http://localhost:3999/?ids=index&w=720&h=480&small=180` in a browser with a graphics card. All of them take about ten minutes. Name a few pages in place of `index` to take only those.
