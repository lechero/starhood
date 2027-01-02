# EAS Kearsarge, assault ship (`tarawa-ii`)

A block of flats with engines. At first sight she is a US Navy assault ship: a straight deck with spots for landers, a long low island with two towers, a gate in the stern and a big white 3. At second sight her sides are full of lit alcoves with landers in them, her drives stand on either side of the gate, and her belly is a working side.

**The numbers can be counted.** The sheet says 12 Mudskippers. Eight are in their alcoves, three stand on the deck (spots 2, 5 and 7) and one waits in the dock. For each of the four that are out there is an empty alcove with her outline on the floor. If you move one, move both: `away` in `tarawa-ii.ts` and `landed` in `tarawa-ii-deck.ts`.

## What stands where

A unit is 2.67 m. Stations run from 0 at the stern to 240 at the bow.

| Part | Where | File |
| --- | --- | --- |
| Alcoves, six a side, even numbers to port and odd to starboard | stations 78 to 181, 20.6 apart | `tarawa-ii.ts` |
| Three rows of windows over each alcove, a folded radiator between ribs of armor under it | the same stations | `tarawa-ii.ts` |
| Dock, 40 units deep, with the gate let down, trucks and her name | stations 5 to 64 | `tarawa-ii.ts` |
| Two drive blocks of two bells each, with the star and a grille | stations 2 to 60, y ±27 | `tarawa-ii.ts` |
| Ten belly hatches in five pairs, three open with twelve pods in each | stations 74 to 146 | `tarawa-ii.ts` |
| The lookout: a room with windows under her, where somebody watches what falls | station 170 | `tarawa-ii.ts` |
| A lit walk right round her under the edge of the deck, 1.4 km | z 12.4 | `tarawa-ii-deck.ts` |
| Deck with eight numbered spots, two lifts at the edge, two missile boxes | z 18 | `tarawa-ii-deck.ts` |
| Island with two towers and a glass balcony | stations 80 to 161, to starboard | `tarawa-ii-deck.ts` |
| Six close-in guns: four at the corners of the deck, two under her | stations 27, 218, and 58, 188 | both |
| Anchors, for rocks | station 222, both bows | `tarawa-ii.ts` |
| Parts that she has many of, each with a lean version for the harbor | | `tarawa-ii-parts.ts` |

**Collars** for the harbor: stations 64.6 and 194, both sides, y ±31.3, z -7, radius 2.2. An arm can come straight in from the side. Keep arms and hoses clear of the alcoves between them, because landers swing out there.

## Numbers

| | |
| --- | --- |
| Triangles in `display` | 44,432 of 60,000 |
| Triangles in `flight` | 7,768 of 8,000. In the alcoves each lander is a box with two eyes and four drums (`sleeper`) |
| Size | 632 m long, 217 m across with the lifts, 144 m up to the masts and 92 m down to the open hatches. Her `room` is 220, 150 and 120 |

## What I would do next

- Let a lander leave. The arms, the empty alcoves and the jump of the Mudskipper are all there, and the harbor could show one that goes from alcove 6 to spot 4.
- Light the alcoves in the harbor at night. In `flight` they have lamps at both ends only.
- People on the walk. It is the one place where a figure would give her size at once.
