# The encyclopedia

`/encyclopedia` has a page for everything in Starhood: ships, small craft, ship parts, stations, outposts, ports, worlds, companies, governments, navies, clans and species. The pages come from four universes: Starhood’s own Sol, the Frontiers Saga, Expeditionary Force and The New Species. A fifth, The Black Ship, waits for its author and shows only while we work on it.

Every universe has one page about itself, at `about/<universe>`. All of them have the same headings: what it is about, where to begin, whose it is, what is ours, how sure we are, and how to read without spoilers.

## Using it

When you open a reference from [Admiral](ADMIRAL.md), the return link keeps the ship and range you were following through searches and comparisons. A direct link still returns to Vessel. Trying parts here leaves the flight and hangar inventory unchanged.

- **Search** looks at names first, then other names, then the text. Small typing mistakes are fine. A ship without a page of her own is found on the page of her class: search `Big Mac` and the Ruhar assault carrier opens at her name. Press `/` to go to the search box.
- **Filter and sort** narrows the list by kind, universe and maker, and sorts it by kind, name or size.
- **The address holds everything**: the page, the search and the filters. Copy it to share what you see. Old links such as `/encyclopedia?object=avendahl` still work, and so do those to a page that has moved.
- **How far I’ve read**, at the top of every page, covers what turns up later in the books. Expeditionary Force and The New Species each have their own setting. Covered text is not on the page at all until you ask for it, and the search does not find it. The choice stays on your device. A story between two books has a number between theirs, such as 3.5.
- **Scale** lays another ship beside her, seen from above. **Beside** has the ships of every universe, up to 250 times longer or shorter. Zoom in and the camera moves to the smaller one.
- **Docking** is a view on the page of every ship that lists docking bays or a hangar. Ships of Expeditionary Force, The New Species and The Black Ship have them. Pick a guest from any of the universes and move the slider to bring her in. If she does not fit, the page says why.
- **Try parts**, on a ship with free mounts, opens the fitting screen. **Try it on a ship**, on the page of a part, puts it on the smallest ship that can take it.
- **Wake it** opens up a ship that sleeps. The slider beside it goes through the change by hand.
- **The marks beside facts** say how sure each one is, and where in the story it is said. Tap a mark to read what it means. The size under a name has the same mark.
- On a phone, **Browse**, the search box and the kinds on the front page open the list over the page. The list is a step of its own: going back from a page returns to the place in the list where you left it, and going back once more closes it.
- On a phone, everything that works the model is in rows under it. Drag sideways to turn it, pinch to zoom, and swipe up to go on to the words. With the phone on its side, the model stands beside the words.

Three charts are under **Overviews**: who serves whom, how tall everyone is, and ships to scale. The last two show every universe or the one you pick. The page of a people has the line-up of its own series, and the page of a power or a people with two ships or more lists its fleet on one scale.

## Where things are

| What | Where |
| --- | --- |
| The page | `src/routes/encyclopedia.tsx`, `src/components/encyclopedia/` |
| Every entry in one list | `src/engine/encyclopedia.ts` |
| Entries for each universe | `encyclopedia-starhood.ts`, `encyclopedia-frontiers.ts`, `encyclopedia-exforce.ts`, `encyclopedia-new-species.ts`, `encyclopedia-black-ship.ts` |
| The page of a ship from a web story | `encyclopedia-web-story.ts` |
| The page of a universe about itself | `encyclopedia-introduction.ts`, with its text in `src/data/<universe>/introduction.ts` |
| The universes: names, books, credits and spoilers | `src/lib/encyclopedia/universes.ts` |
| What a page can say, and the marks | `src/data/encyclopedia/page.ts` |
| Text about Starhood’s powers, navies, ports and ship classes | `src/data/starhood/` |
| Text about the Frontiers powers | `src/data/frontiers/` |
| Text about Expeditionary Force | `src/data/exforce/` |
| Text about The New Species | `src/data/new-species/` |
| Text about The Black Ship, and its row in the table of universes | `src/data/black-ship/` |
| How a universe stays out of the live site | `scripts/waiting-universes.ts`, `src/lib/encyclopedia/stand-in.ts` |
| Pages of the ship parts | `src/engine/part-pages.ts` |
| Search | `src/engine/encyclopedia-search.ts` |
| Links from the rest of the game | `src/engine/encyclopedia-links.ts`, `src/components/ui/EntryLink.tsx` |
| The 3D stage | `src/components/encyclopedia/Stage.tsx`, `src/engine/encyclopedia-view.ts` |
| Drawings that explain an idea, a battle or a place | `src/components/encyclopedia/Scene.tsx`, `scenes/<universe>/` |
| The one stage for every ship of the books | `src/engine/ship-stage.ts`, `src/engine/ship-stage/` |

## Rules

- **No 3D code in the list.** The words load first and the stage loads after them. Nothing that `src/routes/encyclopedia.tsx` imports directly may import three.js. A test walks the imports and fails if something does.
- **The outlines load after the words too.** They are drawn from the models. Run `node --import tsx scripts/silhouettes.ts <id>` when a model changes, or without an id for all of them. That takes a few minutes.
- **The small pictures of the list** are in `public/encyclopedia/index`. A test fails when a page with a model has none. Start the dev server, run `node --import tsx scripts/pictures.ts public/encyclopedia/index <address of the dev server>` and open `http://localhost:3999/?ids=<id>&w=720&h=480&small=180` in a browser. `ids=index` takes them all.
- **Write a link once**, on the page where it fits best. The other page shows it by itself, in its own words. `reverse` in `page.ts` has the pairs.
- **A fact from a book needs a `tier`**, and a page with such facts needs a source. Use `ours` for what we made up. Where the source gives a chapter and a time, put them in `at`.
- **Use the same words for the same thing.** `Length`, `Diameter` or `Height` says what was measured, and the tier says how sure it is. `Weapons` is what the source says and `Weapons on our model` is what we built. The section about our design is `Our model`. Other ships of a class go in a list made with `classmates`, never in a fact. A test fails on the old words.
- **Give a spoiler its book number**: on a page, a fact, a section, a name or a link. If the name of a covered page is in an open text, a test fails.
- **A universe can wait.** With `waiting: true` in its row, it shows only while we work on it. A visitor to the live site sees none of it, and none of it is in the scripts the site sends. [How that works](#a-universe-can-wait) is below.
- **Write in your own words.** Link to pictures and never copy them.
- **To link from a screen of the game**, use `<EntryLink id={powerPage(id)} about={name}>`. It opens in a new tab, so the flight goes on.

- **Nothing out of sight on a phone.** The rows under a model wrap, and no page is wider than the screen. Give a new control a place in the bar of `Stage.tsx`, not over the picture, and look at it at 320 and 375 pixels wide and with the phone on its side. Try it in Safari too: it scrolls to a box that takes the focus, and paints a canvas over its neighbors, where Chrome does neither.

## Adding a page

A new class, port, power, station or capital gets a page by itself, because the lists are built from the game’s own tables. A test fails until its text is written. For a new organisation, add a record to a file in `organisations/`. For an Expeditionary Force ship or species, see [EXFORCE-FLEET.md](EXFORCE-FLEET.md).

All text has one shape, `Article`: a summary, facts, sections, names, links and sources. `fromArticle` in `encyclopedia-entry.ts` joins it with what a table already knows.

### Adding a universe

1. Give it a row in `universes`, with its books if it has something to give away.
2. Write `src/data/<universe>/introduction.ts` and add it to the table in `encyclopedia-introduction.ts`. The type check fails until you do.
3. Write its entries in `src/engine/encyclopedia-<universe>.ts` and add them to `pages` in `encyclopedia.ts`. A story with a table of sizes, like The New Species, can use `storyShip`.

When a page gets another address, put the old one in `moved` in `encyclopedia-links.ts`.

### A universe can wait

The Black Ship waits until its author says yes. The switch is one line, `waiting: true`, in `src/data/black-ship/universe.ts`. While it stands there:

- **The development server and the tests show everything.** Nothing is different for us.
- **A production build never reads the universe.** Every import with `black-ship` in its path gets `stand-in.ts`, which has the same names with nothing in them. The plugin is in `scripts/waiting-universes.ts`.
- **The build then searches its own output** for names that only this universe has: the scripts, the workers, the styles, the names of the files and the public folder. When it finds one, it stops and says where. So a deploy stops too.
- **The pages hide it as well.** `isOpen` keeps it out of every list, search and count. `black-ship-pages.test.ts` sees to it.

What this asks of you:

1. Put everything about the universe in a file or a folder with `black-ship` in its name: text, tables, hulls, parts, drills, drawings and outlines. Shared code only imports lists and tables from there, and adds them to its own.
2. When shared code imports a new name from there, give `stand-in.ts` the same name with an empty value. The build stops until you do.
3. When a page is about something new, one of its words must be in `names` in `waiting-universes.ts`. `stand-in.test.ts` fails when a page has none of them, or when a page of another universe has one.

When the author says yes, take the line `waiting: true` away. The next build has everything. `thumb.test.ts` then asks for the small pictures of its pages, which are not in `public/` until that day.

To let another universe wait, put `waiting: true` in its row, move it behind its own name in the same way, and give it a row in `waiting-universes.ts`.

### What a new universe gets by itself

These read the entries, whatever universe they are from. Do not build one of them for a single series.

| What | It needs | Where |
| --- | --- | --- |
| A place in the line-up of heights | `height` with its tier, or a cut-out picture ([how to take one](LIVING-MODELS.md#pictures)) | `LineUp.tsx`, `pictures.ts` |
| A fleet on the page of a power or a people | links from its ships, and their lengths and outlines | `FleetList.tsx` |
| A seat beside any ship, in **Scale** and in **Docking** | a length, and a kind of model that `anyShip` can build | `company.ts`, `any-ship.ts`, `pair-view.ts` |
| An emblem in the list and on the stage | `emblem`, and `source: { emblem }` when it is the picture of the page | `emblem.ts`, `emblem-view.ts` |
| A drawing that answers in place of a model | `source: { scene, topic }`, and the drawing in `scenes/<universe>/` | `Scene.tsx`, `scenes/` |
| The buttons under a standing figure | `figureOffer` in what its view offers | `exhibit.ts` |
| A row in **How far I’ve read** | `books` in its row of `universes` | `reading.tsx` |

### The stage for ships

Every ship of Expeditionary Force, The New Species and The Black Ship is shown by one stage. The stage knows nothing of a fleet. It reads one record, `ShownShip` in `ship-stage/shown.ts`: her shape and skin, her lamps, her close views, her looks, her guns, and her docking bays if she has any.

| File in `src/engine/ship-stage/` | What it does |
| --- | --- |
| `from-exforce.ts`, `from-library.ts` | Turn the model of a fleet into a `ShownShip`. A new fleet needs a file like these and no viewer |
| `performer.ts` | Dresses her in the look the reader picked, and plays whatever fires, burns, turns or hides |
| `docks.ts` | Her clamps and landing places, and one guest on the way in. Any ship with `bays` gets the **Docking** view |
| `pier.ts` | Where the camera stands to watch a guest come in. It takes the first place from where the ship herself hides neither the way in nor the guest |
| `clamp-styles.ts` | The paint of the clamps of each fleet in The New Species. Those of The Black Ship are in `src/engine/black-ship/clamps.ts` |
| `bay-room.ts` | Measures the room of a bay and its way in. The stage keeps vents, masts and deckhouses out of both, and the tests measure walls with it |
| `dressing.ts`, `damage.ts`, `others.ts` | Moving parts and people, wounds and dead lamps, other ships in the picture |
| `yardstick.ts`, `jump.ts` | Something we know beside her, and the flash she arrives in |

`ship-stage.ts` itself has the camera, the light and the stars. Everything is in units of the hull: 400 long, bow at +X, +Y to port, +Z up. A look says only what differs from the ship as she is, and the first look differs in nothing.

### Give a ship a docking bay

What a bay, a port, a clamp and a lane are is in [EXFORCE-FLEET.md](EXFORCE-FLEET.md#docking). A ship of The New Species or The Black Ship gets her bays in one of three ways:

1. **From her parts.** A ship with a shuttle bay, a fighter bay, a fighter deck or a shuttle hall in her fit has landing places already. `src/engine/fitting/landings.ts` knows the free floor of each part. Give her a `guest` in her `.data.ts` file, and that is all.
2. **From her own shape.** List `bays` in her `.data.ts` file. `hangar` and `dock` in `src/engine/bay-rows.ts` turn the size of an opening in meters into bays. `fieldHangar` does it for a hangar mouth of The Black Ship. `kitHangar` and `kitDock` do it for a dock of The New Species.
3. **From another look.** If her docks are full or shut as built, give her a look with a shape of its own, and list the `bays` there. `docked` says which ships are home in that look.

Measure the opening in the model. Do not take the size from the books, and never make a guest smaller. If a ship does not fit, the page says why, and that is the right answer.

`guest` is the one that comes to dock before the reader picks another. `bays-new-species.test.ts` and `bays-black-ship.test.ts` check every bay against the real mesh: the room and the way in are free, no two rooms overlap, a craft has a floor to stand on, and her usual guest and the craft that her page gives her fit. Craft that are too large for their own ship are listed in the test with the reason. To see many docks at once, start `scripts/pictures.ts` and add `&detail=Docking&approach=1` to the address.

Emblems are plain shapes in a 64 × 64 square, in one colour. The shade `line` draws a path as a line of one weight. Check them small and large with `node --import tsx scripts/emblems.ts <output.svg> <data file>`.
