# The encyclopedia

`/encyclopedia` has a page for everything in Starhood: ships, small craft, stations, outposts, ports, worlds, companies, governments, navies, clans and species. The pages come from three universes: Starhood’s own Sol, the Frontiers Saga and Expeditionary Force.

## Using it

- **Search** looks at names first, then other names, then the text. Small typing mistakes are fine. A ship without a page of her own is found on the page of her class: search `Big Mac` and the Ruhar assault carrier opens at her name. Press `/` to go to the search box.
- **Filter and sort** narrows the list by kind, universe and maker, and sorts it by kind, name or size.
- **The address holds everything**: the page, the search and the filters. Copy it to share what you see. Old links such as `/encyclopedia?object=avendahl` still work.
- **I have read to** covers what turns up later in the Expeditionary Force books. Covered text is not on the page at all until you ask for it, and the search does not find it. The choice stays on your device. The two Mavericks novels count as 8.5 and 9.5.
- **Docking** is a view on the page of every ship with docking bays or a hangar. Pick a guest from any of the universes and move the slider to bring her in. If she does not fit, the page says why.
- **The marks beside facts** say how sure each one is. Tap a mark to read what it means.
- On a phone, **Browse** opens the list over the page and keeps its place when you close it.

Three charts are under **Overviews**: who serves whom, how tall everyone is, and ships to scale.

## Where things are

| What | Where |
| --- | --- |
| The page | `src/routes/encyclopedia.tsx`, `src/components/encyclopedia/` |
| Every entry in one list | `src/engine/encyclopedia.ts` |
| Entries for each universe | `encyclopedia-starhood.ts`, `encyclopedia-frontiers.ts`, `encyclopedia-exforce.ts` |
| What a page can say | `src/data/encyclopedia/page.ts` |
| Text about Starhood’s powers, navies, ports and ship classes | `src/data/starhood/` |
| Text about the Frontiers powers | `src/data/frontiers/` |
| Text about Expeditionary Force | `src/data/exforce/` |
| Search | `src/engine/encyclopedia-search.ts` |
| Links from the rest of the game | `src/engine/encyclopedia-links.ts`, `src/components/ui/EntryLink.tsx` |
| The 3D stage | `src/components/encyclopedia/Stage.tsx`, `src/engine/encyclopedia-view.ts` |

## Rules

- **No 3D code in the list.** The words load first and the stage loads after them. Nothing that `src/routes/encyclopedia.tsx` imports directly may import three.js. A test walks the imports and fails if something does.
- **The outlines load after the words too.** They are drawn from the models. Run `node --import tsx scripts/silhouettes.ts <id>` when a model changes, or without an id for all of them. That takes a few minutes.
- **Write a link once**, on the page where it fits best. The other page shows it by itself, in its own words. `reverse` in `page.ts` has the pairs.
- **A fact from a book needs a `tier`**, and a page with such facts needs a source. Use `ours` for what we made up.
- **Give a spoiler its book number**: on a page, a fact, a section, a name or a link. If the name of a covered page is in an open text, a test fails.
- **Write in your own words.** Link to pictures and never copy them.
- **To link from a screen of the game**, use `<EntryLink id={powerPage(id)} about={name}>`. It opens in a new tab, so the flight goes on.

## Adding a page

A new class, port, power, station or capital gets a page by itself, because the lists are built from the game’s own tables. A test fails until its text is written. For a new organisation, add a record to a file in `organisations/`. For an Expeditionary Force ship or species, see [EXFORCE-FLEET.md](EXFORCE-FLEET.md).

Emblems are plain shapes in a 64 × 64 square, in one colour. Check them small and large with `node --import tsx scripts/emblems.ts <output.svg> <data file>`.
