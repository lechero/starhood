# The New Species: how sure are we of the sizes?

The book gives no length for any ship. It compares them. `src/engine/new-species-fleet.ts` holds one set of lengths that satisfies every comparison, and this page asks how far each could move.

The tables come from `node --import tsx scripts/new-species-scale.ts`. Pass a length for Thanatos, for example `3000`, to see how far the others would have to move.

## What it says

- **Two numbers carry everything.** The bus ride sets Thanatos, and through her every ship over 500 m. A crew of 50 sets Lowelana, and through her every ship under 200 m.
- **Only one chain ties the two ends together:** Thanatos is at least twice any battleship, and a battleship is several classes above a frigate. That is why destroyers and cruisers have such wide ranges.
- **We are fairly sure of** Lowelana, Valor, the corvette, Thanatos and the United Systems battleships. Each could be about half or twice what we say, and no more.
- **We are guessing at** the cruisers, the Omni Union frigate and the transport. Their figures are the middle of a class, no more.
- **Everything fits easily.** Ten frigates and a hundred fighters fill about 1% of Thanatos. The rest is roads, crew, engines, armor and guns 180 m long. No carrier comes near the 25% that would worry us.

## Thanatos by bus

| Speed | Straight road | Road 1.3 times as long |
| --- | --- | --- |
| 10 km/h | 1,590 m | 1,220 m |
| 15 km/h | 2,380 m | 1,830 m |
| 20 km/h | 3,170 m | 2,440 m |
| 30 km/h | 4,760 m | 3,660 m |

## Every ship that the book compares

| Ship | Shortest | Ours | Longest | Sure within |
| --- | --- | --- | --- | --- |
| Republic scout ship | 19.2 m | 50 m | 105 m | 5.5 × |
| Republic corvette | 48 m | 100 m | 175 m | 3.6 × |
| Warp disruptor | 33.6 m | 100 m | 192 m | 5.7 × |
| RSV Lowelana | 80 m | 120 m | 180 m | 2.3 × |
| Omni Union transport | 21.6 m | 130 m | 1,340 m | 61.9 × |
| Omni Union frigate | 43.3 m | 150 m | 1,340 m | 30.9 × |
| USSS Valor | 82.4 m | 160 m | 270 m | 3.3 × |
| USSS Armstrong | 82.4 m | 160 m | 270 m | 3.3 × |
| Republic destroyer | 92 m | 200 m | 1,400 m | 15.2 × |
| Omni Union destroyer | 86.5 m | 240 m | 1,410 m | 16.3 × |
| USSS Liberty | 129 m | 300 m | 2,240 m | 17.4 × |
| Omni Union cruiser | 112 m | 520 m | 1,830 m | 16.3 × |
| Insurrection cruiser | 167 m | 1,000 m | 5,000 m | 29.9 × |
| Omni Union battleship | 146 m | 1,100 m | 2,380 m | 16.3 × |
| RSV Ninel | 156 m | 1,200 m | 2,380 m | 15.2 × |
| Omni Union carrier | 146 m | 1,300 m | 3,570 m | 24.4 × |
| USSS Thanatos | 1,220 m | 2,400 m | 4,760 m | 3.9 × |
| USSS Tripoli | 2,320 m | 4,800 m | 10,000 m | 4.3 × |
| USSS Lacedaemon | 2,340 m | 5,000 m | 11,500 m | 4.9 × |
| USSS Leviathan | 2,370 m | 5,400 m | 15,000 m | 6.3 × |

## Do the carried ships fit?

| Carrier | Carries | Share of the hull |
| --- | --- | --- |
| USSS Thanatos | 10 × USSS Valor, 100 × ET-21 | 1.0% |
| USSS Leviathan | 30 × USSS Liberty, 500 × ET-21 | 0.9% |
| HSS Aurora | 8 × USSS Liberty | 0.7% |
| Omni Union carrier | 24 × Omni Union frigate | 6.8% |

Room for each of Lowelana's 50: 864 m³.
Gap between two of the 637 guns of Prime 29: 681 km.

## The anchor

Two rides of 8 and 10 minutes (ch 9) lead from the crew quarters to the repair bay and on to the bridge. We assume that the longer ride covers 70% of her length, and that the bus stands still a third of the time.

- At 15 km/h on a straight road that makes 2,380 m. We use 2,400 m.
- At 20 km/h on a winding road it is 2,440 m, so the same length has two good explanations.
- 10 km/h is a walking tour, and 30 km/h indoors is a race. They give the outer limits of 1,220 m and 4,760 m.
- A second clue agrees: a station's sensors take her for a small comet (ch 14). Comet cores are mostly 1 to 10 km across, so a small one is 1 to 3 km.

## Does it feel right?

- **Lowelana.** 864 m³ for each of 50 people. A modern frigate of 142 m and 6,000 t gives about 230 m³ and a nuclear submarine about 60 m³. She is roomy, which leaves space for a jump drive, reactors and missiles. At 80 m she would be as tight as a frigate, so she is not smaller than that.
- **The guns of Thanatos.** The book says that each is bigger than Lowelana. Ours are 180 m long on a hull 640 m wide, so a gun reaches a little over a quarter of the way across her. They look huge and still leave room for armor.
- **Prime 29.** 637 guns on a world 9,700 km across stand about 680 km apart. From orbit they are single towers. On the ground nobody sees two at once.
- **Beside ships that players know.** Lowelana is a third of the length of an aircraft carrier or of the Eiffel Tower, both 330 m. An Omni Union battleship and our Aurora, 1,477 m, are of one kind. The Jung command ship Ton-Emora, 20 km, is twice Nidhogg. The [line-up](line-up.svg) shows them together.

## Questions that would help most

1. How long is Thanatos, or how fast do her buses drive? This moves nine ships.
2. How long is Lowelana, or Valor? This moves ten.
3. How long is any destroyer? It would join the two ends of the ladder.

They are in the letter to the author.

## Should a length change?

No. Every figure lies inside its range. If one is ever questioned, look first at the insurrection cruiser. At 1,000 m she is more than three times a destroyer, while the book says only "larger". The story also calls her much smaller than a battleship, and 1,000 m lies near the midpoint of the two, so we leave her.
