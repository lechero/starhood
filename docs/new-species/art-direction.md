# The New Species: art direction

Four fleets, four looks. The story says little about shapes and nothing exact about colors, so the drawings and values here are Starhood's own. The pictures in the audio version are generated images by the channel. They were not used, and neither was fan art. If a design comes close to one by chance, change it.

`src/engine/new-species/us-kit.ts`, `republic-kit.ts` and `omni-kit.ts` hold these values in code.

## 1. United Systems

**What the story says.** Thick plates, flat and half-round, like driftwood (ch 2, 8:23). Carriers are bulbous, because the first was carved from an asteroid. Battleships are sticks, because they are almost all hardpoints (ch 36, 8:03 to 8:05). A battleship is a squared rod covered in smaller rods and bumps (ch 12, 1:55:39).

**Two families from one shipyard.**

- *Knotted:* frigates, destroyers and carriers. Long plates overlap like bark. They run with the grain, bow to stern, and no two edges line up. The outline swells and narrows. Every plate is clearly armor, with a thick edge and a shadow under it.
- *Squared:* battleships, the flagship and the dreadnought. A straight bar with soft edges, raised collars at a steady beat, and guns on a grid.

| Paint | Value | Use |
| --- | --- | --- |
| Plate | `0x5e6c7c` | Most of the hull |
| Pale plate | `0x8592a0` | One plate in four, and edges |
| Weathered plate | `0x6e685f` | One plate in six: the driftwood note |
| Deep plate | `0x3c4755` | Under the overlaps, keel |
| Recess | `0x1a2029` | Gaps, trenches, dock walls |
| Marking | `0xdfe8ef` | Hull numbers, small |
| Window | `0xffd7a1` | Small and few |
| Dock light | `0xf2f7ff` | Dock mouths and lugs |
| Drive | `0x9fd0ff`, core `0xf4fbff` | Thruster blocks and main drive |

**Lights.** Few, small and warm. A row of windows is never longer than a tenth of the ship.
**Never:** spikes or skulls. Wings on a warship. A smooth surface larger than a dock door.
**Learn from:** bark, driftwood and river-worn timber for the carriers. Gauge blocks and gun barrels for the battleships.
**The exception:** the ET-21 fighter flies in air, so she is smooth and beautiful.

## 2. The Republic

**What the story says.** Little. Old ships, repaired many times, with crews of one species. The look is ours.

- Rounded, warm and made by hand. One long curve from bow to stern, like a boat or a pot. Engine pods held close to the body. A raised blister for the bridge.
- Every ship shows repairs: panels of another age, a seam that was fused, a patch in the wrong color. No two are the same.
- A colored band names the species of the crew: Urakari `0x2f8f83`, Iselin `0xb4623a`, Duii `0x6a5fa8`, Oan `0xc79a3a`.

| Paint | Value | Use |
| --- | --- | --- |
| Glaze | `0xd6cdbb` | Most of the hull |
| Glaze in shade | `0xb4a992` | Lower hull, second panels |
| Old panel | `0x99907c` | Refits |
| New panel | `0xe9e2d2` | Fresh repairs |
| Seam | `0x5d564a` | Joints, vents |
| Fused seam | `0xf0bf68` | The mark of a Gont weld |
| Lamp | `0x74efd6` | Windows, running lamps |
| Drive | `0x4fe3cd`, core `0xeafffa` | Pods |

**Lights.** Soft blue-green, rounded, in short rows.
**Never:** a sharp corner. Bare metal over a large area. Perfect symmetry in the panels, though the hull itself is symmetric.
**Learn from:** hand-thrown ceramics, clinker boats, repaired pottery.

## 3. The Omni Union

**What the story says.** No crews and probably no air (ch 21, 4:02:38). Machines that use as few resources as possible (ch 42, 9:26:47). They copy and do not invent.

- One block, repeated. A frigate is a single row, a battleship is a wall. Seams between blocks run dead straight through the whole ship.
- Blunt rams at the bow. Engines too small for the mass, except on the frigate and the cruiser.
- The disruptor is the odd one out: a slim, curved hull by a vanished people, held in Omni Union clamps.

| Paint | Value | Use |
| --- | --- | --- |
| Block | `0x34373d` | Most of the hull |
| Block, second | `0x2a2d32` | Every other block |
| Edge | `0x4a4e56` | Bevels |
| Seam bed | `0x101216` | Between blocks |
| Seam light | `0xd8e0ff` | Thin, even and cold |
| Drive | `0xc9ccff`, core `0xffffff` | Small square vents |
| Stolen hull | `0x7f8a86` | Disruptor only |

**Lights.** Only in the seams, all the same strength.
**Never:** a window, a door, a name, a number, a running lamp. Any curve, except on the disruptor. Any color.
**Learn from:** server racks, container yards, cut graphite.

## 4. The insurrection and the first carrier

The rebels fly a squared United Systems hull from a captured yard: plates that do not match, a weld where two halves meet, exposed pipes. Rust `0xb5662c` and bone `0xe3d7b9` are painted in broad strokes over the old markings.

HSS Aurora is raw rock, `0x6b645a` and `0x4d4740`, with old white structure, `0xb9bec2`, let into cut faces. She has visitor windows and floodlights, because she is a museum.

## Beside the other fleets

| Fleet | At a glance |
| --- | --- |
| Aurora and the Earth Defense Force | Silver, clean and shaped |
| Jung | Gunmetal under crimson, hard edges, ember drives |
| Takaran | Dark blue, tall towers |
| Expeditionary Force | One look for each species. See its cards |
| United Systems | Blue-gray bark, or a studded bar |
| Republic | Cream ceramic with one colored band |
| Omni Union | Black blocks and thin cold light |
