# Story mode on /admiral

`/admiral` can tell a story on top of the flight. The first one is **First Command**: Aurora musters a task force at the Moon, guards the mining companies at Ceres, builds up her own arsenal, and searches the outer system for whoever is arming the raiders.

The story is a gameplay choice (tier E). It is opt-in, it never resets the flight, and nothing in it can be lost for good: a raid that is missed or lost costs a claim some condition, which mends by itself.

## Playing it

Open the **Story** board from the strip of boards under the header, or press **M**. **Begin the story** starts it on the flight as it stands, wherever Aurora is. **Leave the story** at the foot of the board drops it and leaves the flight, the fleet's books and the bunkers as they are.

| Chapter | Where | Orders |
| --- | --- | --- |
| 1 · Muster | Earth to the Moon | Sail to the Moon. Load 60 t of fleet stores at the lunar yard (2 h). Take Shackleton and Tranquility under command |
| 2 · The Ceres claims | Ceres | Sail to Ceres. Start Aurora's own gathering. Put 20 t of stores ashore at each of the three claims. Drive off a raid |
| 3 · Arsenal | Ceres | Bring 600 kg of ore aboard. Fabricate a weapons reload, a refit, a scout or a harvester, a picket flight and two recon drones |
| 4 · The search | Beyond the belt | Meet the Hollow Crown raid. Launch a recon drone. Find the Jung incursion |
| Epilogue · Contact | Sol | The contact report, and how the command went |

Orders are ticked off from what the flight itself shows, so they can be met in any order and by any means the game allows. Only what is built and landed after the story begins counts. An order that can no longer be carried out, such as a refit when every refit is at its last tier, is not asked for.

## What is on the deck

- **The Story board.** The chapter, its orders with their progress, the raid in hand, the search chart, the claims, the task force and the signals log. An order carries a button that opens the place in the game where it is carried out, or gives the order itself.
- **The orders line.** One line over the chart with the order to work on now and its button. It turns red while a raid is called. Notices fade after ten seconds, alarms after sixteen.
- **Chapter cards.** Each chapter opens with its orders on a card. The voyage clock is held while a card is up and runs on when the orders are taken. **Read the orders** on the board shows the card again.

## The task force

Shackleton (battleship, 110 HP) and Tranquility (support frigate, 80 HP) join at the Moon. Both fight beside Aurora from then on, in a raid or at battle stations for an exercise. One of them can be left on guard at the claims: she then stays out of fights away from Ceres, and saves a claim 20 points of a raid nobody meets.

## The claims

| Claim | Company | Sends |
| --- | --- | --- |
| Ahuna Mons | Ahuna Ice Combine | Water ice |
| Occator brine | Brightwater Hydrates | Hydrated ore |
| Ernutet | Piazzi Metals | Iron–nickel |

A supplied claim pays a retainer of 60 cr and sends 40 kg of what it digs every twelve hours, both scaled by its condition. At most eight periods are paid for one absence. Condition mends a point an hour while no raid stands over the claim.

## Raids

- The first raid is called six hours after the first claim is supplied. Later ones come every 2.5 days, and every 3.5 days once the search has its clue.
- A warning gives ten hours to meet the raid and slows a voyage clock running faster than one minute a second.
- **Battle stations** on the orders line opens the fight with the raiders named, the task force and up to two picket flights, two fighters each. The window stops running while the fight is on. A fight left half done is picked up again from the same button, and it survives a reload.
- The raiders come in from 95,000 km out, as in every battle at [true distances](SHIP-ART.md#battles-at-true-distances). In test fights at Ceres they were first found 21 to 107 minutes in, and the fights ended after one to two and a quarter hours of battle time. Run the clock at 600× or use **Next event**.
- Driving the raiders off, or holding out until they break off, pays a bounty of 150 cr a raider and costs the claim nothing.
- A raid that is lost or not met plunders the claim: 35 points of condition, less 10 a picket flight and 20 for a ship on guard, and never less than 5.
- Chapter 2 sends one raider. From chapter 3 they come in pairs. The first raid of the search is Hollow Crown with a Jung-built gunboat.

A fight takes Aurora off her berth, and her craft fly only from one. The orders line offers **Return to berth** afterwards. The standing order for harvesters ends when she leaves, so it has to be given again.

### Commanding a raid

Both **Battle stations** and **Battle grid** on Local take you into the same raid. Switch between **Fleet**, **Grid** and **Circular** during a fight. Fleet keeps the original camera and fire controls. Grid gives a block destination, Z height and a formation preview. Circular fills the screen with a bearing plot, an allied roster and a threat list. On phones, tap **Allies** or **Threats** to open each list.

Select Aurora or another ally to center Circular. Bearings run clockwise from the encounter's +X axis toward +Y. Elevation is above or below the encounter plane. Range includes height, and positive closure means the contact is getting closer. Dashed spokes show estimated positions for lost tracks, and a contact nobody has found yet is not shown. The rings are the same railgun, point defense and fighter gun ranges as on the chart. A distant escort stays selectable at the rim. Select a hostile ship or fighter to change the weapons lock. Selecting an incoming round leaves that lock alone.

Select a deployed fighter to hold the clock and open **Flight control**. Choose the fighter, its wingman pair, or the available squadron. Opposite seats in the same launch lane of a flight form a pair. Returning craft are unavailable. Story pickets have their own roster. **Select only** keeps the group ready for the existing movement controls. Shift-click still edits a group.

- **Attack** pursues a specific contact up to 3,500 km away. Fighters can intercept missiles and torpedoes with their guns, which reach 300 km. A round is far too fast to follow, so they get in line with where it will pass. The order is refused when that is out of reach.
- **Patrol** circles an ally 100 km beyond its hull, once round in two hours, and flies out to meet ships and fighters within 3,500 km.
- **Defend** holds a close screen 850 m off an ally's hull and fires at what its guns reach. Choose a threat class for either Patrol or Defend to restrict what the fighters engage.

Switching between Patrol and Defend, or changing the size of the group, keeps the ally and threat class you chose. If that ally joins the group, choose another before sending. Flights sent one after another to the same ally spread out around it. When an attack ends, a fighter without another order shows **Auto** and picks its own targets. In Fleet and Grid, an attack given to ships through a round reaches the hull under it. Only fighters can be sent after the round.

The clock returns to its previous state when the dialog closes. Raid saves keep accepted orders. A Grid or Line formation ordered while its fighters are still launching arrives together. The time shown is the slowest craft's, and can grow until the last of them is clear of the bow. After victory, a station return ordered during fighter recovery waits for the last landing and plots from the carrier's new position. The story card shows **Recovering craft** until then.

## The search

Six zones could hide a squadron: the Hilda triangle, Jupiter's Greek and Trojan camps, the Himalia group, the Phoebe reach and the Chiron drift. Where the incursion lies is drawn from the flight's own epoch, so it differs from flight to flight and stays put on one.

- Beating the Hollow Crown raid rules out two zones. Losing or missing it rules out one.
- A recon drone is launched at one zone and spent. It burns at 4 g all the way, so the nearer Aurora lies to a zone the sooner it reports. Every empty search rules out one more zone, and never the right one.
- The search chart shows the zones, the worlds they keep step with, Aurora, and every drone on its way.

## What is saved

The story is one optional slice of the saved flight, checked when it is read. A slice that does not read back is dropped and the flight is kept. Only the Admiral deck moves the story on: `/ship` and the other decks read the same flight and leave it alone. A flight reset ends the story with everything else.

## Not built yet

- The Jung squadron is found, not fought. What Aurora does about it is the next story.
- The task force's ships are drawn in battle only. They do not yet keep station beside Aurora on the charts.
- The claims are not marked on the Ceres chart.

## Where to edit

- [Words and balance](../src/lib/story/script.ts): chapters, ships, claims, raid timings, zones and every figure above
- [The rules](../src/lib/story/story.ts) and their [tests](../src/lib/story/story.test.ts): objectives, orders, raids, the search, the save schema and the picture the deck draws
- [The board, the orders line and the chapter cards](../src/components/ship/StoryBoard.tsx) and their [styles](../src/components/ship/story-board.css)
- [What the flight tells the story](../src/engine/ship-session.ts) (`storyFacts`, `settleStory`, `storyOrder`) and the [save tests](../src/components/ship/story-save.test.ts)
- [The raid's battle](../src/engine/vessel-battle.ts) (`BattleScenario`) and its [tests](../src/engine/battle-scenario.test.ts)
- [Picket flights and recon drones](../src/lib/flight/ship-industry.ts) in the fabricator
