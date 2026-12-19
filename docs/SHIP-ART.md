# Starhood ship artwork · revision 1

This set expands the four combat frames from `71ff72e` with six civilian hulls and a police cutter. It follows the [Star Hood artwork card](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_eGj9gqtjnctZ), the [freighter brief](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_ewLnr8t7v4HE) and the [living Sol plan](https://hardlysimple.com/taskboards/tb_qWe58vxHEam4/tasks/tsk_sVxnfTkhN6T7).

## Edit a vessel

- `src/lib/flight/registry.ts` defines class markings, paint, operators, mass in tonnes and economic roles. Combat fits still come from `shipyard.ts`.
- `hulls.ts` specifies keel stations in the builder's 240-unit coordinate system. `ship-model.ts` builds the common shell, drives and configurable weapon bays. `ship-detail.ts` builds cargo cradles, tanks, launch elevators, sensor and mining equipment, glazing and class stencils.
- Local +X is forward, +Y is port and +Z is up. Vertices are centered at keel station 120. Engine outlets sit at local X = −118. Lengths are normalized for recognition. Keep the nozzle offsets aligned with the plume nodes. The mesh contains no hidden enemy weapon data when built from a class alone.
- `src/engine/hull-material.ts` supplies the inspection and Chase finish. The card renderer in `portrait.ts` loads on demand. The chart uses cached orthographic projections of lighter geometry. A hold uses eight visual steps. Flight planning always uses exact cargo mass in kilograms.
- `pnpm exec tsx scripts/export-ships.ts dist/ships` exports 16 binary glTF 2.0 models and a JSON manifest. Five hulls have separate loaded variants. The liner stores parcels internally. The exporter indexes vertices by position and paint, converts to Y-up and includes an empty node for each engine outlet. GLBs use vertex colors and a metallic material. The live shader, lights, sky and exhaust are runtime effects.

## Geometry comparison

Triangle counts for the default Baffles fits in the baseline and current meshes follow. The full model is reserved for the inspected ship or the selected ship in Chase.

| Hull | Baseline | Symbol | Orbit | Display |
|---|---:|---:|---:|---:|
| Frigate | 2,916 | 1,268 | 3,332 | 3,754 |
| Destroyer | 3,068 | 1,300 | 3,748 | 4,178 |
| Cruiser | 3,308 | 1,808 | 5,024 | 5,572 |
| Carrier | 2,956 | 1,720 | 4,456 | 5,098 |

With a frigate selected in Chase and one ship of each other class, the opaque hulls total 8,582 triangles and 617,904 bytes of position and color attributes. The baseline uses 12,248 triangles and 881,856 bytes. Each opaque hull uses one draw call. These counts exclude exhaust, labels, renderer overhead and caches. The tests bound all eleven display models to fewer than 7,000 triangles each and symbols to fewer than 3,000.

## Local browser check

One three-second run per viewport compared the production builds at 120× with a four-ship wedge in Chase. Headless Chromium used software WebGL. The measurements only describe this emulated run. The desktop run overlapped other local work.

| Viewport | Median frame interval before → after | Frames sampled before → after | Median WebGL draws before → after |
|---|---:|---:|---:|
| 1440 × 900 | 33.3 → 33.4 ms | 99 → 79 | 10 → 10 |
| 390 × 844 | 16.7 → 16.7 ms | 177 → 179 | 9 → 9 |

Decoded JavaScript resources for this scenario increased from 1,179,228 to 1,210,464 bytes. Cumulative WebGL buffer uploads through the first desktop sample decreased from 2,078,172 to 1,814,220 bytes. This counts uploads, including reuploads, rather than total GPU residency. The detailed ship inspection scene loads separately.

## Credits

Original procedural ship geometry and materials for Starhood. Base ship designs and gameplay data come from this repository. Class names, operators, commercial mass estimates and trade concepts follow the Star Hood project plans. The Earth surface uses the repository's [Blue Marble](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) image, courtesy of Reto Stöckli, NASA/GSFC. Atmosphere, clouds and stars are procedural. The cards use Geist and Geist Mono and the existing Three.js renderer.
