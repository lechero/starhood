# The Black Ship in Starhood

A fan study of *The Black Ship, Book one* by [u/EkhidnaWritez](https://www.reddit.com/user/EkhidnaWritez/), read aloud by [SciFi Stories](https://www.youtube.com/watch?v=YWEGUfIptxI): 25 chapters, 11 hours 33 minutes. The story, its names and its world belong to the author. The models, drawings, words and rules here are ours.

**The author has not been asked yet. Until there is a yes, players never see any of this.** It shows in development only. The switch is `waiting: true` in [`src/data/black-ship/universe.ts`](../../src/data/black-ship/universe.ts). It covers the encyclopedia pages, it keeps the new parts out of shops and recipes, and it leaves all of it out of a production build. For that to work, **every file about this universe has `black-ship` in its path**. [A universe can wait](../ENCYCLOPEDIA.md#a-universe-can-wait) has the rules.

## What is where

| File | What it answers | How it is made |
| --- | --- | --- |
| [evidence.csv](evidence.csv) | How do you know? One fact in a row, with chapter and time | By hand |
| [book-two.md](book-two.md), [evidence-book-two.csv](evidence-book-two.csv) | What does Book two add? **All spoilers** | By hand |
| [book-three.md](book-three.md), [evidence-book-three.csv](evidence-book-three.csv) | What does Book three add? **All spoilers** | By hand |
| [scale.md](scale.md), [line-up.svg](line-up.svg) | How large is every ship, and why? | From the size table |
| [species.md](species.md) | How large are a seat, a door and a deck for each people? | By hand |
| [fleets.md](fleets.md) | Who are the sides, which ships do they have, and do their fighters fit inside? | From the page data |
| [battles.md](battles.md) | Who fought whom, with how many ships, and what happened? | From the page data |
| [names.md](names.md) | How is it spelled? | By hand, and a test reads it |
| [questions.md](questions.md) | What do we not know? | By hand |
| [art-direction.md](art-direction.md) | Colors, shapes, lights, and what never to draw | By hand |
| [fitting.md](fitting.md) | Does this part go on that ship, and does the balance hold? | From the fitting rules |

After a change to a ship, a part or a page, run these:

```bash
node --import tsx scripts/black-ship-scale.ts
node --import tsx scripts/black-ship-casebook.ts
node --import tsx scripts/fitting-table.ts
```

## In the code

- Sizes: `src/engine/black-ship-fleet.ts`. No length is typed anywhere else.
- Hulls: `src/engine/black-ship/`. `<ship>.data.ts` holds the mounts, `<ship>.ts` builds the shape, and `hulls.ts` lists them. The kits are shared shapes for one side.
- Second looks: `wounds.ts` is what a battle did to a ship, `company.ts` is who flies or lies beside her, and `looks.ts` is other paint, another state or a small thing that belongs to her. A line in one of these files gives her page a button.
- Parts: `src/lib/fitting/components/black-ship/`, with `universe: 'black-ship'`. Their models are in `src/engine/fitting/parts/black-ship/`, and their drills in `black-ship-drills.ts`. They fit on every ship of the game that has the right mount. How mounts work is in [HARDPOINTS.md](../HARDPOINTS.md).
- Pages: `src/data/black-ship/`. Their drawings are in `src/components/encyclopedia/scenes/black-ship/`.
- The ships are guests. They are in the encyclopedia, on the fitting screen and on the weapons range. None is in `capitals`, so none ever flies on a live chart.

## Rules

1. **A printed size beats a drawing.** Several official sheets are not drawn in the shape of their own numbers. The number sets the box, and the drawing sets the look inside it.
2. **Own words, own shapes.** No sentence of the story, no caption file, no picture, texture or outline from the wiki. A link is enough.
3. **Every fact says how sure it is:** stated, wiki, measured, worked out, or ours.
4. **Spoilers stay covered.** `book` is the number of the book that something gives away. `book: 1` hides how Book one ends, 2 and 3 hide what those two books tell, and 4 hides what only the wiki tells about later ones. A ship says it in the size table, as `spoiler`.
5. **Nobody knows who built the black ships.** No page guesses.

## How it was read

All 25 chapters of automatic captions were read from start to end by four readers, and a script checked that every time exists. Book two, chapters 26 to 50, was read in the same way, from about 36 hours of video, and Book three, chapters 51 to 59, from almost 19. Book four starts at chapter 60, and nobody has read it yet.

**Nobody has compared the numbers with the written chapters yet.** That needs a person in a normal browser, because Reddit refuses automatic readers. The wiki refuses them too, since the day of the first reading.
