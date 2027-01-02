# Combat air control

The battle as the air wing flies it, for [Admiral](ADMIRAL.md). Open it with **Air** in a fight, from the **Air wing** station on the bridge, or straight into an exercise with an address such as `/admiral?cac=scramble`. The word after `cac=` is the id of an exercise in [`battle-scenarios.ts`](../src/engine/battle-scenarios.ts). The address starts it afresh every time, but never puts a real raid aside.

## Flying a fight from it

1. **Launch** a flight of four or a whole squadron from the deck at the bottom.
2. **Pick a flight** on the left or on the plot. The plot then flies with her.
3. **Pick a contact** on the right or on the plot. A violet line shows the order before it is given.
4. **Send.** The line turns red for an attack and mint for a guard.

**Defend** and **Patrol** guard the carrier, or the friendly ship you tapped, and can go after rounds, fighters or ships first. **Split** sends the lead alone, a pair or the whole squadron. **Free** lets a flight choose for itself again. **Chase** leaves the plot and flies beside the lead.

One finger turns the plot, two carry and zoom it, and a double tap fits the battle. With a mouse, hold Shift or the right button to carry it.

| On the plot | It means |
| --- | --- |
| Stem and foot | How high a contact is over the plane the carrier flies in |
| Line behind, line ahead | Where she was, and where she will be in a minute if nobody burns |
| Dashed circle about a contact | She is somewhere in it |
| Diamond | A contact that nobody can tell the class of yet |
| Number on a mark | So many fly so close together that one mark stands for them |
| Dashed rings | Point defense, where fighters turn back, and the guns of the flight in hand |
| *hot*, *cold* | Coming closer, going away |

The thin bar under a flight is the fuel of the craft that has the least. It turns amber when little is left over after the way home.

## Running the deck

The deck at the bottom has a row for every squadron and a mark for every fighter in it. Her colour says where she is, and she is filled as far as her tank is. An orange dot means that she is hurt. The time under a flight is how long the last of her four needs for the step she is in.

| Under a flight | It means |
| --- | --- |
| *Ready* | On her stand and fit to go |
| *Alert* | Crews strapped in. She launches by herself when a raider in reach closes on the carrier, and patrols around it |
| *Going* | On the catapult, or in line for it |
| *Out* | Flying |
| *Home*, *Lands* | On the way back, then in the landing pattern |
| *Below* | In the hands of a deck crew |
| *Lost* | She does not come back |

Tap a flight to give her an order. Every button says what it costs before you press it.

- **Launch** sends her to fight on her own. With a contact marked on the plot she goes straight for it. With a ship of ours picked she goes to guard it.
- **Launch early** takes her from the crew before they are done. She leaves with the fuel she has.
- **Alert** keeps her crews in their seats. One flight can stand alert at a time. Aurora has four tubes, so that flight stands in the way of the others and they leave ten seconds later.
- **Recall** brings her home, and says when she is below and when she could fly again.
- **Clear deck** tows the two Petrels off the apron and holds all launches. Fighters then land on the apron as well as on the lift, which saves time with a squadron or more in line and costs time with fewer.
- **Recall low** calls home everybody who has less than about half a minute of fighting left over after the way back. Without it they turn back by themselves, one by one and with nothing to spare.

A fighter that lands during a fight is stowed, fuelled, armed and patched, in that order. A dry Eagle takes about four minutes. Each of Aurora's two bays has four crews, so part of a squadron that comes home together has to wait in line. After the fight the crews have all the time they want, and the work is done at once. On a patrol nobody refuels her: the fuel she burnt is gone, as before.

### The Simurgh

`/admiral?cac=simurgh` puts [the Simurgh](craft/carrier.md) in Aurora's place for one exercise, with a deck of her own. She throws a squadron of twelve out at once, but everybody comes home over the same lane and down the same lift. She has no apron, so there is nothing to clear.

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

The plot draws on a flat canvas and not in three dimensions, so that it stays light on a phone. It paints at most thirty times a second while the clock runs and not at all while it is held and nothing moves. An air picture costs about 0.05 ms.

Ranges come from [`ranges.ts`](../src/lib/flight/ranges.ts). Whatever moves on its own must stop when the player asks for reduced motion (`scene.still`).

## The parts

Each part has its own files, so that several people can build at once. That goes for styles as well: a new one is imported in `ShipDeck.tsx` before `cac.css`, which comes last because it holds the phone layout.

| Part | Files | Still plain |
| --- | --- | --- |
| Plot | `view.ts`, `plot.ts`, `layers/`, `PlotStage.tsx` | Marks that overlap in a knife fight, labels that jump |
| Flights | `FlightRail.tsx`, `TrackCard.tsx`, `desk.ts`, `layers/orders.ts` | No intercept course or time, no stations to drag |
| Deck | `DeckRail.tsx`, `deck.css`, `sorties.ts`, `deck-board.ts`, `deck-orders.ts`, `admiral-deck.ts`, `deck-gear.ts`, `aurora/turn-round.ts`, `carrier/flight-gear.ts` | Rearming takes no time yet, a flight cannot be launched to a free station on the plot, the Simurgh has 44 of her 236 craft |
| Weapons | `WeaponsCard.tsx` | Modules in the bays do not count in a fight |
| Camera | `CameraWindow.tsx` | Empty |
| Calls | `CallLine.tsx` | The last message, without a voice |

### The deck

- **[`turn-round.ts`](../src/engine/aurora/turn-round.ts)** has every time of the deck in one table, with the reasons. `armoury` in the same file is the one place where the weapons join in. It is there for `rearmSeconds` and `rearm` of `stores.ts`.
- **[`deck-gear.ts`](../src/engine/deck-gear.ts)** is what one carrier brings to her deck: her berths, what flies from them, her tubes, her crews and how fast she takes them in. Aurora's is `auroraGear`, the Simurgh's is [`simurghGear`](../src/engine/carrier/flight-gear.ts). `AdmiralDeck` runs either and knows neither by name.
- **[`deck-board.ts`](../src/engine/deck-board.ts)** reads the deck for the panel and works out every time it shows. It changes nothing.
- **[`deck-orders.ts`](../src/engine/deck-orders.ts)** is what the buttons do. `sortieOf` in [`sorties.ts`](../src/components/cac/sorties.ts) turns what is picked on the plot into the order a flight leaves with. A station that can be picked on the plot belongs there.

Another carrier needs a `DeckGear`, an entry in [`flagship.ts`](../src/engine/carrier/flagship.ts) and an exercise with a `location` and her id as `carrier`. The location keeps her out of Aurora's voyage and out of the saves.
