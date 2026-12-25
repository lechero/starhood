# The United Systems Navy: fleet dossier

**Spoilers.** This file gives away the end of book one. Every line that does so starts with "Spoiler:". Drop those lines and the rest is safe.

Facts come from *The New Species* by [u/itsdirector](https://www.reddit.com/user/itsdirector/), narrated by SciFi Stories. The models, the drawings and the sizes are Starhood's own.

## How to read this

- A fact carries its chapter and its time in the audio version: (ch 2, 9:17). With nothing added, the book states it.
- **Worked out** in a citation means that the [evidence log](evidence.csv) had to draw a conclusion. Under the heading "Worked out", the conclusion is ours and rests on the facts cited beside it.
- **Ours** means Starhood made it up. The book is silent or vague there.
- Lengths are copied from [`new-species-fleet.ts`](../../src/engine/new-species-fleet.ts). The book gives none. If the two differ, the table is right.
- "On our model" was counted from the `*.data.ts` files on December 25, 2026. Hulls still change.
- Names were heard, not read. Spellings may be wrong.

## Doctrine

**Hit first, from where nobody looks.**

- A captain jumps inside a system, in the middle of a fight, with shields up and guns ready. For human crews this is routine (ch 3, 22:01). A Republic drive would go critical if it tried (ch 17, 2:50:57).
- Every ship shares what its sensors see. Together they make one map, and it shows where friends are about to shoot (ch 23, 4:27:30; ch 7, 1:05:05).
- Ships dodge a shot from the moment it is fired. Only a great many shots at once will hit them (ch 23, 4:30:21).
- Carriers empty their docks before a battle, and the fleet spreads out so that its lines of fire cross (ch 19, 3:19:38).
- Battleships fire their main guns only when a miss would fly clear of the system (ch 21, 3:52:46). When they cannot, they close in and use the small guns (ch 21, 3:57:20).
- Against an enemy that exterminates, the fleet may not leave. A captain who orders a retreat loses the ship and risks life in prison or death (ch 19, 3:29:48 and 3:30:21).

**Why there are no cruisers.** The book gives two reasons. Exact jumps made the class pointless (ch 12, 1:57:01). And a cruiser is too small to carry a battleship's shields or reactors (ch 34, 7:22:22).

**What this asks of a hull.** Thrusters on every side. Forward guns that meet at one point. Docks that take whole warships. Shields that stay up through a jump.

## The size of the navy

- Four member species share one government (ch 27, 5:27:56). The navy belongs to all of them. Members may keep police, but no fleets (ch 36, 7:58:40).
- One fleet is five million ships (ch 36, 8:06:26; ch 25, 5:00:42).
- Officers put the enemy's 250 million ships at five to one (ch 5, 40:03, worked out), which makes about 50 million of their own. The Republic was told the same figure (ch 27, 5:28:49).
- Worked out: ten fleets are named or numbered, and 10 × 5 = 50 million. The log marks these lines as a conflict. We think that they agree.
- Its factories are excellent and its shipyards are few (ch 41, 9:22:51). A new fleet takes a year and a half at the least (ch 41, 9:23:20).

| Fleet | Where the book puts it |
| --- | --- |
| First | On guard over the Dorin homeworld (ch 20, 3:43:30; ch 25, 5:06:02) |
| Second | Invasion force, lands troops first (ch 33, 7:05:28). Liberty belongs to it (ch 33, 7:15:39) |
| Third, Fifth | Invasion force, land troops first (ch 33, 7:05:28) |
| Fourth | Defends Sol. Five million ships (ch 25, 5:00:42 and 5:06:02) |
| Sixth | In heavy fighting at a place heard as Ranger (ch 25, 5:06:02) |
| Seventh | Could be called back from a place heard as Haler 3 (ch 25, 5:05:45). Invasion force, holds the space round the planets first (ch 33, 7:05:28) |
| Eighth, Ninth | Invasion force, hold the space round the planets first (ch 33, 7:05:28) |
| Tenth | Fought the third attack on Sol (ch 25, 5:01:48). Lost many ships to a mutiny, see [the others](fleet-others.md) |

## Design language

**The book says**

- Warships are built to work, not to please (ch 36, 8:03:27).
- Carriers are bulbous because the first one was carved from an asteroid (ch 36, 8:03:35). HSS Aurora is that ship. See [the others](fleet-others.md).
- Battleships look like sticks because they are nearly all hardpoints (ch 36, 8:04:31).
- Fighters are the exception. They fly in air, so they are sleek (ch 36, 8:03:18).
- Thick plates, some flat and some half-round, make Thanatos look like driftwood (ch 2, 8:23).

**Ours.** Two families from one shipyard. *Knotted* ships are frigates, destroyers and carriers: long plates that overlap like bark. *Squared* ships are battleships, the flagship and the dreadnought: a straight bar with collars and a grid of guns. Colors and lamps are in [art direction](art-direction.md).

**The kit, as built.** `us-kit.ts` holds the parts that every hull shares.

| Piece | What it does |
| --- | --- |
| Bark | Lays long overlapping plates along any swept hull |
| Bar and collars | Lays slabs in lanes on the four faces of a squared hull |
| Split bow | Ends a carrier like a broken log, slab after slab |
| Turret seats, gun shelves, missile beds, trenches | Hold parts, so that no gun is part of the mesh |
| Thruster block, main drive | Round jets on every side, bundles aft |
| Dock door with lamps, docking lug | Take ships in and hold them |
| Window rows, lit decks, roads | Carry the scale |

## Class list

| Class | Length | Basis | Role | Crew |
| --- | --- | --- | --- | --- |
| ET-21 fighter | 16 m | ours | Police, close support | One or none |
| Ship's bus | 9 m | ours | Rides inside a carrier | Not said |
| Disruptor buoy | 12 m | ours | Stops warp | None |
| Diplomatic shuttle | 22 m | ours | Guests | Not said |
| Drop shuttle | 24 m | ours | Marines | A pilot and 13 Marines |
| Frigate, Valor | 160 m | inferred | Escort, first contact | Not said |
| Scout frigate, Armstrong | 160 m | inferred | Finds the enemy | Not said |
| Destroyer, Liberty | 300 m | inferred | Kills larger ships, lands Marines | Not said, and about 130 Marines |
| MAC defense platform | 400 m | ours | Guards a planet | Not said |
| Diplomatic carrier, Thanatos | 2,400 m | inferred | Envoy and carrier | Not said |
| Battleship, Tripoli | 4,800 m | inferred | Long-range fire | Not said |
| Fleet flagship, Lacedaemon | 5,000 m | inferred | Command | Not said |
| Fleet carrier, Leviathan | 5,400 m | inferred | Brings destroyers and fighters | Not said |
| Spoiler: dreadnought, Nidhogg | 9,600 m | ours | Ends wars | Not said |

The log gives no crew number for any warship of this navy.

## ET-21, fighter

**What she is for.** Policing ships that ignore docking rules (ch 21, 3:59:44). In war, close support over a planet.

**The book says**

- Fighters have a very short range and little firepower (ch 21, 3:59:44).
- The ET-21 is the best of them: two 50 mm guns and four places for missiles (ch 21, 4:01:45).
- Her guns fire 5,000 rounds a minute (ch 38, 8:29:15).
- On patrol she loads plain jacketed rounds (ch 21, 4:02:31). Against ships she can load armor-piercing rounds that burn inside a hull with air in it (ch 21, 4:01:54 and 4:02:16).
- One flight hunts gun positions on the ground (ch 38, 8:26:38). It keeps to its cannon there, because the mission limits EMP (ch 38, 8:27:26).
- She can be flown from afar, so the pilot feels no turns (ch 38, 8:28:59). The bay on Thanatos has flight consoles behind glass (ch 36, 7:49:21).

**Worked out.** She flies with a pilot aboard or without one. Chapter 38 calls her unmanned. The canopy on our model is a choice between the two.

**Ours.** The shape: one smooth body, short swept wings, two tail fins. The size.

**On our model.** Two 50 mm autocannons, four missile pylons, one seeker head, one flare box. Close views: cockpit, missiles, engines.

**Carried by.** Thanatos has 100 (ch 8, 1:15:45). A fleet carrier has 500 (ch 12, 1:56:21).

**Open.** Were fighters flown by people aboard at the third attack on Sol? How far is "very short range"?

**Aliases.** ET21, fighter. The captions once give her guns as 250 mm.

## Drop shuttle

**What she is for.** Puts one squad of Marines on the ground and fetches it.

**The book says**

- She seats 13 Marines in armor and has a hatch at the back (ch 30, 6:28:51; ch 30, 6:28:34, worked out).
- A shield stands in the hatch. Marines step out through it (ch 35, 7:41:15).
- Her shields ignore fire that was not made to hit aircraft (ch 35, 7:40:02).
- She has defense turrets that fold out (ch 30, 6:28:10).
- Clamps catch her when she docks (ch 30, 6:31:49).
- A hit turns the cabin red and starts an alarm that nobody can switch off (ch 35, 7:39:47 and 7:40:19).
- She can hover low for a pickup when the ground will not take a landing (ch 38, 8:37:42).

**Worked out.** The boat that took Lowelana's crew to Valor is probably of this kind (ch 3, 26:02, worked out).

**Ours.** An armored box between four engine pods, on two skids. A seat for twelve along the walls and one on the bulkhead.

**On our model.** One 50 mm autocannon. Inside: one light shield. Close views: cockpit, hatch, pods.

**Check.** The book has turrets, in the plural. Our model has one chin gun.

**Open.** Does she carry anything besides the squad?

## Diplomatic shuttle

**What she is for.** Brings guests over in comfort.

**The book says**

- An envoy rides one to Thanatos (ch 28, 5:46:53).
- Good seats, tables and a fridge with human food (ch 28, 5:47:07).
- Large windows that show almost everything outside (ch 28, 5:47:16).

**Ours.** The drop shuttle's frame under a smooth skin. Six wide panes on each side and a door where the seventh would be.

**On our model.** No weapon. Inside: one light shield. Close views: windows, cockpit, engines.

**Open.** Is she armed? The log does not say. Ours is not.

## Ship's bus

**What it is for.** Thanatos is so large that she has roads and a bus service (ch 9, 1:21:12).

**The book says**

- Eight minutes from the guests' quarters to the repair bay (ch 9, 1:21:12). Ten more to the corridor that leads to the bridge (ch 9, 1:26:15).
- Visitors take one to a room like a cafeteria (ch 28, 5:48:11) and to a debrief (ch 41, 9:13:21). A sign at one stop points to the fighter bay (ch 36, 7:47:38).

**Worked out.** These two rides set the length of Thanatos, and through her of every large ship. See the [scale study](scale.md).

**Ours.** The whole vehicle: four wheels, open sides, two benches back to back. There are no seats in front, because a Gont stands on four legs.

**On our model.** No weapon. No drive either. She has wheels. Close views: benches, front.

**Open.** How fast does it go? One number would settle nine ships.

## Disruptor buoy

**What it is for.** The enemy's trick turned round. Ships that attack have to leave warp outside the system and come in on impulse (ch 33, 7:07:51).

**Worked out.** The navy probably learned how from its scouts. They scanned the enemy's machines well enough to draw plans of them (ch 16, 2:39:33; ch 32, 6:53:53, worked out).

**Ours.** Three rings that fold flat in a missile bay, round a cheap copy of an FTL drive. The size.

**On our model.** No weapon. The jammer is part of the hull. Close views: core, rings.

- Spoiler: buoys like these held Prime 29 in place (ch 41, 9:20:15). The fleets left them behind when they pulled out (ch 39, 8:56:44).

**Open.** How far does one buoy reach? How many ring a system?

## USSS Valor, frigate

**What she is for.** One of ten frigates that Thanatos carries. She is the one sent out to Lowelana (ch 2, 9:02).

**The book says**

- A little larger than Lowelana (ch 2, 9:17), and smaller than an Omni Union destroyer (ch 3, 20:50).
- MACs as main guns, a drive that jumps in battle, and a holographic map on the bridge (ch 7, 1:04:02). Her small guns are called mini-MACs (ch 7, 1:05:45).
- Chain guns whose rounds a destroyer's shield cannot stop (ch 7, 1:09:02).
- Main engines, and engines on deck and keel at both ends (ch 7, 1:08:15). She can drop straight down (ch 7, 1:05:37).
- Two cargo bays in the nose, with airlocks under them (ch 7, 1:09:26 and 1:10:21). Her captain vents them to push the bow up.
- A conference room (ch 4, 31:39), a medbay with guide lights in the floor (ch 5, 44:13) and a galley (ch 7, 1:02:57).
- She carries an A2 warhead. Ordinary war does not allow it (ch 5, 40:53).
- She destroyed two destroyers with one salvo (ch 3, 20:50). Later she killed five more and a disruptor, alone (ch 7, 1:11:41).
- She answered the enemy's hail once. It got into her systems and nearly made her fire on Lowelana (ch 31, 6:42:59).

**Worked out**

- She shoots down missiles with lasers (ch 3, 21:53, worked out).
- Her shield fell from full to 2 percent in one fight. The readings are in [battles](battles.md).

**Ours.** The hull: two long cannons in open trenches beside a blunt bow, bark over the rest. Where each gun stands, and how many.

**On our model.** Two MAC cannons, four mini-MACs, six chain guns, eight point-defense lasers, two beds of missile cells, one shuttle bay. Inside: one heavy reactor, one tactical FTL drive, two shield generators, one ship’s mind. Free: one keel bed, two quarter racks. Close views: guns, shuttle bay, thrusters.

**Check.** The book puts two cargo bays in her nose. Our model has none there.

**Sisters.** Pride, Shield, Rosenthal, Spear, Gambler, Grateful, Carnivore, Bulk and Sword (ch 37, 8:12:42). Valor and these nine make ten. The captions run "Grateful Carnivore" together. Only as two names do they add up to ten.

- **Sword** was the target of a cruiser that tried to ram. It died first, but its wreck and its mines hit her bow, her starboard batteries and her galley (ch 8, 1:16:08). She was repaired (ch 37, 8:12:42).
- Pride, Shield, Sword and Rosenthal came to help in the second attack (ch 7, 1:03:46).

**Open.** How many people serve aboard? How many guns has she?

## USSS Armstrong, scout frigate

**What she is for.** Goes far ahead, looks, and brings the picture home.

**The book says**

- A frigate (ch 22, 4:05:59) in the scout role (ch 19, 3:24:21). Many of her turrets made way for scanners (ch 22, 4:06:54).
- She has every kind of scanner there is. Nobody has managed to fool all of them at once (ch 16, 2:33:42).
- Two MACs that throw spinning slugs (ch 22, 4:08:00), sabot guns and missiles (ch 22, 4:09:25), and thrusters on keel and deck (ch 22, 4:11:15 and 4:13:05).
- She stops in the dark between stars, scans, and moves on (ch 16, 2:30:07). She answers no hails and stays away from wrecks (ch 16, 2:34:14).
- She searched 18 systems in two days (ch 16, 2:30:15). Then she found the stronghold (ch 16, 2:43:45).
- This is Captain Neil's first command (ch 16, 2:29:11). The AI Omega flew her in the third attack on Sol (ch 22, 4:05:06).
- She carried no landing craft (ch 25, 4:57:29).
- She destroyed 12 ships in that battle (ch 22, 4:13:22).

**Her end**

- Spoiler: a stray MAC slug broke her shield and killed the port engine (ch 22, 4:09:48). One person died there (ch 22, 4:10:12).
- Spoiler: a second slug went in through an empty storage bay and out through the FTL chamber (ch 22, 4:17:03). Two engineers died and two were lost to space (ch 22, 4:17:12).
- Spoiler: the captain sent everybody who was not needed to the escape pods (ch 22, 4:19:27), flew in among the disruptors and overloaded the drive (ch 22, 4:24:32).
- Spoiler: she was the only ship that the navy lost in the battle (ch 23, 4:31:58).

**Ours.** Valor's hull in darker paint, with two sensors on the back and cooling fins on the shoulders. She keeps two of Valor's four mini-MACs.

**On our model.** Two MAC cannons, two mini-MACs, six chain guns, six point-defense lasers, two sensor suites, one bed of missile cells, one shuttle bay. Inside: one heavy reactor, one heavy FTL drive, two shield generators. Free: one storage bay, two quarter racks. Close views: sensors, shuttle bay, cooling fins.

**Check.** She has a shuttle bay on our model, because she shares Valor's hull. The book says she had no landing craft. Show the bay empty.

**Sisters.** None named.

**Open.** How many serve aboard?

- Spoiler: did the pods get away? The log does not say.

## USSS Liberty, destroyer

**What she is for.** Jumps to the blind side of a bigger ship and kills it. She also lands Marines.

**The book says**

- A destroyer of Second Fleet under Captain Young (ch 33, 7:15:39).
- Destroyers of this navy are half again the size of the Republic's (ch 36, 7:48:48).
- At least two MACs, called 1 and 2 (ch 34, 7:29:37). They need time to charge after a jump, so the crew starts before it (ch 34, 7:28:09).
- Chain guns that fire 8,000 rounds a minute (ch 34, 7:28:26). Open space and special coolers keep them from melting (ch 34, 7:28:42).
- Thrusters that let her turn with a battleship and stay under its guns (ch 34, 7:29:14).
- A landing deck with a gangway (ch 30, 6:32:04) and a drop bay (ch 34, 7:24:28).
- Screens in place of windows (ch 31, 6:39:02). One mirror turns into an outside view of the ship (ch 31, 6:38:54).
- Her count before the battle in chapter 34: 223 corvettes, 118 frigates, 52 destroyers and 7 cruisers (ch 34, 7:21:59). The cruisers were insurrectionists (ch 34, 7:22:06).
- One battleship more after it, her first (ch 34, 7:31:30). See [battles](battles.md).
- She has nearly used up her A3 weapons (ch 30, 6:27:54). Such weapons need an admiral's word (ch 30, 6:30:12).

**Worked out**

- 223 + 118 + 52 + 7 = 400 ships before the battleship.
- She carries a company of Marines (ch 31, 6:46:14, worked out). A company is ten squads (ch 31, 6:40:58), and 10 × 13 = 130.

**Ours.** A split bow with the two cannons back to back between long cheeks, so that both hit one point. A landing deck cut through from side to side. Her tally painted beside the bridge.

**On our model.** Two MAC cannons, six mini-MACs, 12 chain guns, 12 point-defense lasers, four beds of missile cells, two shuttle bays, one troop bay. Inside: two heavy reactors, one heavy FTL drive, three shield generators, one ship’s mind. Free: one keel bed. Close views: twin cannons, landing deck, kill marks.

**Sisters.** USSS Orion (ch 10, 1:38:55, worked out). Five more destroyers were in the test team: Idaho, Tokyo, Malice, one heard as Rosgath and one heard as Anin or Inok (ch 33, 7:16:19). They are of the class, but of other fleets.

**Open.** Her crew without the Marines. The number of her small guns. Whether the corvettes in her count were disruptors.

## MAC defense platform

**What it is for.** One big gun in orbit over a colony.

**The book says**

- Platforms are ordered for planets and moons. Parts come from many stations and are put together at Sol (ch 19, 3:19:55).
- The first could be assembled within three days (ch 20, 3:39:44). Later the work was still on time, but that grew harder while the invasion fleet gathered (ch 29, 5:57:14).
- The AI Omega helped to build them (ch 29, 5:58:03).

**Ours.** Everything one sees. A gun with a station bolted round it, made of six kinds of module that fit a freighter: five barrel sections, eight power blocks, eight radiators, a breech, four thruster arms and a control pod for six.

**On our model.** One heavy MAC, eight point-defense lasers. Inside: two heavy reactors, one shield generator. Free: two breech beds. Close views: power ring, control pod, thruster arms.

**Open.** The log never shows one firing. How large is the gun? How many were ready for the third attack?

## USSS Thanatos, diplomatic carrier

**What she is for.** Her papers call her a diplomatic ship (ch 11, 1:44:11). She carries the envoy and the means to bring the envoy home. Later she becomes an embassy that can fight (ch 29, 6:08:49).

**The book says**

- To Lowelana's crew she looks at least double the size of any battleship they know (ch 1, 6:48). On a station's sensors she looks like a small comet (ch 14, 2:09:55).
- Thick plates cover nearly all of her (ch 2, 8:23).
- Four great guns, two above and two below (ch 2, 8:45). Each is bigger than Lowelana (ch 2, 8:53).
- Ten frigates and 100 fighters (ch 8, 1:15:45). Her docks were built to take whole frigates (ch 36, 7:46:29).
- She holds a guest ship with three massive clamps (ch 23, 4:34:59). When all docks are busy, ships wait in line (ch 23, 4:34:45).
- She moves fast for her size and stops like a small ship (ch 14, 2:11:50).
- Aboard are a repair bay (ch 9, 1:21:12), a mess and a gym (ch 13, 2:04:49), a morgue (ch 13, 2:03:44), a fighter bay with dozens of fighters in one row (ch 36, 7:47:46), and a quiet command room in front of the bridge (ch 36, 8:00:01 and 8:00:35).
- She has less armament than most carriers (ch 12, 1:49:55) and is still better armed than anything Uleena has met (ch 12, 1:49:38).
- The AI Omega helped to design her and suggested the name, after the Greek figure of death (ch 11, 1:41:00).
- Most of her engineers are Gont (ch 3, 27:40).
- Omega puts the force needed to beat her and her ships at 315 of the enemy's (ch 29, 6:06:29).
- Two admirals, one from each side, lead the joint fleet from her (ch 37, 8:14:11).

**Worked out**

- She is the anchor of our size ladder. See the bus above.
- Eleven captains stood on her bridge (ch 9, 1:31:40). Ten frigates and Thanatos herself make eleven.
- Captain Reynolds serves on her (ch 23, 4:25:03). Whether Reynolds commands her is not certain.

**Ours.** The outline, with one swelling under each of the great guns. Five docks a side, three of them open. A split bow. Roads behind glass with buses on them.

**On our model.** Four heavy MACs, 12 mini-MACs, 40 chain guns, 32 point-defense lasers, ten docks for frigates, two fighter bays. Inside: four capital reactors, one capital FTL drive, six heavy shields, one ship’s mind. Free: one crown bed, one keel bed. Close views: frigate docks, bridge, split bow.

**Sisters.** None named.

**Open.** Her length. Her crew. Do other diplomatic carriers exist? Is the deck MAC that she fired in chapter 7 one of the four (ch 7, 1:09:52)?

## USSS Leviathan and USSS Kali, fleet carriers

**What they are for.** The same idea as Thanatos, built for war (ch 12, 1:56:05).

**The book says**

- 30 destroyers and 500 fighters each (ch 8, 1:15:45; ch 12, 1:56:21). Every destroyer has a captain of its own (ch 10, 1:32:22).
- Eight MACs (ch 12, 1:55:24 and 1:56:21). Point defense and 90 chain guns, 45 on each side (ch 12, 1:56:28).
- Leviathan makes Thanatos look small (ch 12, 1:56:37).
- Kali is bulky and still turns well. She can fight whole fleets for a while, though not battleships (ch 21, 3:49:35).
- A carrier could probably take on one battleship, by a later account (ch 36, 7:49:04).
- Early carriers had spare room in the hull. It was used for about 500 fighters (ch 36, 7:48:02).
- The class is getting old (ch 36, 7:48:33). A new design for 50 destroyers is rumored (ch 36, 7:48:41).
- On patrol, Kali found a comet that would have become a danger in about four years (ch 10, 1:32:52).
- The design joins Gont engineering to human ideas (ch 36, 7:47:55).

**Ours.** The swelling amidships. Three rows of five docks a side. Fighter bays as lit seams between the slabs.

**On our model.** Eight heavy MACs, 90 chain guns, 64 point-defense lasers, ten fighter bays, 30 docks for destroyers. Inside: eight capital reactors, two capital FTL drives, 12 heavy shields, one ship’s mind. Free: one crown bed, one keel bed. Ten bays of 50 fighters make 500. Close views: destroyer docks, bridge, split bow.

**Sisters.** Leviathan and Kali are the two that are named.

- USSS Orion docks with Kali (ch 10, 1:38:55, worked out). USSS Roma serves with her under Captain McKenzie (ch 21, 3:54:06). The log does not give Roma's class.

**Open.** Crew. How do they launch destroyers while under way?

**Aliases.** Kali was heard as Ki, Kaye, Coli and Colie.

## USSS Tripoli, Agincourt and Arumara, battleships

**What they are for.** Long-range fire. They are also the target that everybody aims at (ch 21, 3:51:13).

**The book says**

- 250 anti-ship weapons of several kinds, besides chain guns and point defense (ch 12, 1:56:53).
- Double the length of Thanatos at half her thickness (ch 12, 1:57:11).
- A squared rod with smaller rods and bumps all over it (ch 12, 1:55:39). MACs large and small cover the hull (ch 21, 3:50:04).
- One slug can go through several ships (ch 21, 3:52:29). On a planet it could take out a large city (ch 21, 3:53:09).
- Strong shields and a great mass of armor. For a long time no destroyer could touch such a ship (ch 34, 7:23:02).
- They still have weak points. A rammer full of mines can breach the hull (ch 21, 3:57:44). Tripoli lost all her shields in the third attack (ch 21, 4:03:37).
- They cost a lot to run and rotate out often, even in war (ch 21, 3:51:05). Everyone aboard gets danger pay (ch 21, 3:51:13).
- Command of one is a high honor (ch 21, 3:50:21). Arumara is a Knuknu ship (ch 21, 3:50:47).

**Ours.** The spinal cannon that runs along her axis. The log has no gun of that kind. The grid that repeats on all four faces. The name mega-MAC for her largest turrets: the log uses it for one other ship only.

**On our model.** One spinal MAC, eight mega-MACs, 41 MAC cannons, 40 beds of missile cells, 160 mini-MACs, 80 chain guns, 80 point-defense lasers, one large sensor array, four shuttle bays. Inside: six capital reactors, two capital FTL drives, ten heavy shields, one ship’s mind. Free: one deck bed, one keel bed. The guns and the missile beds are the book's 250: 1 + 8 + 41 + 160 + 40 = 250. Close views: bow, bridge, gun grid.

**Sisters.** Tripoli, Agincourt and Arumara are the three at Sol (ch 21, 3:49:43).

- **Conflict.** Four ships of this shape arrive (ch 12, 1:55:39). Only three battleships are named (ch 21, 3:49:43). One ship is unexplained.

**Before them.** The first modern battleship served 36 years (ch 36, 8:04:48). She was lost with everybody aboard in the first battle of Sol, in a human civil war (ch 36, 8:04:56). Her name means Spear of Justice in Alumari. The captions make it HRA or Hingro. We have no model of her and need none.

**Open.** Crew. The fourth ship.

**Aliases.** Agincourt was heard as Aen Court and Ain Court, Arumara as Aruma.

## USSS Lacedaemon, fleet flagship

**What she is for.** Commands. She is not meant to fight (ch 33, 7:10:56).

**The book says**

- Larger than a standard battleship, mostly through extra armor (ch 33, 7:10:41).
- Fewer weapons than most battleships (ch 33, 7:10:50), and still nearly their punch (ch 33, 7:10:56).
- She leads five million ships (ch 33, 7:10:56).
- Her command center is also the bridge, and it never rests (ch 33, 7:11:28).
- Aboard a flagship the admiral decides on discipline and movement. On other ships the captain does (ch 33, 7:13:25).

**Worked out.** She leads Second Fleet. The log does not say so outright. It names Second Fleet under Admiral Archibald in the next chapter (ch 34, 7:25:33).

**Ours.** A battleship's bar inside four walls of armor that stand off from it. A long low citadel for the staff. A state dock for one visiting frigate.

**On our model.** One spinal MAC, six mega-MACs, 30 MAC cannons, 80 mini-MACs, 80 chain guns, 120 point-defense lasers, eight large sensor arrays, 50 beds of missile cells, one dock for a frigate. Inside: six capital reactors, two capital FTL drives, 16 heavy shields, one ship’s mind, one tactical link. Free: two keel beds. That makes 167 anti-ship weapons against Tripoli's 250: 1 + 6 + 30 + 80 + 50 = 167. Close views: two shells of armor, command citadel, state dock.

**Sisters.** None named. Tenth Fleet had a flagship too, with a mostly human crew. Mutineers tried to destroy her and failed (ch 33, 7:11:12).

**Open.** Crew. Are flagships built as such, or are they battleships that were rebuilt?

## Spoiler: USSS Nidhogg, dreadnought

Safe to say: she is a dreadnought, she cannot be used in a friendly system (ch 8, 1:18:13), and she hardly ever does anything (ch 16, 2:29:26).

- Spoiler: **what she is for.** She destroys stars, and the worlds round them. Everybody is meant to half know it, so that nobody starts a war of extermination (ch 35, 7:34:43).

**The book says**

- Spoiler: a beam from her bow makes a star explode (ch 35, 7:34:09), and she survives the blast (ch 25, 4:57:04).
- Spoiler: she also has Mega MACs (ch 35, 7:34:09). They have been used several times, only against stations (ch 40, 8:59:51).
- Spoiler: she is so large because of her layers of armor and her extra reactors and shields, not because of the beam (ch 35, 7:34:18).
- Spoiler: she cannot dodge (ch 40, 9:04:43). She can stand up to a fleet of battleships for a long time (ch 36, 8:07:08).
- Spoiler: the weapon needs time to charge (ch 40, 9:04:07). The energy gathers at the bow (ch 40, 9:06:22), and the whole ship shakes when it fires (ch 40, 9:06:29).
- Spoiler: she has no windows (ch 40, 9:06:54).
- Spoiler: an admiral always commands her (ch 40, 8:58:38). Nobody may volunteer for her crew (ch 40, 8:58:12), and all of them are checked closely (ch 36, 8:07:32).
- Spoiler: her arrival has a signal of its own. Whoever hears it without warning must leave the system at once (ch 33, 7:16:51 and 7:17:14).
- Spoiler: she was built after the war with the Dorin (ch 36, 8:06:58; ch 41, 9:18:17). Until chapter 40 the beam had only been fired in tests (ch 40, 8:59:43).
- Spoiler: she is named after the dragon that gnaws at the roots of the world tree (ch 40, 9:05:44).
- Spoiler: she is the only dreadnought that the navy admits to (ch 36, 8:06:58). A reserve of unmanned twins lies hidden in deep space (ch 35, 7:35:08), watched by a small fleet that needs no crews (ch 35, 7:35:15).

**Conflict**

- Spoiler: chapter 35 gives her under three minutes to set off a star (ch 35, 7:34:09). In chapter 40 the beam runs for many minutes (ch 40, 9:07:16). Use "minutes".

**Ours**

- Spoiler: three shells of armor, one inside the other, with gaps that show the next. A stepped well in the bow for the beam. The name "stellar lance". The size: the book gives no comparison, so twice a battleship is our choice.

**On our model**

- Spoiler: 12 mega-MACs, 24 MAC cannons, 160 point-defense lasers, one dock for a frigate. Inside: one stellar lance (part of the hull), 20 capital reactors, 40 heavy shields, four capital FTL drives, one ship’s mind. Free: one keel bed, one starboard bed. Close views: the well of the lance, shell within shell, service dock.

**Open**

- Spoiler: how long does she charge? How far off must she stand? How many serve aboard?

**Aliases.** Nidhog.

## Names without a class or a model

| Ship | What the log has |
| --- | --- |
| USSS Roma | With Kali's group, Captain McKenzie (ch 21, 3:54:06). No class |
| Idaho, Tokyo, Malice, Rosgath, Anin or Inok | Destroyers of the test team, one from each fleet (ch 33, 7:15:02 and 7:16:19) |
| First modern battleship | See Tripoli (ch 36, 8:04:48) |

"Arnold" is on the task card. The log has no such ship, so we leave the name out.

## Where the card and the log disagree

- **Cruisers.** The card gives one reason for giving them up. The log gives two. Both are above.
- **Losses on Sword.** The case study card gives 15 dead and 25 hurt. The log has the damage and no figures for people.
- **Tenth Fleet.** The log contradicts itself on how many ships the mutineers took: nearly half, or most. See [the others](fleet-others.md).

## Open questions for the whole navy

1. USS or USSS? The log uses USSS for all of them.
2. Which species crew which ships, and does it change the fittings? Known: Arumara is Knuknu (ch 21, 3:50:47). A Marine squad mixes four species (ch 30, 6:14:39).
3. Crew numbers, for any ship at all.
4. Over half a million of something are at Sol, either destroyers or carriers (ch 36, 7:48:56). The caption does not say which.
