# Orbital Blue Hour · The port kit

How the port towns of [Uncharted](UNCHARTED.md) are drawn: as a street of parts, in one anime look. A painted background shows the station. The places a captain steps into stand on it as pictures of their own, so the same parts make every port, upright on a phone and wide on a big screen.

Only the kind of screen is shared with the port towns of old sea-trading games: a street, and posts to step into. The look is our own (rule 11).

| Word | Means |
| --- | --- |
| Ground | The background painting of a port |
| Post | A place you step into, as a picture of its own: harbour office, exchange, shipyard, bar, job board, claims office |
| Lot | A spot on a ground where a post stands |
| Dress | One of the three looks a post and a room come in |
| Keeper | The person at a post |

The numbers on this page are those of [`port-kit.ts`](../src/lib/uncharted/port-kit.ts). A test fails when they differ.

## The parts, back to front

1. **Ground.** One painting for each port and framing: the station's street with its world in the sky, and empty bays where the posts go.
2. **Posts.** One picture for each kind and dress, clear around the building.
3. **Keepers.** One standing figure each, at the door of their post.
4. **Dressing.** Loose props, and a filler for a lot with no post.
5. **Drawn by the page, never painted.** Names, the numbers 1 to 6, the mark for "something waits here", the focus ring.

Inside a post there is one room painting for each kind and dress, with the keeper's portrait beside it.

## Style rules

![Colours, line, light and scale](uncharted-art/sheet.webp)

1. **One look.** Anime background art: a clean ink line over flat colour, with two steps of shadow and one of light. Soft gradients only in sky, glass and glow. No photo texture, no look of a 3D render, no blur.
2. **Ink** is midnight navy `#050A14`, never black. 4 px on the outer edge of a thing and 2 px inside it, at 1920 wide. Far things (the world, far towers) have no line.
3. **Palette.** Steel blue `#233E59` for structure, warm ivory `#F2E8D5` for hulls and walls, cyan `#8BE4FF` for glass and instruments, amber `#FFB765` for lived-in light, vermilion `#E5484D` for hazards and one small detail a picture. Grounds are cool and a step duller. Posts and people are a step warmer and brighter, so they stand out.
4. **Each port** keeps its colour (`ink` in [`towns.ts`](../src/lib/uncharted/towns.ts)), its world and its landmark.
5. **Light** comes from the upper left in every picture, and it is cool. Warm light comes out of doors and windows. This is what lets any post stand on any ground.
6. **Camera.** A ground is seen from a low gallery, with one vanishing point in the middle third. Posts, keepers and props are drawn straight on, with no side wall.
7. **Scale.** The ruler is an adult. A door is 1.25 adults high. Every post and figure is drawn on its template; one that does not fit is drawn again, not stretched.
8. **People** are adults of seven to eight heads with restrained eyes, in work clothes, with one tool of their trade. A figure matches its portrait: hair, age, uniform, prop.
9. **A post is told by its shape and one object, never by a word.**
10. **No letters, digits, logos or flags** in any picture.
11. **Our own.** No building, person, ship, emblem or composition from any game, show, film or named artist, and no title or artist's name in a request to an image tool.
12. **Mood**: a working port in the middle of a shift. Lamps on, steam, cargo moving. Neither grim nor glossy.
13. **Edges.** A picture with clear parts has no halo: look at it on white and on navy.
14. **Files** are WebP, named in lower case with hyphens, in a full size and a `-small`.

| Post | Told by |
| --- | --- |
| `harbour` | a signal mast and a departure board |
| `exchange` | a weighing frame and stacked pods |
| `yard` | a crane hook and a piece of hull under sparks |
| `bar` | an awning, a lantern and steam |
| `jobs` | a wall of pinned sheets and a bench |
| `claims` | a chart table lit from below and a cabinet of deeds |

## Ports and dresses

| Port | World | Dress | Posts | Landmark and light |
| --- | --- | --- | --- | --- |
| Highport | Earth | core | 5 | a white ring over blue Earth, an orbital tram |
| Shackleton Port | the Moon | core | 5 | domed fuel tanks and a welding gantry at the crater rim |
| Phobos Yard | Mars | core | 5 | rust-red cranes and green produce racks under Mars |
| Terminator Foundry | Mercury | works | 5 | sun mirrors, molten metal, a blue control tower |
| Rheasilvia Works | Vesta | works | 6 | an ochre ore wheel over Vesta |
| Psyche Deep | Psyche | works | 4 | ore skips over an open shaft, work lamps |
| Occator Exchange | Ceres | frontier | 6 | arched glass, turquoise tanks, a yellow stripe on the floor |
| Ishtar Aerostat | Venus | frontier | 4 | gas cells and hothouses in amber cloud |
| Pallas Freehold | Pallas | frontier | 6 | salvage decks under a relay dish, violet and red lamps |
| Valhalla Landing | Callisto | core | 5 | Jupiter over brown ice, a deep shaft with lamps round its rim |
| Kraken Harbour | Titan | frontier | 5 | an amber haze over a black sea, a low sun, boats |
| Messina Station | Titania | works | 5 | pale Uranus with a thread of ring over a canyon of ice |
| Cipango Dock | Triton | works | 5 | blue Neptune, pink ice and the dark streaks of the geysers |
| Tombaugh Halt | Pluto | frontier | 4 | the pale heart plain, and Charon standing still above it |

| Dress | Looks like |
| --- | --- |
| core | clean plate, ivory and navy, brass and glass |
| works | girders, heat-stained steel, ochre, work lamps |
| frontier | patched panels, canvas awnings, strung lamps, stalls |

A claims office stands only at Occator, Rheasilvia and Pallas, so the core dress has five posts and the other two have six. No office stands beyond the belt.

## Two framings

| Framing | For | Full | Small | Safe box | Horizon |
| --- | --- | --- | --- | --- | --- |
| wide | a view wider than tall | 1920 × 1080 | 960 × 540 | the middle 75% of the width and 76% of the height | 34% from the top |
| tall | a view taller than wide | 1080 × 1920 | 540 × 960 | the middle 82% of the width and 75% of the height | 28% from the top |

The picture fills the view and its edges may be cut, so every lot and landmark stays inside the safe box. Posts, keepers and props are the same files in both framings. Only the ground is painted twice.

A lot is given by its foot point, in percent from the left and from the top of the picture, and by the size of a post there. A full-size post is 20% of a wide picture's width and 38% of a tall one's.

| Framing | Lot | Across | Down | Size |
| --- | --- | --- | --- | --- |
| wide | g1 | 24 | 42 | 0.75 |
| wide | g2 | 50 | 42 | 0.75 |
| wide | g3 | 76 | 42 | 0.75 |
| wide | f1 | 24 | 80 | 1 |
| wide | f2 | 50 | 80 | 1 |
| wide | f3 | 76 | 80 | 1 |
| tall | a1 | 28 | 38 | 0.8 |
| tall | a2 | 72 | 38 | 0.8 |
| tall | b1 | 28 | 60 | 0.9 |
| tall | b2 | 72 | 60 | 0.9 |
| tall | c1 | 28 | 83 | 1 |
| tall | c2 | 72 | 83 | 1 |

A port's places take lots in the order of its doors. With five posts the middle of the floor stays open, and with four the middle of the gallery too. Upright, a port fills its rows from the front. A lot with no post takes the filler of its dress or a prop.

### Templates

Lay one over a picture to see whether it fits. Each is an SVG and a PNG with a clear ground, in [`docs/uncharted-art`](uncharted-art).

| Template | Shows |
| --- | --- |
| [`template-wide`](uncharted-art/template-wide.png) | the safe box, the horizon and the six lots of a wide ground, each with a post at its size, a door and an adult |
| [`template-tall`](uncharted-art/template-tall.png) | the same for a tall ground |
| [`template-post`](uncharted-art/template-post.png) | the canvas of a post, 768 × 768: the ground line 700 px down, the door's middle 384 px across, and the box no solid part may leave (24 to 744 across, 40 to 700 down) |
| [`template-figure`](uncharted-art/template-figure.png) | the canvas of a figure, 480 px high: head heights, the middle line, the boots |

They are drawn from the table in code. After a change there, write them again:

```bash
node --import tsx scripts/uncharted-kit.ts --templates
```

## Files

| Asset | Folder in `public/uncharted` | Name | Full | Small | Count |
| --- | --- | --- | --- | --- | --- |
| Ground | `grounds` | `<port>-wide`, `<port>-tall` | 1920 × 1080 or 1080 × 1920, 400 kB | half each way, 150 kB | 28 |
| Post | `posts` | `<dress>-<place>` | 768 × 768, clear, 90 kB | 384 × 384, 35 kB | 17 |
| Keeper | `keepers` | `<keeper>` | 480 high, clear, 60 kB | 240 high, 20 kB | 43 |
| Prop | `props` | `<name>`, `<dress>-filler` | 384 × 384, clear, 30 kB; a filler as a post | half each way, 10 kB | 15 |
| Room | `rooms` | `<dress>-<place>` | 1280 × 720, 180 kB | 640 × 360, 60 kB | 17 |

That is 120 paintings in 240 files. The weights are the most a file may have. A port's street loads under 500 kB on a phone and under 1.4 MB on a big screen.

The twelve props are `pods`, `crates`, `lamp`, `bench`, `planter`, `drum`, `cart`, `railing`, `lamp-string`, `notice-stand`, `walkers-a` and `walkers-b`.

### What changes between calls

The 120 paintings in 240 files above form the base kit. Another 52 cutouts, 35 kinds of freight and 17 details, bring the total to 172 paintings in 344 files. Each extra uses the 384 × 384 prop canvas and a 192 × 192 small copy, with limits of 30 kB and 10 kB respectively.

| Folder | Pictures | What chooses them |
| --- | --- | --- |
| `freight` | One per goods ID, plus `luggage` | Show a collection or delivery due here first. Otherwise show a local surplus left by sales, cargo the port wants from the ship, or stock sold here. The exchange uses the same drawings beside its prices. |
| `details` | One per port | A coat trolley at Highport, welding cylinders at Shackleton, tomatoes at Phobos, a crucible at Terminator, a bucket wheel at Rheasilvia, an ore skip at Psyche, a water tank at Occator, a hanging garden at Ishtar and a dish at Pallas. Beyond the belt: a block of ice on its sledge at Valhalla, the harbour bell at Kraken, a valve of the line at Messina, a bollard at Cipango, and the kettle at Tombaugh. |
| `details` | `rations`, `repairs`, `mail` | Equipment appears for less than a day of food, a badly damaged hull at a port with a yard, or a signal or job awaiting attention, in that order. |

The eight goods that only our own plants make (glass, plastics, hard alloy, solar sheet, drill heads, medicine, hull sections, work drones) are not painted. They are small pieces in three dimensions, lit from the upper left and inked like the rest: `node --import tsx scripts/uncharted-freight.ts` draws them again, and a new good is one more entry in `uncharted-freight-page.js`. The four goods of the far ports and the thing on each far quay (`--details`) are made the same way, in `uncharted-far-pieces.js`, and liquid oxygen, fuel pellets and methane in `uncharted-fuel-pieces.js`.

### The far ports are made from the painted ones

Nobody painted the five ports beyond the belt. Three scripts make their pictures from files that are in the kit, and write them in the same folders and sizes.

| Picture | Made by | From |
| --- | --- | --- |
| Ground | `scripts/uncharted-far-grounds.ts`, the views in `uncharted-far-views.ts` | A painted ground: Highport for Valhalla, Occator for Kraken, Psyche for Messina, Rheasilvia and Shackleton in mirror image for Cipango and Tombaugh. The window is cut out, the new world is drawn behind it in flat steps from its map in `public/worlds`, and the walls take the port's colours. |
| Keeper and portrait | `scripts/uncharted-far-people.ts` | A painted keeper in mirror image, with other hair and other cloth. `looks` says who came from whom and which parts were dyed. |
| Goods and quay details | `scripts/uncharted-freight.ts` | Small pieces in three dimensions, as above. |

All three take `--only=` and `--out=`, and the second takes `--sheet=` for one picture of everybody. A person who is painted later simply replaces the file: nothing else knows where it came from. The words in `faces.ts` describe what the derived picture shows.

Three sets of traffic, lights, seating and cargo are picked from the save seed, port, station and start of the call. A reload or a change of orientation keeps that choice. Selling a load changes what can appear on the quay. The pictures read the same market memory, hold and jobs as the counters. They never write the save or change prices.

## Deck plans and conversations

The street opens first. **Decks** shows a cutaway of the current station. The flight registry supplies 101 locations across the nine ports, including 15 at Earth and 12 at the Moon. The berth key and station design determine the layout. Changing ships, prices or cargo leaves the lift where it was. A destination still under way cannot select a plan.

Each plan uses three or four floors with a central lift, one bay for each local service and one for the shuttle. Keep the pressure ports on the horizontal centre line of the 480 × 300 transparent canvas. The interface draws the corridor, connectors between bays, names, prices and waiting lights. The largest phone plan must stay under 500 kB. Opening a street does not fetch deck art.

| Folder under `public/uncharted` | Use |
| --- | --- |
| `modules` | Twelve interchangeable port and industrial bays, plus the [claims office](../public/uncharted/modules/belt-claims.webp) at Ceres, Vesta and Pallas |
| `stations` | Six orbital views in two sizes for Earth and the Moon. The other seven ports reuse their wide painted grounds behind the lift |
| `interiors` | Five rooms for Earth, five for the Moon and four shared alternatives. Other worlds keep their local room paintings |
| `speakers` | Eight transparent crew portraits in pressure collars and work gear, plus Tin raising a glass. Elsewhere the local keeper's standing figure also serves as a foreground layer. The pods outside show the `-small` copies, which `scripts/uncharted-phone-pictures.ts` makes together with the officers' `-card` portraits |
| `captains` | 28 transparent portraits, one for each visiting captain across nine ports |
| `visitors` | 84 captains for the Lounge, each with a `-small` face. `node --import tsx scripts/uncharted-visitors.ts` makes them from `captains` in other clothes and hair: three people from each painting, none drawn anew |
| `envoys` | 16 people who speak for the powers and the other companies, each with a `-small` head. Made the same way, with `node --import tsx scripts/uncharted-visitors.ts --only=envoys`. They are in the `envoys` table of that script: a painting, and the colours of their cloth and hair |
| `bridges` | 16 interiors shared by ship role, including a common repair gantry for the seven regional repair crews. The same viewer enlarges a bridge or a station counter |
| `crew` | The sixteen who can serve aboard, without the ground behind them: 512 × 640 for the head of a desk, and `-small` at 240 × 300 for the inner ring of the ship's key. Cut from `people/` with two scripts, so a new portrait needs both: `scripts/uncharted-lift.swift` finds the person (macOS only, it uses Vision), and `scripts/uncharted-ship-desks.ts` makes the pictures from its masks |
| `desks` | Six rooms of Windfall as pods for that ring, one for each seat, in grey metal where a station's are ivory. The same second script cuts them from `bridges/`; the room behind an open desk is the bridge picture itself (`roomAt` in `src/lib/uncharted/ship-desks.ts`) |

Run `node --import tsx scripts/uncharted-stations.ts > /tmp/stations.json` for the registry, floor numbers, layer paths and connector positions. The deck assets are separate from the 123 street paintings. The two views use one set of room actions in `Town.tsx`. Test a change from each view, including a reload with a floor selected, a rotation and a purchase.

## How a picture is asked for

Whichever tool paints a picture, the request is put together the same way, so two pictures asked for on different days look like one hand.

**The style block** goes into every request, word for word:

> Anime background art for a game, with a hand-painted look. A clean ink line in dark navy (#050A14), never black. Flat colour with two steps of shadow and one of light; soft gradients only in sky, glass and glow. Steel blue structures (#233E59), warm ivory hulls and walls (#F2E8D5), cyan glass and instruments (#8BE4FF), amber light from doors, windows and lamps (#FFB765), vermilion (#E5484D) only on hazard marks. Cool light from the upper left, shadows to the lower right. A working space port in the middle of a shift: lamps on, steam, cargo moving. No text, letters, digits, logos, flags or watermark. No photo texture, no 3D render, no blur.

**Then one pattern for the kind of asset**, with the words in braces taken from the tables above:

| Asset | Pattern |
| --- | --- |
| Ground, wide | A wide view, 16∶9, of the main street of {port}: {landmark}, with {world} in the sky. Seen from a low gallery, the horizon a third of the way down, one vanishing point near the middle. {dress}. Six empty, level bays of open floor: three on a raised gallery in the middle distance and three on the main floor in front, at the left, the middle and the right. No shop fronts and no doors. Nobody in the foreground; small far figures and traffic only. |
| Ground, tall | The same place upright, 9∶16: the same landmark, world and light. Six empty, level bays in three rows of two, the back row smallest. |
| Post | One {post} of a space port, {dress}. A front elevation seen straight on, with no side walls and no perspective. One storey, with an open door in the middle at ground level, 1.25 times as high as an adult, and warm light inside. Told by {object}. Nobody in the picture. Alone on a plain flat ground of one colour, with a soft shadow directly beneath and no other. |
| Keeper | A full-length standing figure of {name}, {role}: {look}. An adult of seven to eight heads with restrained eyes, in work clothes, with {tool}. Facing us or turned a little, boots in view. Alone on a plain flat ground of one colour, with a soft shadow under the boots and no other. |
| Prop | One {prop} of a space port, seen straight on. Alone on a plain flat ground of one colour, with a soft shadow directly beneath and no other. |
| Room | The inside of the {post} of a space port, 16∶9, at eye level, {dress}. In the foreground {things}. A window on space and station structure, with no planet in it. Nobody in the room. Everything that matters within the middle square. |

A keeper's name, role and look are in `keepers` in [`towns.ts`](../src/lib/uncharted/towns.ts), and the portrait to match is in `public/uncharted/people`.

Use the approved [Highport ground](../public/uncharted/grounds/highport-wide.webp) and [harbour office](../public/uncharted/posts/core-harbour.webp) as the two references. Keep both beside the plate when judging a new painting. A repeat of the same service should keep its doorway but change its roof, fittings and materials with the dress.

**A picture is sent back** when it has:

- letters or digits anywhere, a logo or a flag;
- a side wall on a post, or a post seen from an angle;
- a shadow that falls to the left, or one cast on a wall or a floor beyond the thing itself;
- pure black, photo texture, or the smooth shading of a 3D render;
- a person in a post's door or in a room;
- anything from an existing game, show, film or artist.

**Cutting out.** A post, a keeper and a prop are asked for on a plain flat ground of one colour that is not in the palette, or on a clear ground where the tool has one. Take the ground away, lay the picture on its template, and look at its edge on white and on navy. A pale or dark rim means the cut is not clean.

## From a painting to the page

Keep the full-size PNG masters outside the repository. Mirror the seven folder names under `public/uncharted`, using the full file's stem, for example `grounds/highport-tall.png` and `posts/core-bar.png`. A larger master keeps the same aspect ratio. A keeper can be narrower than the template. Keep the 8 px clear margin above the head and below the boots on the 480 px canvas.

Install the locked dependencies with `pnpm install --frozen-lockfile`. From the repository root, this command writes both WebPs for every painting and builds a review folder.

```sh
node --import tsx scripts/uncharted-kit.ts --from=/path/to/masters --review=/tmp/port-review
```

- With just `--review=/tmp/port-review`, inspect the checked-in pictures without rewriting them. Each port has a wide and a tall assembly. Highport also has a bare and a swapped version of each. Compare the white and navy sheets, the one-row 120 px keeper strip, the 96 px post silhouettes and the centre squares of the rooms.
- With `--only=grounds/ishtar-wide,posts/frontier-bar`, replace just those pictures. An unqualified name such as `core-bar` selects both the post and the room.
- With `--out=/tmp/second-export`, write a second copy for byte comparison. The exporter uses the pinned Sharp encoder with a fixed sequence of quality levels. It refuses missing or undersized masters, the wrong aspect ratio, bad transparency, out-of-bounds buildings, a post that floats above its ground line, a keeper off centre or with the boots at the wrong height, and files that cannot meet their weight.
- Run `pnpm exec vitest run src/lib/uncharted` after an export. The tests check the art against its table and include dressing in the byte totals. A street falls back to the list of doors if a picture fails in the browser.

## The Ring round the Earth

The Ring is the station in the painting at the foot of the homepage and in its film: one station, all the way round the Earth. In the game it is a model, drawn in the ship view and in Highport's arrival picture.

| What | Where |
| --- | --- |
| Height | 7,327 km over the ground, 13,698 km from the middle of the Earth. That is the height of the eight numbered berths, and nothing in the flights, the docking or the saves was moved for it |
| Great towers | One at each of the eight berths, under a saucer. A bridge leads from its foot to the station |
| Beside a berth | It passes 3.45 km on the side of the Earth and 2.9 km to the north, so it arches over the station with the Earth behind, as in the painting |
| The band | 300 m tall and 520 m deep, with a small tower every 10.5 km, and saucers and masts between them |
| Finished | 86 in 100. The rest is still being built, at 24 sites (below) |
| Elevators | One at each berth, 5.3 km past the great tower: the Plumb Line (below) |
| Flights | A ship that leaves a berth of the Earth takes an exit whose way is clear of the band, the great tower, the harbour, the elevator and the rafts of the building sites, mostly the next one, 33 minutes later (`throughRing` in `src/lib/flight/clear-of-ring.ts`). An exit that the captain chose is kept. Before that 1 in 14 departures for Mars and 1 in 8 for the balance point behind it went through, and of more than 700 checked since then none does. A ship that comes home from a balance point has only one exit, so fewer than 1 in 100 of those still pass through the band |

**The launch yard.** A new captain starts at the yard, whose orbit lies in the ecliptic and not over the equator like the berths. Until the captain comes to another berth the Ring is drawn through the yard, and from then on through the berths. No course leads back to the yard, so nobody sees it change.

**Look.** Pale steel in smooth plates, amber windows in the shade under its edge, galleries below, and red lamps on the masts. No blue and no cyan: those belong to the stations at the berths.

**Near and far.** The band is one shape from the berth to about 200 km, where it turns into a line with soft edges that never gets thinner than 2.2 pixels. What stands on it is drawn only as far as it can be seen: houses to 16 km, ribs and saucers to 21 km, small towers to 95 km. Each sinks into the band over the second half of that distance and is gone before it is left out, so nothing jumps. Tones run together before they get so thin that they would flicker. The Earth hides its far side, and in the shadow of the Earth only the windows and the Navy's lamps are left.

**Still being built.** The sites are listed in `ring-sites.ts` by the stage that closes them: the company of the game supplies four stages, and the view is told how many are done. With the first one the cranes, the rafts and their tugs beside the berths are gone. The sites are counted in joints from the first berth. Two lie at every berth, from 2 to 18 km on one side of the great tower and from 6 to 28 km on the other. Eight more are 670 to 2,300 km long, far from any berth, and are seen from high up as gaps in the line.

| What | How |
| --- | --- |
| The skin | The shader leaves plates out, more and more towards the middle of a site (`bareAt`). Some that are on have only their first coat. Behind the last of them a lattice of frames is left, which runs together into a dark band from about 60 km. The far line is fainter there and has hardly any lights. Nothing else on the Ring pays for this: only the band and the line are drawn with `SKIN` |
| Inside | Frames, braces, floors, a trunk and pipes, with welders and lamps (`bones`), drawn to 31 km |
| On it | Cranes that straddle the band and small towers that are half done. Houses, saucers and masts are left out there |
| Beside it | A raft with plates at each site by a berth, and six tugs that take them to the wall |
| Edges | The band is drawn with alpha to coverage, so that the edges of the holes stay smooth and nothing has to be sorted. Its blending leaves the alpha of the picture alone, or the rendered arrival picture would be see-through there |
| Near and far | What stands at a site shrinks to nothing before it is left out. Elsewhere a tenth is left, which hides in the band, but here the band is open |

**The Plumb Line, the elevator.** The Ring goes round in four and a half hours and the ground in twenty-four, so a cable from it cannot be tied to the ground. It hangs, and ends at the Bob, a station 100 km up. There it goes over the ground at about 2 km/s, a quarter of the speed of an orbit.

| What | Where |
| --- | --- |
| The head | A hall on the side of the band that faces the berths, under a headframe with a wheel. The cable runs over the wheel to a winch on the roof. Rails with a running light lead the cars out |
| The cable | 7,224 km long and 24 m wide. It is a tape that always faces the view, never thinner than about a pixel, and it goes to the middle of the Earth's disc. The Bob is the dot of light at its end |
| The cars | A hundred metres long, one every 44 seconds each way: down on the east side, up on the west. After about 90 km they turn into lights that run along the cable |
| From far off | Eight faint spokes inside the Ring, which fade out between 60,000 and 260,000 km |

**Norfolk, the harbour of the Navy.** Three kilometres from the great tower the Earth Navy has a grey quay on the side of the band that faces the berths, with three piers, a dry dock under two cranes and a tower. Every berth has one, and it is drawn within 52 km. It works all the time: wait at the berth and something takes off every minute.

| What | Where |
| --- | --- |
| At the piers | The carrier Yorktown (10), the assault ship Tarawa (4), two destroyers (73 and 61) and two attack boats (21 and 24). A third destroyer (88) is in the dock |
| Being built | The Hornet, the next carrier of the Yorktown class, on a raft at the east end: her stern is plated, her bow is only frames, and her island hangs from one of two gantry cranes |
| Under way | A destroyer (105) at 46 m/s, and four Yellowjackets at 210 m/s. Both stay clear of the station and the bridge. Of 489 flights to and from the Moon none came within 1 km of them |
| Flying | Four Yellowjackets from the Yorktown, one every 58 seconds: up on a lift, off the bow over the quay, round by the great tower, back over the stern into the lane and down on another lift. Two landers fly between the Tarawa and the quay |
| At work | Seven harbour boats in the channels, 14 carts on the quay and the piers, two cranes that go to and fro over the dock, and somebody who welds on the 88 |
| Lamps | `blink(when)` is a lamp that flashes in its turn, down the landing lane one after the other. `weld(n)` is a welder. Both grow with the distance, so they stay a dot of light from the berth. With reduced motion everything keeps still |
| The Roads | One level below the piers, three booms hold the second flight of the Navy, which is made for space. Each new ship lies beside the old one of her class: [norfolk.md](navy/norfolk.md). A ship is only there when her sheet says `ready`. Until then her arms wait with red lamps |
| Look | The US Navy of the sea: haze grey, red under the waterline, white numbers with a black shadow, yellow and white lines on dark decks, and the star on a blue disc |
| Paint | Painted lines lie in coats (`coat(n)`), and the shader lifts each coat by just more than the depth buffer can tell apart at that distance. Without it the letters flicker into the deck |

The five classes have pages in the encyclopedia. Nobody can buy or fly one yet.

**The bases of the Navy.** At the Moon, Mars, Callisto and Titan, and at Halfway, Magpie Bridge, O’Neill Yards and Cold Harbour, a base with ships of the second flight keeps station beside the berths: [bases.md](navy/bases.md).

**The view.** At the Earth's berths, and within 120 km of the Ring on the way out and home, the camera looks up at it from below (`ringEye`). `/admiral` has neither the Ring nor that view.

In the arrival picture it runs further back than beside a berth, so that a whole tower shows beside the wheel.

## Where to edit

| To change | Edit |
| --- | --- |
| A lot, a safe box, the canvas of a post or a figure, a weight | `src/lib/uncharted/port-kit.ts`, then write the templates again |
| The dress a port wears | `dressOf` in `port-kit.ts` |
| A colour of the palette | `palette` in `port-kit.ts`, the style block above, then write the templates again |
| How a template is drawn | `src/lib/uncharted/port-kit-sheets.ts` |
| The shape, the windows and the line of the Ring | `src/engine/uncharted/earth-ring.ts` |
| Where the Ring lies, and the view from below it | `src/engine/uncharted/ring-place.ts` |
| Where the Ring is still being built | `sites` in `src/engine/uncharted/ring-sites.ts`. No harbour, tower or elevator may lie in one: `ring-works.test.ts` checks it |
| What stands at a building site, the rafts and the tugs | `src/engine/uncharted/ring-works.ts` |
| The elevator and its cars | `src/engine/uncharted/ring-lift.ts`. The cable itself is `cableShader` in `earth-ring.ts` |
| The carrier that is being built at Norfolk | `src/engine/uncharted/navy-slip.ts` |
| The ships of the Navy | `src/engine/uncharted/navy-ships.ts`, their sizes in `src/lib/world/navy.ts`, their pages in `src/data/starhood/navy.ts` |
| The second flight of the Navy, made for space | `docs/navy/README.md` |
| The harbour Norfolk and who lies there | `src/engine/uncharted/navy-yard.ts` |
| The Roads, and which ship of the second flight lies where | `booms` and `holds` in `src/engine/uncharted/navy-roads.ts` |
| What moves about the Roads | `src/engine/uncharted/navy-roads-work.ts`. `navy-roads.test.ts` checks both |
| The eight bases away from Norfolk | One file each in `src/engine/uncharted/navy-bases`, and their sheets in `src/lib/world/navy-bases.ts` |
| Where the harbour hangs, and the rounds of the destroyer and the fighters | `src/engine/uncharted/navy-patrol.ts` |
| What moves about the harbour, and its ways | `src/engine/uncharted/navy-work.ts`: a list of stops for each, checked by `navy-work.test.ts` against everything that stands there. `navy-routes.ts` turns the list into a way |
| What no flight may pass through | `ringWorks` in `src/lib/flight/clear-of-ring.ts` |
| The Ring in Highport's arrival picture | `ring` in `src/engine/uncharted/port-scene.ts`, then `node --import tsx scripts/uncharted-pictures.ts --only=highport` |
| A port's places, names and keepers | `src/lib/uncharted/towns.ts` |
| Local freight and work on the quay | `src/lib/uncharted/street.ts` |
| The street buttons and name plates | `src/components/uncharted/Street.tsx` and `street.css` |
| Berths, lift and conversations | `src/lib/uncharted/stations.ts`, `src/components/uncharted/StationMap.tsx`, `station.css` and `art.tsx` |
| Ship interiors, captain dialogue and fuel transfers | `src/lib/uncharted/captains.ts`, `fleet-orders.ts`, `shipboard.ts`, `src/components/uncharted/Bridge.tsx`, `bridge.css` and `play.ts` |
| WebP export and review sheets | `scripts/uncharted-kit.ts` and `scripts/uncharted-review.ts` |
