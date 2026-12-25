# The Black Ship: art direction

One sheet for each side, so that many builders make one fleet. The story and its writers' wiki describe these ships well, and the author has published class sheets for some of them. We follow their outline, proportions, engine count and light colors. The meshes, the paint values and every plate are our own work.

**Never in this repository:** a picture from the wiki or the video, a traced outline, a texture or an emblem cut from a sheet, or words painted on a hull in a sheet. A link is enough. Sizes come from `src/engine/black-ship-fleet.ts` and from nowhere else.

The kits in `src/engine/black-ship/` hold these values in code: `black-kit.ts`, `navy-kit.ts`, `drazzan-kit.ts`, `ykanti-kit.ts`, `pirate-kit.ts` and `civil-kit.ts`.

## How to show size

Everything a crew uses has the same size in meters on every hull. That is what makes 7,600 m look large.

| Mark | Meters | Used by |
| --- | --- | --- |
| Deck, human | 3 | Window bands, hatches and seams on Navy, civil and pirate hulls |
| Deck, Ykanti | 2 | They are 1.0 to 1.2 m tall |
| Deck, Drazzan | none shown | Their shell hides every deck |
| Door for a person | 1 × 2 | Small craft and stations |
| Hangar mouth | 40 × 14 at least | Two Raptors of 17.8 m side by side |
| Container | 12 × 9 × 9 | Compost hauler, freighters, docks |

On a hull over 1,000 m a single window is too small to draw. Draw a band of them.

## 1. The black ships

**What the sources say.** Black as space, sharp and smooth, without lights. At most a faint shine of the stars (ch 13, 5:04:30). They come in a pack, strike and leave.

| Paint | Value | Use |
| --- | --- | --- |
| Void | `0x07080b` | Most of the skin |
| Slate | `0x14171d` | Edges, inner plates, one plate in five |
| Rim | `0x232832` | The thin raised edge that catches a star |
| Violet | `0x7a5cff` | Engines of Beak, Shadow, Noir Navio, Mauler |
| Ice | `0x5fb4ff` | Engines of Corvus, Impaler, Regent |
| Teal | `0x4fd6cf` | Engines of the Revenant |
| Ember | `0xff8a3c` | Intakes of the Impaler, open radiators |

**Five shapes:** a plate whose edge is sharp toward the stern · a claw on the flank · a long spine that points aft · a lid over a sunk turret · an engine sunk behind a cover.
**Lights.** Engines and hot slots only. Small.
**Engine.** Sunk, half covered, short plume.
**Never:** a window, a name, a number, a red light. A forest of straight antennas, except on Mauler and Regent.
**Learn from:** obsidian, folded aircraft skins, a beetle's wing case.
**On a black sky** she shows by her rims, by plates of two darknesses, and as a gap in the stars. Do not paint her gray.

## 2. Royal Navy and House Astor

**What the sources say.** Blocky, ugly and useful, or beautiful and only good for leisure (ch 13, 5:04:30). Ten fleets, a thousand years, many yards. Paint and light hold them together, not shape.

| Paint | Value | Use |
| --- | --- | --- |
| Navy gray | `0x5b6673` | Hull |
| Shade | `0x434d59` | Lower hull, recesses |
| Deep blue | `0x24344a` | Second plates |
| Pale shell | `0xc9ccc8` | Gunships, Seagull, flagship trim |
| Brass | `0xb08d4a` | Thin lines, crest |
| Window amber | `0xffcf87` | Bands of windows |
| Engine blue | `0x58b7ff`, core `0xeaf6ff` | Nearly all engines |
| Violet | `0x7d6bff` | Engines of the battleship |

**Five shapes:** overlapping plate · window band · a bridge block that stands proud · a round engine with a bright ring · a hangar mouth with a blue shimmer.
**Lights.** Many. The Navy never hides: it has lamps, names and crests.
**Never:** claws and spines. Those belong to the enemy.
**Learn from:** old battleships, lighthouses, brass instruments.

## 3. House Cayston

The Navy of yesterday. Same kit with its `wear` setting: square edges, plates of three ages, one lamp in four dark, one engine of another type, and a faded rust red `0x7b3b2e` in broad bands. The red is ours. No source gives house colors.

## 4. Drazzan raiders

**What the sources say.** Smooth, no hard edge, no decks to be seen. The friendly look is a lie (ch 15, 6:09:43). Thick armor, weak shields, lasers. Half of each ship is hold.

| Paint | Value | Use |
| --- | --- | --- |
| Bronze | `0x5a4630` | Destroyer, fighter |
| Bark | `0x2d261d` | Shadow side, gaps |
| Olive | `0x59603a` | Cruiser |
| Horn | `0x17181a` | Gunship, second fighter |
| Leaf light | `0x7dff9a` | Engines of small craft and destroyer, light in the gaps |
| Cold blue | `0x86b8ff` | Engine of the cruiser |

**Five shapes:** a closed shell with fine rings · a soft ridge from bow to stern · a hooked bow · a slit that opens into a hangar · a lid over a turret.
**Lights.** A little light that leaks out of the gaps. No windows.
**Never:** teeth, blood, faces, skulls, a straight edge, a visible join.
**Learn from:** seeds, almonds, the wing case of a beetle.

## 5. Ykanti Hierarchy

**What the sources say.** Few ships and all of them excellent. Six eyes, six fingers, six toes (ch 25, 11:26:17).

| Paint | Value | Use |
| --- | --- | --- |
| Shell white | `0xe9edf2` | Top |
| Feather blue | `0x2c6fd1` | Panels |
| Gold | `0xd3a84a` | Lines |
| Beak red | `0xc4483a` | Tips only |
| Keel | `0x4a3a33` | Underside |
| Violet | `0x8b6cff` | Pods and engines |

**Five shapes:** a long neck or needle · twin blades with a slot between · a shoulder · a round violet pod · feather fins in threes and sixes.
**Never:** a patch, rust, a gun that looks added later.
**Learn from:** herons, porcelain, racing yachts.

## 6. Pirates

Civil hulls with everything welded on that could be found.

| Paint | Value | Use |
| --- | --- | --- |
| Rust | `0x6b3f28` | Plates |
| Oil | `0x22201d` | Plates |
| Old olive | `0x4b4f38` | Gunship |
| Chalk | `0xd8d2c4` | Hand-painted marks, our own |
| Warning | `0xd9a21b` | Missile tubes |
| Engine blue | `0x57c3ff` | Fighter, gunship |
| Lamp orange | `0xff9a3d` | Freighters |

**Five shapes:** a plate that does not match · a weld line · a pipe outside · an extra tank · a cage around a gun.
**Rule:** take a civil hull, leave out a tenth of its plates, add plates and parts from a fixed seed.
**Never:** real words, insults, skulls.

## 7. Civil craft, stations and Wood Shaft

| Paint | Value | Use |
| --- | --- | --- |
| Hauler yellow | `0xd8a52a` | Compost hauler |
| Civil defense red | `0x6d1f1f` | Local guard |
| Work gray | `0x7c7f80` | Freighters, containers, stations |
| Dark steel | `0x34383c` | Frames, legs, clamps |
| Lamp | `0xffd9a0` | Windows |
| Field | `0x7fc4ff` | The shimmer in a hangar mouth |
| Engine blue | `0x58b7ff` | Engines |

One strong color for each craft. A freighter wears one broad stripe. Stations of the Principality follow one plan of spindle, ring and arms. Wood Shaft follows none: she is made of pieces of other hulls, under warm light.

## 8. Distant powers

- **Tilgor Alliance:** a flat wedge in sand `0xb79a6a` and dark green `0x2f4a3a`, orange engines `0xff9a4a`.
- **Ur Diviners:** a sphere of dead gray stone `0x3a3d42` with thorns and one cold line of light `0xbfd8ff`. No door, no engine. Nobody knows how it moves.

## Beside its enemy

| Pair | Told apart by |
| --- | --- |
| Black ship and Navy ship | No light at all, against bands of amber |
| Drazzan and pirate | One seamless curve, against a hundred seams |
| Ykanti and flagship | White and blue with a slot, against gray with brass |
| Cayston and Navy | One lamp in four dark, one engine that does not match |

At 40 pixels only three things survive: the outline, the number of engines and their color. Settle those first.
