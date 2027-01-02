# Weapons bays

A small craft carries her heavy weapons behind doors. The doors open, a trapeze swings the module out, it fires, and everything goes back. **All of it is our own design**: the rooms, the doors, the eight modules, their names and their numbers. No book is quoted for any of it.

| What | Where |
| --- | --- |
| What a plan says about a bay | `WeaponBay` in `src/engine/craft/types.ts` |
| Shut doors on a hull | `shutDoors` in `src/engine/craft/bay-kit.ts` |
| The clock: doors, module, shot, and back | `src/engine/craft/bays/timeline.ts` |
| Doors, room, trapeze | `doors.ts`, `room.ts` and `trapeze.ts` beside it |
| What a module does when it fires, as plain data | `actions.ts` |
| How that is drawn | `effects.ts` |
| Her own hull in the way of a shot or of the camera | `skyline.ts` |
| Everything together, for one craft | `bayRig` in `rig.ts` |
| The eight parts in the catalog | `src/lib/fitting/components/craft-bays.ts` |
| Their models | `src/engine/fitting/parts/craft-bays.ts` |
| The buttons | `desk.ts`, and `BayControls.tsx` in `src/components/ship` |

## Give a craft her modules

A bay that names no module is empty in a fight, and the view shows the first module of its size. To load her, add `module` to each bay in her plan, and `paint` if her hull is not blue-gray:

```ts
bays: [
  { id: 'belly', name: 'Belly bay', at: [1, 0, -1.2], out: [0, 0, -1], length: 4, width: 1.2, depth: 0.8,
    doors: 'split', stations: 1, size: 'S', module: 'bay-torpedo', paint: 0x8b9096 },
]
```

1. Choose a module of the size of the bay. XS: `bay-rack`, `bay-swarm`, `bay-railpod`, `bay-decoy`, `bay-recon`. S: `bay-rotary`, `bay-torpedo`, `bay-lance`.
2. Count the stations by their width. One XS module needs 1.2 m and one S module 2.4 m. `stations` also says how many modules she can fit, so a bay of 2.2 m has one station and not two.
3. Run `pnpm exec vitest run src/engine/craft`. `ready.test.ts` looks at every bay of every ready craft: the module fits, a station is large enough to show it within a tenth of its true size, and no shot of any module goes through her hull.
4. Film it: `node --import tsx scripts/bay-views.ts <output directory> --craft=<id> --bay=<bay>`.

Her fit, her page, the inspector and the fitting screen follow from the plan. Power, cooling and mass are sized for the heaviest module of each bay, so any other module of that size fits too.

A rail pod and a lance shoot straight. Put them where nothing of her own stands ahead. In the tail bay of the Super Dragon a rail pod still clears the hull, but its target is out of the picture.

### What each craft was designed to carry

This is what the plans load, in the order of the bays. Another module of the same size can go in on the fitting screen.

| Craft | Bay | Module |
| --- | --- | --- |
| Falcon | `belly-port`, `belly-starboard` | `bay-rack`, `bay-decoy` |
| Super Falcon | `strike-port`, `strike-starboard` | `bay-rotary`. They are 2.2 m wide, so they have one station |
| | `cheek-port`, `cheek-starboard` | `bay-rack`, `bay-decoy` |
| Eagle | `belly` | `bay-rack` |
| Super Eagle | `belly-port`, `belly-starboard` | `bay-rack`, `bay-railpod` |
| | `cheek-port`, `cheek-starboard` | `bay-swarm`, `bay-decoy` |
| Dragon | `belly` | `bay-torpedo`, two of them |
| | `flank-port`, `flank-starboard` | `bay-rack`, `bay-decoy` |
| Super Dragon | `keel-fore`, `keel-aft` | `bay-lance`, `bay-torpedo` |
| | `flank-port`, `flank-starboard` | `bay-rotary` |
| | `shoulder-port`, `shoulder-starboard` | `bay-swarm` |
| | `tail` | `bay-decoy` |
| Corinari | `bay-fore`, `bay-aft` | `bay-rack` |
| Takaran | `bay-keel` | `bay-swarm` |
| Reaper | `bay-starboard`, `bay-port` | `bay-rotary` |
| Cobra | `bay-keel-fore`, `bay-keel-aft` | `bay-rotary` |
| | `bay-deck` | `bay-lance` |

## The eight modules

| Module | Size | Length | Price | In a fight | What one sees |
| --- | --- | ---: | ---: | --- | --- |
| Missile rack, `bay-rack` | XS | 3.9 m | 1,250 | Two missiles. In a battle the pilot sends them one by one | Each is pushed out cold, falls clear, and lights |
| Swarm pod, `bay-swarm` | XS | 3.4 m | 1,250 | 24 darts in two waves, close in. Too many for point defense | They open like a hand and close on the target |
| Rail pod, `bay-railpod` | XS | 4.2 m | 1,200 | A gun that shoots ahead | The rails fill with light, it kicks back, and a hot line fades |
| Decoy and jammer pod, `bay-decoy` | XS | 2.8 m | 850 | Fools two missiles, and a quarter of all seekers lose her | Flares bloom, and missiles turn to them |
| Sensor pod, `bay-recon` | XS | 3.2 m | 950 | She sees and aims a fifth better | A green fan sweeps and marks what it finds |
| Rotary launcher, `bay-rotary` | S | 7 m | 4,700 | Six missiles, two at a time | The drum turns, and pair after pair goes |
| Torpedo cradle, `bay-torpedo` | S | 7.2 m | 2,550 | One torpedo, let go cold. Point defense sees it late | It drifts for a second before it lights, and the target goes up whole |
| Plasma lance, `bay-lance` | S | 7.4 m | 3,550 | One heavy beam. Small craft see it charge and step aside | Rings light up along the throat, it burns for a second, and the emitter glows on |

They need a bay with doors (`indoors`). The open bays of larger ships do not take them, and a bay with doors takes nothing else. So the fits and the balance of the large ships are what they were.

### In a live battle

In the battles of Admiral every module does what the table says, on both sides. [Combat air control](../CAC.md#weapons) has the rules, and its weapons card the controls. The doors, the drop and the motor keep the times of the clock below.

| Module | What counts there |
| --- | --- |
| `bay-rack`, `bay-rotary` | 18 points a hit. Against craft from about 250 km, against missiles on their way to a ship, and in numbers against a ship |
| `bay-swarm` | 12 darts fly as one wave, 1.5 points each. Every burst of point defense stops one of them |
| `bay-railpod` | 5 points, every 25 seconds. It never runs dry |
| `bay-lance` | 11 points at a ship. Small craft are missed 19 times in 20 |
| `bay-torpedo` | 32 points at a ship. It drifts for 8 seconds, and interceptors do not find it |
| `bay-decoy` | A flare takes one missile, or half a wave of darts. The jammer takes a quarter of the chances of every seeker |
| `bay-recon` | A fifth more range for her sensors, and a fifth better odds for all she fires |

The points are those of `vessel-battle.ts`, where a fighter has 24. `batteryFor` in `battle-loadout.ts` still leaves a bay with doors out, because it says what guns and racks a ship has that are always ready.

## The space of a bay

Everything behind the doors is built in one space, whichever way the bay looks: +X to the bow, +Z out through the doors, the skin at z = 0. It is measured in meters of the bay that the modules are made for: 4.5 × 1.2 × 1 m for XS, 8 × 2.4 × 1.6 m for S. `bayFrame` turns it into the space of the hull.

The clock is a number of seconds, and every picture follows from it alone. So it can be dragged back and forth, and a test can look at any moment.

| Seconds | |
| --- | --- |
| 0 to 1 | The doors open |
| 1 to 1.9 | The module swings out |
| 2.2 | The order to fire |
| 5.6 to 6.5 | The module goes in |
| 6.5 to 7.5 | The doors shut |

With reduced motion there are only stills, each held until the next.

- `split` has two leaves, `fold` has four that fold in pairs, and `slide` has two that run along the skin.
- A hull with `openBays` leaves the doors off and the skin open. The shut doors are the moving ones at rest, so nobody sees the change.
- Shut doors take 320 to 910 triangles a bay. They count against the 60,000 of the hull. In a parked row, below a `detail` of 0.6, they are plain and take 36 at most.

**Nothing goes through the hull.** `skylineOf` looks at the hull from the bay and keeps its highest point in every cell of a grid. A missile that would hit her nose climbs over it, a flare stays on its own side of a wing, and a target that she hides stands higher. The camera asks the same grid, and looks from under the wing when the wing is in front.

## The view

The Tactical inspector has the view *Bays*, and the page in the encyclopedia has the same controls. Both show them only for a craft with bays.

- *Open* and *Shut* move the doors. *Fire* runs the whole clock, *Pause* holds it, and the slider drags it.
- Every module of the right size can be tried, fitted or not.
- On the picture the space bar fires and holds.
- In the inspector a button beside the module opens its page in the encyclopedia.

The gallery of the carrier shows the bays too, with `galleryBays` in `bays/gallery.ts`. The doors open there and modules come out, and nobody fires in a hangar.

## Add a module

1. Follow [Add a part](../HARDPOINTS.md#add-a-part). Put the row in `components/craft-bays.ts`, and the model in `parts/craft-bays.ts`. It must fit the room above with a hand to spare. A test measures it.
2. Write what it does in `actionOf` in `actions.ts`: rounds, trails, glows. Use `launch` for everything that flies, and `settle` for where a straight shot goes, so that the hull is respected.
3. Keep every light at 0.05 seconds or more to its peak, and no larger than a third of the picture. A test measures both.
4. Film it on the test bed: `node --import tsx scripts/bay-views.ts <output directory> --only=<id>`. The bed has one bay of every kind.

## Balance

Run on 2027-01-02 with `node --import tsx scripts/balance.ts bays`, which takes about half a minute. Two equal craft of 41 m, one bay each, 150 fights for each pair, bow to bow at 10,000 km. The row beats the column. Against a warship the second number is how much of her hull is gone at the end.

| Wins against | Price | Empty | Missile rack | Swarm pod | Rail pod | Decoy and jammer pod | Sensor pod | a frigate | a guarded frigate | a cruiser |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Empty | 0 | 54% | 38% | 11% | 10% | 35% | 14% | 70%, hull down 85% | 61%, hull down 82% | 56%, hull down 79% |
| Missile rack | 1,250 | 66% | 49% | 30% | 33% | 41% | 47% | 64%, hull down 84% | 57%, hull down 77% | 61%, hull down 84% |
| Swarm pod | 1,250 | 89% | 68% | 49% | 51% | 57% | 71% | 57%, hull down 77% | 70%, hull down 84% | 60%, hull down 80% |
| Rail pod | 1,200 | 90% | 64% | 44% | 47% | 80% | 68% | 67%, hull down 86% | 63%, hull down 82% | 63%, hull down 81% |
| Decoy and jammer pod | 850 | 67% | 63% | 38% | 18% | 48% | 21% | 100%, hull down 100% | 100%, hull down 100% | 99%, hull down 100% |
| Sensor pod | 950 | 90% | 56% | 26% | 27% | 76% | 47% | 63%, hull down 83% | 67%, hull down 84% | 65%, hull down 81% |

| Wins against | Price | Empty | Rotary launcher | Torpedo cradle | Plasma lance | a frigate | a guarded frigate | a cruiser |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Empty | 0 | 54% | 19% | 59% | 30% | 70%, hull down 85% | 61%, hull down 82% | 56%, hull down 79% |
| Rotary launcher | 4,700 | 81% | 62% | 81% | 75% | 81%, hull down 96% | 57%, hull down 80% | 74%, hull down 94% |
| Torpedo cradle | 2,550 | 56% | 24% | 52% | 41% | 73%, hull down 87% | 61%, hull down 82% | 62%, hull down 86% |
| Plasma lance | 3,550 | 73% | 30% | 63% | 48% | 57%, hull down 84% | 61%, hull down 85% | 56%, hull down 82% |

- **No XS module is the one right answer.** The swarm pod and the rail pod are best against craft. The decoy pod is best against a warship, and the rail pod beats it four times in five.
- **The rotary launcher is the strongest S module.** It wins three fights in four against the others, and costs a third more than the lance and nearly twice as much as the torpedo. A frigate with point defense takes its edge away. Slower loading, lighter missiles and fewer tubes were tried, and none changed the order.
- The warships here carry little but missiles, and a craft fools them more easily than she should. That is why the decoy pod wins every one of those fights. It says more about the standard fits of the warships than about the pod.
- The first of two equal craft wins up to 62% with a rotary, so read differences under ten points with care.
