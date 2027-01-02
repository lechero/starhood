# The Corinari, the Takaran, the Reaper and the Cobra

Four craft with names from the books. The hull of the Corinari follows the author’s drawing, and [her own page](corinari.md) says how. The other three are our own design. Two of the four fly from Aurora, and two are larger than her fighters.

| | Corinari | Takaran | Reaper | Cobra |
| --- | --- | --- | --- | --- |
| Id | `corinari` | `takaran` | `reaper` | `cobra` |
| Kind | Strike fighter | Interceptor | Multirole jump craft | Fast attack gunship |
| Flown by | The Corinari | The Takaran wing | EDF | EDF |
| Length | 8 m | 23 m | 28 m | 66 m |
| Wingspan | 14 m | 14 m | 20 m | 22 m |
| Crew | 1 | 1 | 2, and 12 in the pod | 6 |
| Guns | 2 strike cannons | 2 lances | 4 cheek guns | 4 torpedo cannons, 2 quad turrets, 8 twin mounts |
| Weapons bays | 2 XS | 1 XS | 2 S | 3 S |
| Triangles | 25,500 | 45,200 | 55,200 | 58,600 |
| Hull | [`corinari.ts`](../../src/engine/aurora/corinari.ts) | [`takaran.ts`](../../src/engine/aurora/takaran.ts) | [`reaper.ts`](../../src/engine/craft/hulls/reaper.ts) | [`cobra.ts`](../../src/engine/craft/hulls/cobra.ts) |

Their plans are in [`src/engine/craft/plans`](../../src/engine/craft/plans), and what their hulls share is in [`others-kit.ts`](../../src/engine/craft/others-kit.ts). On the weapons range the Cobra fires her torpedo cannons only. Her turrets and twin mounts are drawn and do not shoot.

## What is drawn and what is ours

**The names are the author’s, and so is the shape of the Corinari.** It is measured from [his drawing](https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg), which also shows her two bays. Her size, colors and guns are ours: see [her page](corinari.md).

For the Takaran, the Reaper and the Cobra all but the name is ours: the shapes, the colors, the sizes, the crews, the guns and the bays. None of the three is a model of a drawing, and no page may say that one is.

They have no drawing to follow. On 2 January 2027 the author’s [concept art page](https://frontierssaga.com/concept-art/) had none of a Takaran fighter, a Reaper or a Cobra.

These few facts from the sources shaped the designs:

| Fact | Who says it |
| --- | --- |
| The wings of the Corinari and Takaran fighters do not fold | The author, as the [guide](README.md) records |
| The Reaper is a jump craft with a centre pod that comes off | [Readers](https://frontierssaga.com/community/frontiers-saga-ship-designs/reapers/), who do not agree |
| A gunship is smaller than a scout and carries many guns | [The author](https://frontierssaga.com/community/frontiers-saga-ship-designs/scout-ships-fast-attack-craft/) |
| The Cobra is 100 by 50 by 20 m | A reader, in the same thread |

The ids stay as they were, because saves hold them. On their own branch the four had names of our own for a day. Miguel chose the names of the books on 2 January 2027.

## How long the Cobra is, and why

66 m. Three things set it:

1. **The scout is the ceiling.** Our scout is 90 m, which is [our own inference](../CANON-FLEET.md), and the author puts a gunship under her. A reader’s 100 m cannot be right beside that scout.
2. **The fighters are the floor.** Six people live aboard, with a bridge, two turrets a crew can get into and a docking collar. That takes more than twice the length of any fighter here.
3. **The bays are a fixed size.** Two S bays of 8 m stand in line under her neck and a third opens in her foredeck. With the cannons ahead of them and the engines behind, 66 m gives each its own stretch of hull.

`others.test.ts` keeps her between the two.

## The Corinari

Measured from the author’s drawing. What is drawn, what is ours and why she is 8 m long is on [her own page](corinari.md).

- **Look.** Bone white with coal and marigold. She is nearly twice as broad as she is long.
- **Guns.** A cannon in the root of each wing.
- **Engines.** One through each drooping wing, with a slanted mouth. The fins lean outward.
- **Bays.** Two side by side in the belly, as he drew them.

## The Takaran

- **Look.** Indigo and platinum with mint edges. One curve runs from a needle nose to the wing tips.
- **Lances.** One in the root of each wing, close to the pilot’s line of sight.
- **Engines.** The intakes lie on her back beside the cockpit. One swept fin stands between the engines.
- **Bay.** One under the keel. The hull is too thin for a second.

## The Reaper

- **Look.** Moss green with signal orange. Two hulls lie side by side and a tail joins them like a goalpost. A cab for two hangs ahead of the gap.
- **The pod.** It lies in the open between the hulls on four latches, and it can be seen from above, below and behind. `reaperPod` builds it alone and `podSeat` and `podLatches` say where it goes, so another pod can take its place. The one she is drawn with is a cabin for twelve with a ramp at the back.
- **Pods we would build next:** a sensor house, a case of missiles and a sick bay. None is built.
- **Bays.** One in the belly of each hull, clear of the pod, so changing a pod never touches a weapon.

## The Cobra

- **Look.** Storm gray with a mustard collar. A heavy head, a narrow neck and broad haunches: a small warship and not a large fighter.
- **Guns.** Four torpedo cannons in her cheeks, a quad turret on each side of her neck, and eight twin mounts spread over the hull against what comes close.
- **Bridge.** It stands on the shoulders with lit windows all round. Behind it is a docking collar.
- **Haunches.** Two great engines and two lesser ones. A radiator stands on each haunch, and the keel fins are her after legs.

## Weapons bays

The rooms are as large as the modules are made for: 4.5 by 1.2 by 1 m for XS, 8 by 2.4 by 1.6 m for S. Those of the Corinari are a tenth smaller. Each takes one module. The plans load the first choice.

| Craft | Bay | Size | Doors | First choice | Second choice |
| --- | --- | --- | --- | --- | --- |
| Corinari | `bay-fore` | XS | split | `bay-rack`: she goes for ships | `bay-railpod`: she already aims with her nose |
| | `bay-aft` | XS | split | `bay-rack` | `bay-decoy`, to get home |
| Takaran | `bay-keel` | XS | split | `bay-swarm`: many small targets, and she meets them first | `bay-recon`, as the eyes of a patrol |
| Reaper | `bay-starboard` | S | fold | `bay-rotary` | `bay-torpedo` |
| | `bay-port` | S | fold | `bay-rotary` | `bay-torpedo` |
| Cobra | `bay-keel-fore` | S | split | `bay-rotary` | `bay-torpedo` |
| | `bay-keel-aft` | S | split | `bay-rotary` | `bay-torpedo` |
| | `bay-deck` | S | slide, opens upward | `bay-lance`: a clear field over the bow | `bay-rotary` |

Load both bays of the Reaper alike. They are 7.3 m apart, and one torpedo on one side would turn her.

## What the flight deck counts on

The Takaran kept these as they were, so Aurora’s tubes, lifts and stands needed no change: the length of the mesh, the landing shoes, the engines, the lift, turning and braking jets, and the points where the shots start. The Corinari brings her own legs and jets, and stands on the same shoes. The tests in `src/engine/aurora` hold both.

## Other fighters worth building

Found on the author’s site on 2 January 2027. None of them is built. A craft with a drawing comes first.

| Craft | What there is | Source |
| --- | --- | --- |
| P-72 Lightning, by SilTek | Concept art, by its file name. The strongest candidate | [The sheet](https://frontierssaga.com/wp-content/uploads/2014/01/Siltek-Lightning-for-Website.jpg), and [Glendon Haddix’s post about it](https://frontierssaga.com/community/the-frontiers-saga-episodes/next-episode/paged/11/#post-5374) |
| Combat jumper | Concept art | [The sheet](https://frontierssaga.com/wp-content/uploads/2014/01/0Combat-Jumper.jpg) |
| Cargo, personnel and utility shuttles | Concept art of each | [The concept art page](https://frontierssaga.com/concept-art/) |
| Gunyoki | No drawing. A racer that became a fighter. A reader remembers 40 stub missiles | [Gunyoki](https://frontierssaga.com/community/general-discussion/gunyoki/) |
| Talon | No drawing. Launched from Aurora’s tubes. A reader pictures an engine with a cockpit and wings on it | [Other ships we have met](https://frontierssaga.com/community/frontiers-saga-ship-designs/other-ships-we-have-met/) |
| Nighthawk, the Sugali fighter | No drawing. Named, and a reader says SilTek built it | [Sugali, Octos, Orochi...](https://frontierssaga.com/community/frontiers-saga-ship-designs/sugali-octos-orochi/) |
| Octo fighter, of the Dusahn | No drawing. Named, for the other side | The same thread |
| Tug’s old fighter | No drawing. A reader recalls a flying wing | [Other ships we have met](https://frontierssaga.com/community/frontiers-saga-ship-designs/other-ships-we-have-met/) |

Two threads gave no craft. [Karuzari Ships from the first 2 books](https://frontierssaga.com/community/frontiers-saga-ship-designs/karuzari-ships-from-the-first-2-books/) is one reader’s question, and [Part 3 ship designs](https://frontierssaga.com/community/frontiers-saga-ship-designs/part-3-ship-designs/) is about the look of Aurora on two covers. Orochi and Contra are named too, without a word on what they are.

What readers say here is what they remember. We have not checked it in the books.
