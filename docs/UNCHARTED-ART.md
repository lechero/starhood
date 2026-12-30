# Orbital Blue Hour

The visual reference for [Uncharted](UNCHARTED.md) is a working merchant port in a serious space anime. Keep the navy, steel and precise instrument graphics of [Admiral](ADMIRAL.md). Give the crews their own lives through the fit of a jacket, a repaired cuff, or a towel over the shoulder after a long shift.

At Earth and the Moon use the [cutaway rooms](../public/uncharted/modules/earth-bar.webp), [independent interiors](../public/uncharted/interiors/earth-bar.webp) and [crew in station uniforms](../public/uncharted/speakers/tin-aguiar.webp). Other ports use illustrated squares.

## Paint and light

- Ink silhouettes in midnight navy `#050A14`. Use thinner lines for faces and machinery. Break large surfaces into two or three decisive shadow planes with a little painted grain.
- Start structures in steel blue `#233E59` with warm ivory pressure hulls. Use cyan `#8BE4FF` for reflected sky and instrumentation, amber `#FFB765` for inhabited rooms and work lamps. Save vermilion for hazards and a few personal details.
- Draw adults at natural proportions, about seven to eight heads tall. Keep the eyes restrained. Give each keeper a readable posture and a tool of their trade. Match the silhouette, hair, age, uniform and handed props across sizes. Check the [cast briefs](../src/lib/uncharted/faces.ts).
- Compose a wide establishing shot from orbit. Keep the little freighter visible beside a much larger structure. On the concourse, frame the world through overhead glass. Use raised walkways, trams and tiny distant traffic for scale. Keep the foreground clear for the cast.
- Inside, work at eye level. Show the business of the room in the foreground and the port through a viewport. Keep letters, prices, people and interaction prompts in the interface.

| Port | Landmark and local light |
| --- | --- |
| Highport | A white ring above blue Earth, an orbital tram, red bar lighting |
| Shackleton | Domed fuel tanks and a welding gantry against the cold crater rim |
| Phobos | Rust-red cranes and green produce racks under Mars |
| Occator | Arched glass, turquoise tanks and a yellow floor stripe over Ceres |
| Ishtar | A hanging refinery and hothouses in the amber clouds of Venus |
| Terminator | Sun mirrors, molten metal and a blue control tower on Mercury |
| Rheasilvia | An ochre ore wheel above Vesta and cyan mineral projections |
| Psyche | Suspended ore skips, dark rock and a shaft rim lit by work lamps |
| Pallas | Layered salvage decks under a relay dish, violet and red market lights |

## Ships in Earth and lunar orbit

[The roster](../src/lib/uncharted/captains.ts) assigns each ship its own captain and selects a bridge by duty. Fourteen transparent [portraits](../public/uncharted/captains) wear pressure collars, comms and faction kit. The eight [interiors](../public/uncharted/bridges) contain no people. Keep the centre clear for a waist-up figure and put recognisable equipment near the sides. Test the tight centre crop beside the conversation and the wide crop above it on a phone.

Use the unit key for sister ships. Add a portrait under that key and choose a bridge, greeting, question, reply and tip in the roster. ContactArt and Dialogue render the same layers and replies used at the stations. The game opens this view after the player orders a hard dock and reaches the hull.

## Earth and lunar stations

Use a side-on cutaway for Meridian, Selene and their support facilities. Keep the high-contrast cut edges, warm interiors and instrument detail readable at phone size. Put all text, prices, contacts and waiting lights in the interface. Service workers wear pressure collars, magnetic buckles, comms and role-specific tools over colour-coded station suits. Keep exposed faces and civilian silhouettes. The cook still carries a spoon and the barkeeper has his towel.

- Each transparent [module](../public/uncharted/modules) occupies one bay. Its WebP canvas is 480 × 300 with ports at (0, 150) and (480, 150). The outer connector doubles as the end cap. The interface draws the corridor and common lift behind the sprites. The nameplate sits below the hull, outside those coordinates. The entire bay is a button.
- [Interiors](../public/uncharted/interiors) contain the room alone. Choose the Earth or lunar view, or a shared windowless interior for some inner decks. [Speakers](../public/uncharted/speakers) are transparent waist-up layers, anchored at the bottom of the view. Keep the main pose under the keeper ID. Tin also has a second pose for a reply.
- [The generator](../src/lib/uncharted/stations.ts) uses a versioned facility key, the flight design and the port roster. New berths leave existing plans intact. Changing the version reshuffles them. Only a berth or a station rendezvous in the keeping state selects a map.
- Run `node --import tsx scripts/uncharted-stations.ts > stations.json` for the layer paths, room order, connector coordinates and speaker assignments. Append `.webp` or `-small.webp` to each vista path. Run `node_modules/.bin/vitest run uncharted` for the registry, deck and artwork checks.

## Port squares elsewhere

These are original AI-generated 2D illustrations exported as WebP for the game. Store files under `public/uncharted/`. Paired images use `<id>.webp` and `<id>-small.webp`.

| Folder | Key | Full | Small |
| --- | --- | --- | --- |
| people | Person | 512 × 640, under 60 kB | 96 × 96, transparent outside the circle |
| keepers | Keeper | 480 px high, transparent with clear edges, under 60 kB | Use the same sprite |
| ports | Town | 1920 × 1080, up to 250 kB | 960 × 540 |
| towns | Town | 1920 × 1080, under 400 kB | 960 × 540, under 150 kB |
| rooms | Town and place joined by a hyphen | 1280 × 720, up to 180 kB | 640 × 360 |

[The town roster](../src/lib/uncharted/towns.ts) provides the places, keyboard order, names and keepers. In [squares.ts](../src/lib/uncharted/squares.ts), set each spot at the midpoint between the boots, as percentages from the left and top of the complete 16∶9 picture. Leave space below the boots for the label. The three workshops sharing a harbour keeper use a ship symbol at the second door. Preserve alpha around hair, tools and boots when separating a sheet.

[PortSquare](../src/components/uncharted/PortSquare.tsx) draws the people, service labels and waiting marks independently. Keep the image uncropped. Inspect the result with six services, in portrait and short landscape, and with keyboard focus on every counter. On phones the numbers correspond to the directory below.

The five Highport rooms and Occator’s claims office are the first six interior paintings. Add each new room description to `paintedRooms` in [pictures.ts](../src/lib/uncharted/pictures.ts). The other rooms still use their local 3D views. The 3D study scripts write references for illustrated assets to temporary folders by default. An explicit `--out` overrides that location.

Run `node_modules/.bin/vitest run uncharted` to check the roster, assets and game rules. In the game, go ashore, visit the bar and exchange, enlarge a portrait, then use Escape to return to the same counter, the street and the ship.
