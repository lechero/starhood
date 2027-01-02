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
| Deck | `DeckRail.tsx`, `admiral-deck.ts` | No turn-round between sorties, only Aurora has a deck |
| Weapons | `WeaponsCard.tsx` | Modules in the bays do not count in a fight |
| Camera | `CameraWindow.tsx` | Empty |
| Calls | `CallLine.tsx` | The last message, without a voice |
