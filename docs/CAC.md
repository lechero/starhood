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

### The flight camera

The window in the corner shows the fight from beside the flight in hand, or from beside any of the wing when none is. Tap the picture and it fills the stage, with the plot as the small picture. Escape or another tap brings the plot back. On a phone the camera has a tab of its own.

| Camera | It shows |
| --- | --- |
| **Auto** | What matters next: a missile leaving its bay, a kill, a loss, a merge, a launch or a landing. In between it goes round the other cameras |
| **Beside** | The craft in hand, with whom she is after in the same line |
| **Gun** | Over her nose, at her target |
| **Target** | From beside the one she is after |
| **Deck** | The carrier, and every launch and landing |

Far craft are drawn nearer than they are, or nobody would see them. The number beside a name is always the real range. A contact that nobody can tell the class of yet is a soft light inside the circle it can be in, and not a hull, and her name is "Unknown".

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

## The flight camera

```
AirPicture ─┐
            ├─► cast.ts ──► director.ts ──► shots.ts ──► operator.ts ──► scene.ts ──► canvas
airFilm() ──┘   who, and    which cut       where the    one picture     draws it
                what just   and how long    eye stands
                happened
```

Everything up to `operator.ts` is plain arithmetic and runs in tests. Only `scene.ts` and what it uses (`space.ts`, `fire.ts`, `light.ts`, `stock.ts`) know three.js, and they are loaded when the camera is opened.

- **`airFilm()`** in `picture.ts` adds what a picture needs to the air picture: length, thrust, trigger, launcher, hits, wrecks and the sky. An unknown contact has a guessed length, no flame and no gun.
- **`lens.ts`** brings far craft closer: true distance up to some sixty metres, and a logarithm from there. Direction and order stay true. Near the carrier every distance is true. A base of sixty kilometres would lie beyond the end of the stage: she is pulled in and shrunk by the same share, so that she is as large on the sky as from the cockpit.
- **`director.ts`** counts in seconds of the person who looks and not of the battle, so that sixty times the speed does not mean sixty cuts.
- **`shots.ts`** has a few places for every shot. `worth()` gives each a mark for light, for a world behind her and for a clear view, and the best one is taken. A place that somebody flies into is left.
- **`labels.ts`** writes a name to the right of its craft, to the left or under it, never on another name and never on the hull in the middle.
- **`stock.ts`** builds hulls in a worker, so that the plot does not stop for them.
- A missile bay opens with the rig of the small craft (`bayRig` with `range: false`, which leaves out the targets of the firing range). It opens whenever a round of ours names its `launcher`.
- **Less motion** means no shaking, no drift, softer flashes and a cut every eight seconds at the most, except for a loss.

Look at the camera after every change to a shot or a hull. Tests once passed while it stood behind a wing:

```bash
node --import tsx scripts/cac-camera-views.ts films --exercise=falcon-screen
```

It makes a contact sheet for every camera. `--launch=eagles --recall=9` films a launch and a landing, `--missile=4 --craft=super-falcon` a bay, `--guess=3` contacts that nobody has told yet, `--size=390x600 --phone` a phone, `--calm` less motion.

Measured on 2 January 2027 with the production build in a headless Chromium on a Mac that five other sessions were using. The phone is an imitation: its screen and touch, and a processor four times slower. Its graphics card is still that of the Mac, so a real phone has to confirm the picture rate.

| | Phone 390×844 | Phone 844×390 |
| --- | --- | --- |
| First picture after opening | 1.4 s | 1.3 s |
| Work for one picture of the camera, half of them and 95 in 100 | 4.2 ms, 6.6 ms | 3.8 ms, 6.8 ms |
| Pictures a second, camera closed | 30 | 38 |
| Pictures a second, camera over the whole stage | 28 to 37 | 31 to 36 |
| Graphics memory the camera adds | 45 MB | 51 MB |
| Pictures while the clock is held | none | none |

All of the memory is given back when the camera closes. One picture takes 7 to 30 draw calls and at most about 310,000 triangles.

## The parts

Each part has its own files, so that several people can build at once. That goes for styles as well: a new one is imported in `ShipDeck.tsx` before `cac.css`, which comes last because it holds the phone layout.

| Part | Files | Still plain |
| --- | --- | --- |
| Plot | `view.ts`, `plot.ts`, `layers/`, `PlotStage.tsx` | Marks that overlap in a knife fight, labels that jump |
| Flights | `FlightRail.tsx`, `TrackCard.tsx`, `desk.ts`, `layers/orders.ts` | No intercept course or time, no stations to drag |
| Deck | `DeckRail.tsx`, `admiral-deck.ts` | No turn-round between sorties, only Aurora has a deck |
| Weapons | `WeaponsCard.tsx` | Modules in the bays do not count in a fight |
| Camera | `CameraWindow.tsx`, `camera.css`, `src/engine/cac/camera/` | Guns only until fighters carry missiles in a fight, no sound |
| Calls | `CallLine.tsx` | The last message, without a voice |
