# The Roads: where the second flight lies

Norfolk is the harbor of the Navy on the Ring. Its piers belong to the ships that look as if they came from the sea. The ships of the second flight are made for space ([the plan](README.md)), so they have a place made for space: three long booms under the piers, one level nearer to the Earth. Sailors call an anchorage outside a harbor the Roads.

Each new ship lies beside the old one of her class. Both are equally long, and from the berths they look it.

## What is there

| Boom | To the west of it | To the east of it |
| --- | --- | --- |
| A, with the Lexington beside the Yorktown | Decatur Flight II, 97 | The carrier Lexington, 16 |
| B, between the Yorktown's pier and the Tarawa | Decatur Flight II, 99, beside the 73 | The assault ship Kearsarge, 3, beside the Tarawa (4) |
| C, by the dry dock | Decatur Flight II, 94, beside the 61 | Two attack boats, 31 and 34, beside the 21 and the 24 |

- **A boom** is a gangway with windows inside a cage of frames. It grows out of a house on the underside of the band. Four tanks stand at its foot, a car runs on top of it, and its letter is on a disc at the end.
- **An arm** rides along the boom on a carriage. It has a gangway in three lengths, two stays, three hoses, and a ring with four claws. With a ship, the claws are shut and the lamps are green. Without one it is drawn in, the claws are open and the lamps blink red.
- **The control post** is a tower at the end of boom B. It stands both ways, because there is no ground. Over the same boom is the board with the name.
- **The landing spot** on the quay is for the Mudskippers. It is east of the tower, and the old landers keep theirs.

## What moves

| Who | Where |
| --- | --- |
| A destroyer of the second flight, 92, at 52 m/s | North of the Ring, in the empty sky over the harbor as it is seen from the berths |
| Four Yellowjackets Block II at 225 m/s | Under the Roads and nearer to the Earth |
| Two Mudskippers | From spot 6 on the deck of the Kearsarge to the quay and back, every six minutes. The old Tarawa lies right over her, so they slide out to the west first, and then climb. Both belong to the quay, and are not two of her twelve |
| A car on each boom | From the house to the end, with a stop at every arm |

The old patrols and rounds are as they were. With reduced motion everything keeps still.

## Only who is ready

A ship is there when her sheet in `src/lib/world/space-navy` says `ready: true`. Until then her arms wait for her. Every function takes the list of ships, and the tests use it with all of them and with none: `navyRoads([])`, `roadSquads(everySpaceNavyId)`.

To look at a ship that is not ready, set `ready` in your own copy and do not commit it.

## When a hull changes

Nothing has to be edited here as long as she keeps to these:

- **Her collars.** An arm goes to the exact point that `collars` in her file names, so draw the collar at that point. An arm is built for every collar on the side of the boom. On one side, two collars need 56 m between them.
- **Her room.** `room` in her sheet is what is kept free. Berths are checked against it, not against her shape.
- **Spot 6 on the Kearsarge.** A lander comes down 77 m forward of her middle and 21 m to port. The height of the deck is measured on her hull. Nobody may be parked there.
- **Her triangles.** Less than 8,000 in the harbor.

`navy-roads.test.ts` checks all of this. For a ship that is ready it also checks that the arm ends at her side.

## Why it is here

Three places were built roughly and looked at from the berth:

| Place | From the berth |
| --- | --- |
| One level below the piers | Every new ship stands right beside her sister. The Yorktown is 11.7° long and the Lexington 11.9°, the Tarawa 6.97° and the Kearsarge 7.01°. No old ship is hidden. **This one** |
| South of the piers | Almost all of it is behind the solar panels and the wheel of the station |
| West of the harbor | Only the bow of the carrier shows, over the sign of the yard |

The Roads lie lower than the old keels, and from the berth one looks down on the decks. So a new ship never stands between an old one and the eye.

## What it costs

| | Triangles |
| --- | --- |
| The booms, with nobody there | 32,700. The limit in the test is 36,000 |
| With all seven stand-ins | 43,700 |
| With the seven real hulls | 88,400. The limit is 96,000, which is 8,000 for each ship |
| The old yard, for comparison | 50,300. Its limit is still 52,000 |

It is one mesh and one draw call. Copies of one shape would not be cheaper, because every ship has her own number painted on, and the graphics card would draw as many triangles in more calls.

One picture at the berth, looking at Norfolk, on the Mac where it was built:

| Window | Without the Roads | With the seven real hulls and all that moves |
| --- | --- | --- |
| 2048 × 1536 pixels | 4.6–4.7 ms | 5.2 ms |
| 780 × 1688 pixels, narrow as on a phone | 3.1–3.2 ms | 3.6 ms |

The hulls were not quite finished then and had 5,000 triangles more than now. With nobody there it costs about 0.1 ms. It has not been measured on a real phone.

## Flights of the player

The Roads have a room of their own, `roads`, in `ringWorks`. About 480 planned flights from the Earth's berths to six places were compared with and without it. None left at another time, and none went through it. About 500 flights home to the Earth arrived when they did before.

The planner does not know the rounds, old or new. Of 609 flights, three come within 300 m of the way of the 92 at some point of it, and one of the way of the Block II fighters. For the two old rounds it is one and two.

## Where to edit

| To change | Edit |
| --- | --- |
| Who lies where, the booms, the arms, the control post | `src/engine/uncharted/navy-roads.ts`: `booms` and `holds` |
| The guard, the fighters, the landers and the cars | `src/engine/uncharted/navy-roads-work.ts` |
| What no flight may pass through | `ringWorks` in `src/lib/flight/clear-of-ring.ts` |
| The old piers | `src/engine/uncharted/navy-yard.ts` |
