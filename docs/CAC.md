# Combat air control

The battle as the air wing flies it, for [Admiral](ADMIRAL.md). Open it with **Air** in a fight, from the **Air wing** station on the bridge, or straight into an exercise with an address such as `/admiral?cac=scramble`. The word after `cac=` is the id of an exercise in [`battle-scenarios.ts`](../src/engine/battle-scenarios.ts). The address starts it afresh every time, but never puts a real raid aside.

## Flying a fight from it

The quick way takes one tap. Every hostile group on the right says who is on it. One that nobody is on has an amber edge and a button with the flight that suits it best, when her guns would bear, and why: **Send · 0:42 · Alpha 2 · enough fuel**. If nobody in the air is better, the button launches a flight, or a whole squadron where four would be too few, and gives the order on the catapult. **Send all** does this for every open group at once, and **Screen** puts a flight on station on every axis that has none.

To choose for yourself:

1. **Pick a flight** on the left or on the plot. The plot then flies with her. Under the strips is the best thing she could do, one tap away. **+** takes more flights in hand, and **All** takes every one. An order then goes to all of them.
2. **Pick a contact** on the right or on the plot. The violet line is the course she would fly, the cross is where her guns first bear, and the small ring is where the contact is by then. The card gives the time, the Δv it burns and what is left after the way home.
3. **Send.** If it is a bad idea, the line and the button turn amber and the card says why: too few fighters, one fast pass, fuel for only part of the fight, or a long way with little to spare. A grey line cannot be flown at all.

| Mission | What the flight does |
| --- | --- |
| **Attack** | Shares the hostiles of the group out, two at a time, and goes on to the next one until none is left |
| **Station** | Holds one place and fires at whatever her guns reach from there. She does not run after anybody |
| **Defend** | Stays close to the carrier, or to the friendly ship you tapped |
| **Patrol** | Flies a wider ring about her and goes out to meet a threat |

A guard can go after rounds, fighters or ships first. A **station** starts half-way to the marked contact, or on the first axis that nobody screens. Tap the plot or drag the six-sided mark to put it elsewhere. The wedge is what guns on it cover beyond the reach of guns beside the carrier. Farther out they reach farther, but over a narrower arc.

Against a **salvo** of four rounds or more the strip says how many of them the flights near it should stop: "stops 5 of 24". As long as that is too few it keeps its amber edge, and the button launches a whole squadron if she can be off the bow in time. No gun stops a slug.

**Recall** brings flights home, **Free** lets them choose for themselves again, **Split** sends the lead alone, a pair or the whole squadron, and **Chase** leaves the plot and flies beside the lead. All of this works while the clock is held.

One finger turns the plot, two carry and zoom it, and a double tap fits the battle. With a mouse, hold Shift or the right button to carry it.

| On the plot | It means |
| --- | --- |
| Stem and foot | How high a contact is over the plane the carrier flies in |
| Line behind, line ahead | Where she was, and where she will be in a minute if nobody burns |
| Dashed circle about a contact | She is somewhere in it |
| Diamond | A contact that nobody can tell the class of yet |
| Number on a mark | So many fly so close together that one mark stands for them |
| Dashed rings | Point defense, where fighters turn back, and the guns of the flight in hand |
| Amber corners | Nobody is on this group |
| Red or mint line, moving | An attack, or a guard on the way to her place |
| Cross and small ring | Where a flight and her contact are when the guns first bear |
| Six-sided mark and wedge | A station, and what its guns cover |
| *hot*, *cold* | Coming closer, going away |

A strip has one small block for each seat of the flight, red and hollow once it is lost. The thin bar is the fuel of the craft that has the least. It turns amber when little is left over after the way home. The mark before the line says by its shape what she is doing:

| Mark | Duty | The large figure counts |
| --- | --- | --- |
| ▲ amber | Launching | Until her guns bear, or until she is there |
| ◆ red | Attack | Until her guns bear. Then *Winning*, *Even* or *Losing*, and about how long it takes. *Slow* is a ship that would take more than four minutes |
| ⬢ mint | Station | Until she is there, and after that how long her fuel lasts |
| Shield, mint | Defend or Patrol | |
| ○ blue | Free | As for an attack, if she has found somebody |
| ▼ grey | Going home | Until she is at the deck |

## How it is made

```
VesselBattle ── airPicture() ──► AirPicture ──► paintPlot() ── layers ──► canvas
                                     │
                                CacDesk  (chosen flight, marked track, plan, camera)
                                     │
      FlightRail · TrackCard · DeckRail · CallLine · CameraWindow · PlotStage
```

- **[`picture.ts`](../src/engine/cac/picture.ts)** is the only file that reads the battle. It hands out what our sensors have and nothing else, in metres from the carrier. A panel or layer that needs more asks for a field here. None of them may look a hostile up in the battle, or the plot would give away what nobody has found.
- **[`types.ts`](../src/engine/cac/types.ts)** is the contract between all parts.
- **[`view.ts`](../src/engine/cac/view.ts)** is the camera. It is plain arithmetic and runs in tests.
- **[`plot.ts`](../src/engine/cac/plot.ts)** lists the layers, the farthest first. A layer is one file in `layers/` with a `paint(scene)`. It adds what answers a tap to `scene.hits` and the room it takes to `scene.taken`.
- **[`theme.ts`](../src/engine/cac/theme.ts)** has the colours. A new one goes there.
- **[`desk.ts`](../src/components/cac/desk.ts)** is what the panels share. An order becomes an `AirPlan` first, is drawn, and flies only after **Send**.

### What is promised

- **[`intercept.ts`](../src/engine/cac/intercept.ts)** flies a flight at a contact ahead of time, by the same rules as the battle: `press` for the stick, the same drive, the pull of the world and the fuel at which the deck calls her home. Its tests fly the same orders in a real battle. Times have to be right within 5% or 4 s, and fuel within 130 m/s. A station is right within 12% or 10 s.
- **[`tasking.ts`](../src/engine/cac/tasking.ts)** decides who should go where, who is on what and how it goes. The group that would lose the most by waiting chooses first. Both files read the air picture only, so an offer cannot tell the player more than our sensors know. A ship is taken to coast on, and a hostile fighter to have a full tank.
- **[`tasks.ts`](../src/components/cac/tasks.ts)** is the part of the desk that gives the work out. Its sums are done again four times a second, and at once after an order.
- Who wins is the square law (`melee`): every craft wears down one of theirs at a steady rate, so numbers count twice over. The figures of the guns are `fighterGuns` in [`fighter-command.ts`](../src/engine/fighter-command.ts). Whoever changes them in `resolve` of the battle changes them there too, and a test holds the two together.
- How long a station can be held, until the deck calls the flight home, is right within a third, and over a whole orbit within a fifth. It hangs on how the world pulls at her, and that changes as the carrier goes round.
- Of a salvo a fighter stops what `stops` in `close-defense.ts` gives her, for as long as rounds go by under her guns. The tests let salvos of 8 to 48 in: never more promised than comes true (10% at most), and never less than two thirds of it.
- With an order to attack, a fighter burns nothing while the contact comes to her guns by itself or stays under them. Before, she raced it backwards and had an empty tank in under a minute.
- Far out she flies no faster than she can pay for on the way home (`press` with a `Berth`). The deck keeps 3,600 m/s back for that from about 250 km on, so one who hurried had to turn back at once. At a steady pace a flight of four goes 900 km, sinks a frigate and comes home. Farther than that, every correction on the way costs fuel that nobody can know ahead, so the card warns.
- In **Carrier strike** the enemy holds off at 3,000 km, low over the Earth. No course there and back costs less than 5,600 m/s, and a tank holds 5,000. "Out of reach" is the truth, and the wing's work there is the screen.

A layer that wants a finger for itself puts a hit with a `handle` on the plot. `desk.tool` says which handles it takes, and gets the drag and the taps on open space (`PlotStage.tsx`).

The plot draws on a flat canvas and not in three dimensions, so that it stays light on a phone. It paints at most thirty times a second while the clock runs and not at all while it is held and nothing moves. An air picture costs about 0.05 ms.

Ranges come from [`ranges.ts`](../src/lib/flight/ranges.ts). Whatever moves on its own must stop when the player asks for reduced motion (`scene.still`).

## The parts

Each part has its own files, so that several people can build at once. That goes for styles as well: a new one is imported in `ShipDeck.tsx` before `cac.css`, which comes last because it holds the phone layout.

| Part | Files | Still plain |
| --- | --- | --- |
| Plot | `view.ts`, `plot.ts`, `layers/`, `PlotStage.tsx` | Marks that overlap in a knife fight, labels that jump |
| Flights | `FlightRail.tsx`, `TrackCard.tsx`, `desk.ts`, `tasks.ts`, `intercept.ts`, `tasking.ts`, `layers/orders.ts` | No order for a place to fly to, no second wave planned ahead |
| Deck | `DeckRail.tsx`, `admiral-deck.ts` | No turn-round between sorties, only Aurora has a deck |
| Weapons | `WeaponsCard.tsx` | Modules in the bays do not count in a fight |
| Camera | `CameraWindow.tsx` | Empty |
| Calls | `CallLine.tsx` | The last message, without a voice |
