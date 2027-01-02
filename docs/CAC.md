# Combat air control

The battle as the air wing flies it, for [Admiral](ADMIRAL.md). Open it with **Air** in a fight, from the **Air wing** station on the bridge, or straight into an exercise with an address such as `/admiral?cac=scramble`. The word after `cac=` is the id of an exercise in [`battle-scenarios.ts`](../src/engine/battle-scenarios.ts). The address starts it afresh every time, but never puts a real raid aside.

## Flying a fight from it

1. **Launch** a flight of four or a whole squadron from the deck at the bottom.
2. **Pick a flight** on the left or on the plot. She then stays in the middle, with the whole battle about her. Once you zoom or carry the plot, it is yours.
3. **Pick a contact** on the right or on the plot. A violet line shows the order before it is given.
4. **Send.** The line turns red for an attack and mint for a guard.

**Defend** and **Patrol** guard the carrier, or the friendly ship you tapped, and can go after rounds, fighters or ships first. **Split** sends the lead alone, a pair or the whole squadron. **Free** lets a flight choose for itself again. **Chase** leaves the plot and flies beside the lead.

### Looking around

| To | With a finger | With a mouse | Key |
| --- | --- | --- | --- |
| Turn and tilt | One finger | Drag | Arrows |
| Carry | Two fingers | Shift or the right button | |
| Zoom | Pinch | Wheel | `+` `−` |
| See who that is | Hold | Rest the pointer there | |
| Go to somebody and stay with her | Double tap on her | Double click | |
| Pick the next flight or the next group | | | `N`, `G`, with Shift the one before |
| See the whole battle | Double tap beside everybody | Double click | `F` |
| Look from the top, tilted or from the side | The cube | The three buttons | `1` `2` `3` |
| Draw everything to scale | The target | **To scale** | `L` |
| Go back to the carrier | | | `C` |

**?** on the plot shows the keys. They work once the plot has the keyboard: click it first.

### Near and far on one plot

A wing circles five kilometres off the carrier while the raiders are 200, or 20,000, kilometres away. To scale one of the two is a dot. So the plot is to scale only for six kilometres about its middle, and squeezes distance more and more beyond, as on a logarithmic chart. Bearings stay true, and the rings carry the true distances. Zoomed in on a fight the plot is to scale by itself. **To scale** makes it so everywhere.

When ours and theirs meet far from the middle, a **close-up** opens at the lower left and shows them to scale. A tap on it takes you there.

| On the plot | It means |
| --- | --- |
| Stem and foot | How high she is over the plane the carrier flies in |
| Line behind, line ahead | Where she was, and where she will be in a minute if nobody burns |
| Flame | She burns. Of a hostile it is the heat our sensors see |
| Thin line from a mark to a dot | The mark stands aside so that you can see and tap it. The dot is her true place |
| Number on a mark | So many fly so close together that one mark stands for them |
| Ring about your flight | Its fuel, amber when little is left over after the way home |
| Red line round marks | A group, with its strength, distance, course and height |
| Dashed circle about a contact | She is somewhere in it |
| Diamond | A contact that nobody can tell the class of yet |
| *seen 0:12 ago* | Nobody has had her on a sensor since |
| Dashed line that runs, with a time | A round, whom it is after and when it is there. Theirs are amber and ours pale blue. It runs faster as the time gets short |
| Ring that closes about one of ours | A round is there within half a minute |
| Flash and a cross | Somebody was lost here. The cross fades after six seconds |
| Arrow at the edge | Somebody off the plot, and how far away. A tap goes there |
| Beam that goes round | The search radar: bright while it is on, faint while the carrier only listens, none while she is silent |
| Dashed rings | Point defense, where fighters turn back, and the guns of the flight in hand |
| *on deck* beside the carrier | So many wait on the lifts and the catapults |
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
- **[`view.ts`](../src/engine/cac/view.ts)** is the camera. It is plain arithmetic and runs in tests. `project` and `ground` are each other's inverse at every scale. Ask `frame.sizeAt(at, metres)` for a length on the screen, because `frame.pixels` holds only in the middle.
- **[`plot.ts`](../src/engine/cac/plot.ts)** lists the layers, the farthest first. A layer is one file in `layers/` with a `paint(scene)`. It adds what answers a tap to `scene.hits` and the room it takes to `scene.taken`.
- **[`layout.ts`](../src/engine/cac/layout.ts)** decides where marks and labels stand: who shares a mark, who is pulled aside, which side a label is on, which fight gets the close-up. All of it starts from `PlotMemory`, which is what the last drawing looked like. That is why nothing jumps. Something that still glides sets `memory.moving`, and then there is one more drawing.
- **[`keys.ts`](../src/engine/cac/keys.ts)** has the keys of the plot and the words on their card.
- **[`theme.ts`](../src/engine/cac/theme.ts)** has the colours. A new one goes there.
- **[`desk.ts`](../src/components/cac/desk.ts)** is what the panels share. An order becomes an `AirPlan` first, is drawn, and flies only after **Send**.

The plot draws on a flat canvas and not in three dimensions, so that it stays light on a phone. It paints at most thirty times a second while the clock runs and not at all while it is held and nothing moves. One drawing takes 1.1 ms with 60 tracks and 1.5 ms with 150, at 1440 × 756 and two pixels to one (an M-series Mac, January 2027, the battle line exercise). An air picture takes 0.2 ms more.

### Adding to the plot

- A straight way is not straight on the screen where distance is squeezed. Draw it with `line3(scene, points)` from [`layers/floor.ts`](../src/engine/cac/layers/floor.ts), which cuts it up, and a circle with `ring(scene, metres, at)`.
- A mark can stand beside its true place. `scene.spots.get(id)` says where it was drawn, for a line that should end at it.
- A handle to drag is a hit with a `handle` of your own. `desk.look.onHandle()` hears of it while it is held, and the plot does not turn.
- A panel that lies on the plot needs the attribute `data-over-plot`. Labels, arrows and the camera then keep clear of it.
- A label goes through `place()`, in the order of how much it matters.

Ranges come from [`ranges.ts`](../src/lib/flight/ranges.ts). Whatever moves on its own must stop when the player asks for reduced motion (`scene.still`).

## The parts

Each part has its own files, so that several people can build at once. That goes for styles as well: a new one is imported in `ShipDeck.tsx` before `cac.css`, which comes last because it holds the phone layout.

| Part | Files | Still plain |
| --- | --- | --- |
| Plot | `view.ts`, `plot.ts`, `layout.ts`, `keys.ts`, `layers/`, `PlotStage.tsx`, `PlotPeek.tsx` | Orders are drawn as straight lines to true places |
| Flights | `FlightRail.tsx`, `TrackCard.tsx`, `desk.ts`, `layers/orders.ts` | No intercept course or time, no stations to drag |
| Deck | `DeckRail.tsx`, `admiral-deck.ts` | No turn-round between sorties, only Aurora has a deck |
| Weapons | `WeaponsCard.tsx` | Modules in the bays do not count in a fight |
| Camera | `CameraWindow.tsx` | Empty |
| Calls | `CallLine.tsx` | The last message, without a voice |
