# Sculpting a people

A people in the encyclopedia is a body in the round that breathes, blinks and
looks about. Nobody draws it in another program and nothing is downloaded: a
body is a file of lumps that melt into each other, and the page turns it into a
surface in a few seconds.

Start from two finished ones: `src/engine/new-species/people/urakari.ts` for
somebody upright in clothes, and `gont.ts` for another build, with fur.

## The files

| File                                     | What it holds                                                                       |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/engine/life/body.ts`                | What a body is made of. Read this first                                             |
| `src/engine/life/clay.ts`                | The lumps: `limb`, `ball`, `box`, `ring`, `over`, `keep`                            |
| `src/engine/life/anatomy.ts`             | `person()`: torso, arms, hands, legs and feet by human proportions, a stance, claws |
| `src/engine/life/cloth.ts`               | `folds()` for cloth, and `noise()`                                                  |
| `src/engine/life/paint.ts`               | `mixed()` between two colors, and the soft `step()`                                 |
| `src/engine/life/bake.ts`, `coat.ts`     | From lumps to a surface, and hair and feathers on it                                |
| `src/engine/life/skins.ts`               | How each surface takes light                                                        |
| `src/engine/life/figure.ts`, `studio.ts` | The joints and the eyes, and the room with its lamps                                |
| `src/engine/life/bodies.ts`              | The list. A body is in the encyclopedia as soon as it is here                       |

## Rules of the space

- Meters. The floor is y = 0, up is +Y, the body faces +Z, and +X is its own left.
- `both: true` draws a lump on both sides. Joints end in `.l` and `.r`, and the
  mirrored lump takes the other one.
- Lumps melt in the order they are written. `k` is how far, in meters: 0.05
  for a thigh into a hip, 0.004 for a lip. `cut: true` carves instead.
- A joint's parent comes before it in the list.

## What makes it good

1. **Start from the evidence.** `docs/new-species/species.md` and the two
   evidence files say what the story says. All of that must show. What the
   story leaves open is ours, and a comment at the top of the file says so. Never copy fan art or a picture
   from a channel, a film or a game.
2. **The outline first.** Look at the whole body before any detail. It must be
   clear who this is from the outline alone.
3. **Hold the arms out.** `person()` does. Cloth and fur tear when a limb is
   sculpted against the body. `stance` brings the arms down.
4. **Give the face its own box** in `fine`, with cells of 0.0035 to 0.0045. The
   body needs no more than 0.007 to 0.011.
5. **Real structure in the head**: a skull, then brow, cheek and jaw, then
   sockets that are cut, then the eyes. Lids that match the skin. Eyes sit in
   the head and do not float on it.
6. **Color from `tint`**: large patches, then small ones, darker above and
   paler below, darker in the folds. Never one flat color.
7. **Crisp lines from `trim`**, not from paint. Paint is as coarse as the net.
8. **Clothes** are `over` the skin with `folds`, a filler lump or two so that
   they hang from the chest, and `keep` for where they end. List them in
   `under` of what they cover.
9. **Fur and feathers** follow `flow`. A limb sets it from its first point to
   its last, so a neck that is drawn upward needs `flow` pointing down.
   `coat` on a lump is the length there, from 0 to 1. Around eyes and mouth it
   is short.
10. **Life**: breathing, a slow look about, one small habit of its own. Slow
    and small. `sudden` is for a twitch.

## Checking

```sh
node --import tsx scripts/people-check.ts urakari
```

It names every problem, the time and the triangles. Aim for 4 seconds and stay
under 250,000 triangles without the loose hair. The slowest today is the human
with 6 seconds. A reader waits less, because three workers share the layers. Then look at it at
`/encyclopedia?object=species/tns-urakari`: whole, every close look, from
behind and beside a human.

`src/engine/life/bodies.test.ts` checks a coarse net of every body with each
test run.

## Traps

- A wall thinner than about 1.6 cells tears. Make it thicker, or paint it on
  what lies beneath.
- `under` leaves out whole cells, so the skin ends in steps at an open edge. Put
  a hidden layer just inside the cloth, as the birds do with `lining`, or hide
  no skin there.
- A lump inside `over` does not take the settings of `with()`. Give it its own.
- `solid` has no `both`. Write the lump twice.
- Where many soft lumps meet, their paint blends to a gray. Color by position in
  `tint` instead.
- Glass ignores what `trim` raises.
- Strands of fur are thinner than a pixel from afar. `skins.ts` then shows their
  average, so look at the coat from near and from far before you change a paint.

Shared parts: `bird.ts` has feathers, wings and feet, `arthropod.ts` has shells
and jointed limbs, and `human.ts` has the face, hair and smooth sleeves that the
Duii and the Iselin use too.

## Pictures

The height line-up shows a picture of every people of every series, cut out and
in true proportion. The page also shows it while the figure is being sculpted. A test
fails when a picture and its body differ in height, but it cannot see a new
color. So take them again after a change:

1. Start the dev server.
2. Run `node --import tsx scripts/pictures.ts public/encyclopedia/line-up`. Add
   the address of the dev server when it is not `http://localhost:3002`.
3. Open `http://localhost:3999/?ids=all-people&cut=200` in a browser with a
   graphics card, and wait for "Done".
4. Move `line-up.json` from that folder to `src/data/encyclopedia/`. It holds only
   the peoples you took, so after a few of them, copy their lines into the old file.

## Phones

A phone gets a net that is 1.35 times coarser and 12 layers of fur in place of 26. Both numbers are at the top of `src/engine/figure-view.ts`.

## A body that nobody described

The Uluna and the Dorin have no body in the story. We show clothes that hide
everything, and the page says that the clothes are ours. Such a people has no
height on its page, and the line-up says "Body not described". Never hint at a
body under the cloth.
