# Combat air control

The battle as the air wing flies it, for [Admiral](ADMIRAL.md). Open it with **Air** in a fight, from the **Air wing** station on the bridge, or straight into an exercise with an address such as `/admiral?cac=scramble`. The word after `cac=` is the id of an exercise in [`battle-scenarios.ts`](../src/engine/battle-scenarios.ts). The address starts it afresh every time, but never puts a real raid aside.

## Flying a fight from it

1. **Launch** a flight of four or a whole squadron from the deck at the bottom.
2. **Pick a flight** on the left or on the plot. The plot then flies with her.
3. **Pick a contact** on the right or on the plot. A violet line shows the order before it is given.
4. **Send.** The line turns red for an attack and mint for a guard.

**Defend** and **Patrol** guard the carrier, or the friendly ship you tapped, and can go after rounds, fighters or ships first. **Split** sends the lead alone, a pair or the whole squadron. **Free** lets a flight choose for itself again. **Chase** leaves the plot and flies beside the lead.

**Weapons** says how freely the pilots shoot and what is left in the bays. See [Weapons](#weapons) below.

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
| Solid rings about a flight | A good shot and a long shot for the weapon in hand, at the contact that is marked |
| Dotted line with seconds | A round of ours, and how long it still needs |

The thin bar under a flight is the fuel of the craft that has the least. It turns amber when little is left over after the way home.

## Weapons

Every small craft goes into a fight with what her [bays](craft/weapons-bays.md) hold. The Jung have no bays and hang theirs outside: two missiles on a fighter, one cold torpedo and a decoy pod on a bomber.

**Release** is set for the wing, and for a flight that should depart from it. A new word to the wing takes those back. It is about what is in the bays. Guns are always the pilot's own.

| Release | Her pilots shoot |
| --- | --- |
| Hold | Nothing from the bays but what you launch |
| Tight | At the target of an Attack order, and at whoever shoots at us |
| Free | At whatever is worth a round. This is where a fight starts |

**Keep half back** stops the pilots at half of what they carry. **Launch** sends one round at the marked contact, whatever the release, and takes the craft of the flight with the best shot. Flares and turrets are never held back, because nobody could ask for them in time.

The card says how good the shot is, and the rings on the plot say how far it carries:

- **Time is what counts.** A craft uses the flight of a missile to get out of its way. A missile hits 7 times in 10 from 60 km and 5 in 10 from 250 km. A contact that comes closer is hit from farther out. Darts are for the last 60 km.
- **A loose track spoils it.** A missile needs to know a craft to 25 km.
- **Her own ship covers her.** Within 40 km of a warship a craft is under its guns, and most missiles at her are stopped. That goes for ours as well: a picket that stays close to Aurora is hard to hit.
- **A jammer takes a quarter** of every seeker's chances, once her class is known in the quote and before that as a surprise.
- **Guns are for close in.** They tell fully inside 60 km, and a quarter as often at twice that.

Pilots never send more than half of a load at one contact, nor more than three rounds of the wing at one craft. Ours send missiles at a ship only on an Attack order, or to finish off one that is nearly out of the fight. With no fighter about they meet missiles that are on their way to a ship. Just before a missile arrives she throws a flare if she has one, breaks across its line and leaves her guns alone.

A bomber flies straight at a ship and lets a torpedo go cold, from less than 30 km. Interceptors do not find it, only guns do. So a bomber has to be stopped before she gets there.

The turrets of a gunship take any round within 60 km of her, whoever it was meant for.

## How it is made

```
VesselBattle ── airPicture() ──► AirPicture ──► paintPlot() ── layers ──► canvas
                                     │
                                CacDesk  (chosen flight, marked track, plan, camera)
                                     │
      FlightRail · WeaponsCard · TrackCard · DeckRail · CallLine · CameraWindow · PlotStage
```

- **[`picture.ts`](../src/engine/cac/picture.ts)** is the only file that reads the battle. It hands out what our sensors have and nothing else, in metres from the carrier. A panel or layer that needs more asks for a field here. None of them may look a hostile up in the battle, or the plot would give away what nobody has found.
- **[`types.ts`](../src/engine/cac/types.ts)** is the contract between all parts.
- **[`view.ts`](../src/engine/cac/view.ts)** is the camera. It is plain arithmetic and runs in tests.
- **[`plot.ts`](../src/engine/cac/plot.ts)** lists the layers, the farthest first. A layer is one file in `layers/` with a `paint(scene)`. It adds what answers a tap to `scene.hits` and the room it takes to `scene.taken`.
- **[`theme.ts`](../src/engine/cac/theme.ts)** has the colours. A new one goes there.
- **[`desk.ts`](../src/components/cac/desk.ts)** is what the panels share. An order becomes an `AirPlan` first, is drawn, and flies only after **Send**.

The weapons of small craft have three files of their own, and [`vessel-battle.ts`](../src/engine/vessel-battle.ts) only calls them:

- **[`stores.ts`](../src/engine/cac/stores.ts)** is what each bay holds, as plain data on the craft, so a save keeps it. `rearm(unit)` fills her bays and `rearmSeconds(unit)` says how long that takes.
- **[`weapons.ts`](../src/engine/cac/weapons.ts)** is who shoots what at whom. `aim` is the only place where a chance is worked out. The card, the pilots and the round itself all use it, so the card cannot promise what the fight does not keep. `launch`, `tell` and `best` are what the card calls.
- **[`turrets.ts`](../src/engine/cac/turrets.ts)** is the point defense of a gunship.

A round out of a bay is a missile or a torpedo like any other, with `shot` on it. A wave of darts is one round with a `count`. `store.opened` is when the doors last began to open, and [`bayAt`](../src/engine/craft/bays/timeline.ts) says where they are now.

After a change, fly the exercises many times:

```bash
node --import tsx scripts/air-battles.ts 20 scramble falcon-screen
```

The plot draws on a flat canvas and not in three dimensions, so that it stays light on a phone. It paints at most thirty times a second while the clock runs and not at all while it is held and nothing moves. An air picture costs about 0.05 ms.

Ranges come from [`ranges.ts`](../src/lib/flight/ranges.ts). Whatever moves on its own must stop when the player asks for reduced motion (`scene.still`).

## The parts

Each part has its own files, so that several people can build at once. That goes for styles as well: a new one is imported in `ShipDeck.tsx` before `cac.css`, which comes last because it holds the phone layout.

| Part | Files | Still plain |
| --- | --- | --- |
| Plot | `view.ts`, `plot.ts`, `layers/`, `PlotStage.tsx` | Marks that overlap in a knife fight, labels that jump |
| Flights | `FlightRail.tsx`, `TrackCard.tsx`, `desk.ts`, `layers/orders.ts` | No intercept course or time, no stations to drag |
| Deck | `DeckRail.tsx`, `admiral-deck.ts` | No turn-round between sorties, only Aurora has a deck |
| Weapons | `WeaponsCard.tsx`, `weapon-hand.ts`, `layers/weapons.ts`, `stores.ts`, `weapons.ts`, `turrets.ts` | A craft that lands comes out full again, no exercise has a Cobra |
| Camera | `CameraWindow.tsx` | Empty |
| Calls | `CallLine.tsx` | The last message, without a voice |
