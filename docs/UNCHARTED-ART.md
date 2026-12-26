# The port kit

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

![Colours, line, light and scale](uncharted-art/sheet.png)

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

| Dress | Looks like |
| --- | --- |
| core | clean plate, ivory and navy, brass and glass |
| works | girders, heat-stained steel, ochre, work lamps |
| frontier | patched panels, canvas awnings, strung lamps, stalls |

A claims office stands only at Occator, Rheasilvia and Pallas, so the core dress has five posts and the other two have six.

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
| [`template-post`](uncharted-art/template-post.png) | the canvas of a post, 768 × 768: the ground line 700 px down, the door's middle 384 px across, the keeper's middle 540 px across, and the box no solid part may leave (24 to 744 across, 40 to 700 down) |
| [`template-figure`](uncharted-art/template-figure.png) | the canvas of a figure, 480 px high: head heights, the middle line, the boots |

They are drawn from the table in code. After a change there, write them again:

```bash
node --import tsx scripts/uncharted-kit.ts --templates
```

## Files

| Asset | Folder in `public/uncharted` | Name | Full | Small | Count |
| --- | --- | --- | --- | --- | --- |
| Ground | `grounds` | `<port>-wide`, `<port>-tall` | 1920 × 1080 or 1080 × 1920, 400 kB | half each way, 150 kB | 18 |
| Post | `posts` | `<dress>-<place>` | 768 × 768, clear, 90 kB | 384 × 384, 35 kB | 17 |
| Keeper | `keepers` | `<keeper>` | 480 high, clear, 60 kB | 240 high, 20 kB | 30 |
| Prop | `props` | `<name>`, `<dress>-filler` | 384 × 384, clear, 30 kB; a filler as a post | half each way, 10 kB | 15 |
| Room | `rooms` | `<dress>-<place>` | 1280 × 720, 180 kB | 640 × 360, 60 kB | 17 |

That is 97 paintings in 194 files. The weights are the most a file may have. A port's street loads under 500 kB on a phone and under 1.4 MB on a big screen.

The twelve props are `pods`, `crates`, `lamp`, `bench`, `planter`, `drum`, `cart`, `railing`, `lamp-string`, `notice-stand`, `walkers-a` and `walkers-b`.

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

**Every request carries two pictures for reference**: the approved Highport ground and one approved post. Until there are approved ones, it carries the sheet of colours and the template of the kind asked for.

**A picture is sent back** when it has:

- letters or digits anywhere, a logo or a flag;
- a side wall on a post, or a post seen from an angle;
- a shadow that falls to the left, or one cast on a wall or a floor beyond the thing itself;
- pure black, photo texture, or the smooth shading of a 3D render;
- a person in a post's door or in a room;
- anything from an existing game, show, film or artist.

**Cutting out.** A post, a keeper and a prop are asked for on a plain flat ground of one colour that is not in the palette, or on a clear ground where the tool has one. Take the ground away, lay the picture on its template, and look at its edge on white and on navy. A pale or dark rim means the cut is not clean.

## From a painting to the page

One script does it: `scripts/uncharted-kit.ts`. It needs `cwebp` and `dwebp` (`brew install webp`) and `rsvg-convert` (`brew install librsvg`).

1. **Paint on the template**, at the picture's size or larger, and save each master as a PNG. A master is filed as its picture is: `grounds/highport-wide.png`, `posts/core-bar.png`, `keepers/odile-brandt.png`, `props/pods.png`, `rooms/core-bar.png`. The masters stay outside the repository.
2. **Size them** into `public/uncharted`, the full and the small WebP of each:

   ```bash
   node --import tsx scripts/uncharted-kit.ts --from=<folder of masters>
   ```

   Each picture is written at the best of five qualities that fits its weight. The same masters give the same bytes. `--only=posts`, `--only=core-bar` or `--only=posts/core-bar` does a part.
3. **Look at them** on sheets: each port whose ground is painted, put together wide and tall as the page will, and each kind of picture side by side on white and on navy.

   ```bash
   node --import tsx scripts/uncharted-kit.ts --review=<folder for the sheets>
   ```

   What is not painted yet shows as the template's outline, so a port can be looked at while it is being made.
4. **Add the port** to `painted` in `port-kit.ts` when its ground, posts and keepers are all in. The page shows the street for a painted port and the list of doors for the rest. A port added too soon fails a test that names each file it lacks.

A picture that breaks a rule is refused by name and not written:

| Refused | Why |
| --- | --- |
| A master smaller than its picture, or of another shape | a picture is never made larger or stretched |
| A figure wider than 260 px at 480 high | it would not fit beside a door |
| A picture too heavy at the lowest quality | the weights in the table above |
| A post, a keeper or a prop with a filled corner | it was not cut out |
| A post or a filler solid outside 24 to 744 across and 40 to 700 down | it would cover its neighbour or its name. The outer line may lie across the ground line |
| A post or a filler that does not reach the ground line, or whose shadow runs below 730 | it would float over its lot |
| A keeper whose boots are not at 472 px, or who does not stand in the middle | it would not stand at the door |

`port-kit.test.ts` holds every file in the kit's folders to its row all the same: a name the table knows, its pixels, clear or solid, and its weight.

## Where to edit

| To change | Edit |
| --- | --- |
| A lot, a safe box, the canvas of a post or a figure, a weight | `src/lib/uncharted/port-kit.ts`, then write the templates again |
| The dress a port wears | `dressOf` in `port-kit.ts` |
| A colour of the palette | `palette` in `port-kit.ts`, the style block above, then write the templates again |
| How a template or a review sheet is drawn | `src/lib/uncharted/port-kit-sheets.ts` |
| What a finished picture is refused for | `src/lib/uncharted/port-kit-export.ts` |
| A port's places, names and keepers | `src/lib/uncharted/towns.ts` |
