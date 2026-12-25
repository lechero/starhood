# The Republic: fleet dossier

**Spoilers.** This file gives away a little of the end of book one. Every line that does so starts with "Spoiler:". Drop those lines and the rest is safe.

Facts come from *The New Species* by [u/itsdirector](https://www.reddit.com/user/itsdirector/), narrated by SciFi Stories. The models, the drawings and the sizes are Starhood's own.

## How to read this

- A fact carries its chapter and its time in the audio version: (ch 1, 4:00). With nothing added, the book states it.
- **Worked out** in a citation means that the [evidence log](evidence.csv) had to draw a conclusion. Under the heading "Worked out", the conclusion is ours and rests on the facts cited beside it.
- **Ours** means Starhood made it up. The book is silent or vague there.
- Lengths are copied from [`new-species-fleet.ts`](../../src/engine/new-species-fleet.ts). The book gives none. If the two differ, the table is right.
- "On our model" was counted from the `*.data.ts` files on December 25, 2026. Hulls still change.
- Names were heard, not read. Only Uleena, Urakari and Lowelana are confirmed spellings.

## Doctrine

**Stand in line, trade fire and come back tomorrow.**

- Republic ships form lines to shoot and move less than the human ones (ch 37, 8:19:39).
- They cannot jump in the middle of a fight. The drive would go critical (ch 17, 2:50:57). Sunlight disturbs it too, and the crew has to correct for that (ch 3, 22:26).
- A captain who is losing jumps blind. This custom is what led the enemy to the humans (ch 27, 5:28:19).
- Ships wait with idling drives, so that a whole fleet can leave at once (ch 27, 5:29:12).
- A net of probes that never leave FTL keeps watch (ch 6, 53:31).
- When a system is attacked, the systems next to it are cleared of people (ch 24, 4:46:16).
- A captain has to know where every round of the ship's own goes. Lowelana tracks each one, so that it hits no friend (ch 24, 4:42:30).

**Its old map was its worst weapon.** It showed only what the ship herself could see. It moved once in three seconds, and crews needed special training to read it (ch 27, 5:31:10). It was also bad at telling friend from foe (ch 23, 4:27:14). The Republic buys the human map (ch 27, 5:30:45). Later the fleet has it, sooner than planned (ch 36, 8:09:12).

**What this asks of a hull.** Wide arcs for the guns. Long endurance. Many places to patch.

## The size of the fleet

- Eight species (ch 11, 1:47:48). At war with the Omni Union for 30 years (ch 4, 34:45), and on the defensive (ch 1, 5:18).
- Nearly as many ships as the enemy's 250 million (ch 5, 39:32). A later line gives both sides 250 million (ch 29, 6:03:13). And it still loses.
- A normal fleet is one million ships (ch 27, 5:28:56).
- Every member also has a military of its own (ch 24, 4:45:50). It defends its home first and helps the Republic second (ch 28, 5:40:16).
- At the start of the war the yards built eight million ships in seven months (ch 41, 9:23:35). Nearly every member brought a shipyard with it (ch 41, 9:23:51).
- Worked out: that is over a million ships a month. A new human fleet of five million takes a year and a half at least (ch 41, 9:23:20), so the Republic builds about four times as fast, if the humans build one fleet at a time.

**The fleet sent to Sol**

- Two million ships (ch 27, 5:28:42), ready to jump in four days (ch 26, 5:09:16).
- Most of them come from two fleets, heard as Yori Rattling Blades and Horus Mighty Hammer (ch 27, 5:29:27).
- Four squadrons of half a million each (ch 27, 5:29:43). 4 × 500,000 = 2,000,000, so the count holds.
- New maps go to the command ships first and then to 100,000 ships at a time (ch 27, 5:30:45). 1,900,000 + 100,000 = 2,000,000, so this holds too.
- No single fleet of that size had ever sailed. Larger battles had been fought, but by several fleets (ch 28, 5:39:22).

## Design language

**The book says** very little. Uleena finds human technology decades ahead (ch 23, 4:30:53). The first battleship of the Republic was carved from an asteroid, like the first human carrier (ch 36, 8:03:43).

**Ours.** All of the rest. Rounded, warm and made by hand: glazed tiles that lap like the planks of a boat, one long curve from bow to stern, soft blue-green lamps. Every ship shows repairs, and no two are the same. A colored band names the species of the crew. Colors are in [art direction](art-direction.md).

**The kit, as built.** `republic-kit.ts` works in true meters, because a tile, a lamp and a door are the same size on every ship.

| Piece | What it does |
| --- | --- |
| Body and glaze | One smooth form, clad in lapped tiles |
| Band | Names the crew's species |
| Patch, bead, fracture, bones | Repairs, seams, and the holes before them |
| Lamps and ports | Short rows with round ends |
| Pad, tray, dock, collar | Hold parts, boats and airlocks |
| Scales, brow, beak, limb, scoop | One mark for each people |

**Four trims for one hull.** The destroyer comes in all four.

| Crew | Band | Mark on the hull |
| --- | --- | --- |
| Urakari | Teal | Three rows of scales |
| Iselin | Rust | Two bars, like their double gun mounts |
| Duii | Violet | A heavy brow over the bridge windows |
| Oan | Ochre | A beak at the bow |

The Junor, Malto Varaka, Mdkpnz and Kinran have bands too, but only on Ninel. No class of ours belongs to them.

## Class list

| Class | Length | Basis | Role | Crew |
| --- | --- | --- | --- | --- |
| Scout ship | 50 m | inferred | Watches the border | Not said |
| Corvette | 100 m | inferred | Escort | Not said |
| Frigate, Lowelana | 120 m | inferred | Scout and raider | Up to 50 |
| Destroyer | 200 m | inferred | The working warship | Not said |
| Flagship, Ninel | 1,200 m | inferred | Command | Not said, all eight species |
| Station Urona 3 | 900 m | ours | Early warning, repairs | Not said |

## Republic scout ship

**What she is for.** Looks and stays out of fights.

**The book says**

- About half the size of a normal corvette, with less than half its weapons (ch 14, 2:08:57).
- Urona 3 has some (ch 14, 2:08:24). Scouts brought back the count of 250 million enemy ships (ch 5, 39:15).

**Ours.** The rest: a jar with one big engine in its mouth, a long boom that holds the finest sensors away from it, two listening vanes. Our crew is Oan.

**On our model.** One light rail turret, two missile pylons, one sensor suite. Inside: one small reactor, one light FTL drive, one light shield. Free: one skid fitting. Close views: cockpit, engine.

**Sisters.** None named.

**Open.** Crew. How far can she see?

## Republic corvette

**What she is for.** Small escort. The log never shows one at work.

**The book says**

- Lowelana was built as one (ch 1, 4:08).
- The last carriers of the Republic held corvettes or fighters (ch 36, 7:47:21).

**Ours.** The hull that Lowelana had before her refit. Our crew is Duii.

**On our model.** One rail turret, four light rail turrets, one missile box. Inside: one reactor, one FTL drive, one shield generator. Free: one back fitting. Close views: bow gun, engines.

**Sisters.** None named.

**Open.** Almost everything: crew, weapons, numbers.

## RSV Lowelana, frigate

**What she is for.** She was sent out to look into strange warp readings (ch 4, 34:22) and came back with a new ally. The whole story starts on her bridge.

**The book says**

- Her name means Fights With Honor (ch 1, 0:41).
- Built as a corvette, rated a frigate now. Small for a warship and faster than most (ch 1, 4:08).
- In service for 30 years or more. Uleena has commanded her for 12 (ch 1, 4:00).
- Up to 50 can crew her, and she works best with fewer (ch 1, 4:17).
- Bridge, medbay, engineering, life support, living quarters (ch 1, 3:11). The quarters lie near the bridge (ch 2, 11:46).
- Respirators aboard, but no pressure suits (ch 2, 12:45).
- Sensors that can search a system from outside it (ch 6, 53:56). A primary navigator and a second one share shifts (ch 28, 5:52:36, worked out).
- Shields that need time to come up (ch 1, 1:38).
- Part of her record is secret (ch 14, 2:14:47).

**What happened to her**

- An Omni Union destroyer ambushed her (ch 1, 1:54). The first salvo came before her shields were up (ch 1, 1:38).
- She jumped blind and without shields. That tore holes in her and killed the drive (ch 1, 1:07).
- Frame cracked, three compartments open to space (ch 2, 10:34; ch 1, 3:18). Her own crew took her for a loss (ch 1, 3:51).
- The Gont aboard Thanatos fused the frame, renewed the burnt wiring and closed the hole (ch 9, 1:24:32). The metal was joined molecule by molecule and not welded (ch 9, 1:24:56). New consoles took the longest (ch 13, 2:03:03).
- They left the FTL drive broken on purpose (ch 17, 2:50:34). Urona 3 repaired it (ch 17, 2:48:21).
- She fought in the third attack on Sol, killed three frigates and crippled a destroyer (ch 23, 4:25:42; ch 24, 4:42:05), and took no damage (ch 25, 5:02:10).
- Later she waits in a dock of Thanatos to carry the fleet leader to safety (ch 37, 8:14:42).
- Spoiler: she becomes the first armed diplomatic ship of the Republic, with Uleena as its envoy (ch 41, 9:25:42).

**Worked out: how many were aboard**

- Ten died: six bodies were kept and four were lost to space (ch 13, 2:03:44).
- She reaches the station with 10 wounded, 18 others and 6 dead (ch 14, 2:18:18, worked out).
- 10 + 18 = 28 living, and 28 + 10 = 38. That is the 38 of chapter 1 (ch 1, 4:17).
- So 38 counts the crew before the losses, and not the survivors. If one reads it as survivors, ten people are missing at the station.

**Conflict.** Chapter 1 has a corvette that became a frigate (ch 1, 4:08). Chapter 27 has a refit as a scout ship, and calls her Uleena's first command, under Barlin (ch 27, 5:35:10). Both can be true: a corvette, made larger and given scout sensors. We built her that way.

**Ours.** The section of 20 m let in behind the bow gun, longer engines, a taller bridge and a missile bay in a belly under the keel. Every weapon: the log says that she fires rounds (ch 24, 4:42:30) and that her weapons are weaker than human ones (ch 23, 4:25:42), and no more.

**On our model.** One rail turret, four light rail turrets, one missile box, one sensor suite. Inside: one reactor, one FTL drive, one shield generator. Free: one tail fitting, one spare cabin. Close views: bow gun, bridge, engines.

**Sisters.** None named.

**Open.** What guns does she have? What does the secret part of her record say?

**Aliases.** Lalana, Lolana, Low Alana, Lano. The people is Urakari.

## Republic destroyer

**What she is for.** Ours: the ship that the Republic builds by the thousand. The log does not say.

**The book says**

- Human destroyers are half again her size and far better armed (ch 36, 7:48:48).
- That is all. No name, no crew, no battle.

**Ours.** All of her. A barrel of six equal sections with a hoop over every joint, because 30 years of war want a hull that is easy to build. Two gun shoulders, three equal engines, a tall bridge. One gun seat stands empty: the gun never came.

**On our model.** Six rail turrets, eight point-defense lasers, two beds of missile cells. Inside: two reactors, one shield generator, one FTL drive. Free: one midships gun. Close views: gun shoulders, bridge, engines.

**Sisters.** None named.

**Open.** Everything but her size against Liberty's.

## RSV Ninel, fleet flagship

**What she is for.** Leads the fleet that comes to help Sol. She is the first of it to jump (ch 28, 5:41:09).

**The book says**

- She began as an Oan battleship. Many changes have turned her into a flagship of mixed design (ch 27, 5:25:58).
- 45 years in service, and out of action only once (ch 27, 5:25:58).
- All eight species may serve aboard, and all do (ch 27, 5:26:15). Most fights in the crew are between Iselin and Duii (ch 27, 5:26:31). Mixed crews do better work, by the Republic's own figures (ch 28, 5:39:53).
- Holographic screens for calls (ch 27, 5:32:05).
- Republic battle sensors see little of a system from outside it (ch 28, 5:41:41).
- She had just been repaired after a battle (ch 27, 5:27:33).
- Her lead engineer, Toi, is a Kinran (ch 28, 5:44:20).

**Conflict: her commander.** Chapter 27 has Fleet Leader Barlin, an Oan (ch 27, 5:25:50). From chapter 36 on the name is heard as Onah (ch 36, 7:47:06). The captions also run the two together. We think that this is one person with two names. Check the written text before an entry names anybody.

**Ours.** A bird with folded wings: beak, ringed neck, deep keel, five engines. Each of the other peoples has left one piece of work on her. The Iselin gave her a gun deck, the Junor a workshop with arms, the Kinran a tower that can be climbed on every side, the Malto Varaka a house without windows.

**On our model.** Eight heavy rail batteries, 12 rail turrets, six beds of missile cells, 24 point-defense lasers, two large sensor arrays. Inside: four heavy reactors, four shield generators, one heavy FTL drive. Free: one refit cradle. Close views: beak and bridge, Iselin gun deck, workshop arms, tail.

**Sisters.** None named.

**Open.** Her weapons and her crew. Is she still a battleship by class?

**Aliases.** Naril, N Barill, N Baril.

## Station Urona 3

**What it is for.** Early warning, on the side of the Republic that has no enemy (ch 14, 2:08:33). A Republic diplomat travels here for the first talks (ch 15, 2:27:59; ch 17, 2:46:51).

**The book says**

- A military post with scout ships and defenses, in a system heard as Ilira 2 (ch 14, 2:08:24).
- It repairs ships, trades with civilians and gives them a rest (ch 14, 2:09:15).
- Viewports, sensors, shields, a hangar and a repair bay (ch 14, 2:09:32). Lowelana docks inside Repair Bay 2 (ch 15, 2:19:50 and 2:21:32).
- Four 50 mm chain guns and two launchers for guided missiles (ch 17, 2:53:26). The humans find this too light to matter (ch 17, 2:53:41, worked out).
- It is too remote for the galactic net (ch 18, 3:08:06). No warship but Lowelana had called for 30 days (ch 18, 3:08:22).
- Its computers are decades behind what a human AI needs (ch 18, 3:14:24), and it cannot project a hologram of one (ch 17, 3:01:24).
- No dock of its own could take Thanatos (ch 14, 2:18:49). By the station's own reckoning she could destroy it ten times over (ch 18, 3:08:45).

**Ours.** A great storage jar with everything hung on it: a trade pier, a sensor mast that is far too tall, and three repair bays like open hands. One of the three is out of use. The size, so that Lowelana fits a bay with 15 m to walk on every side.

**On our model.** Four chain guns, two beds of missile cells, one large sensor array, two docks for frigates, one shuttle bay. Inside: one closed repair bay (part of the hull), two reactors, one shield generator. Free: one pier pad. The four guns and two launchers are the book's. Close views: the bay that takes Lowelana, trade pier, sensor mast.

**Sisters.** None named.

**Open.** Crew. How many repair bays?

**Aliases.** Irona, Aona, Urona. The system is heard as Ilira 2, Elira 2 and Aira 2. The ambassador writes from a diplomatic station called Aira 2 (ch 26, 5:20:03), so there may be two stations there.

## In the text, but with no model

- **Battleships.** They exist: Uleena's crew measures Thanatos against them (ch 1, 6:48). The first one was carved from an asteroid (ch 36, 8:03:43). No ship of the class is described, except Ninel in her youth.
- **Cruisers.** The log has none. We do not invent one.
- **Carriers.** Given up over three centuries ago because of the cost (ch 36, 7:46:44). The largest ones held only corvettes or fighters (ch 36, 7:47:21).
- **Diplomatic shuttles.** Unarmed (ch 12, 1:49:55).
- **The station at Regar.** An embassy for each species and one to spare (ch 26, 5:24:36). The fleet for Sol gathers there (ch 26, 5:22:43).

## Where the card and the log disagree

- **Two million ships.** The card has them sent in four days. In the log they are ready to jump in four days (ch 26, 5:09:16).
- **Lamps, bands and the marks of the eight peoples** are ours, as the card says. The log has not one line on the look of a Republic ship.

## Open questions for the whole fleet

1. Is there a cruiser, or a standard battleship?
2. What did the old carriers look like?
3. What do Republic guns fire? Our rail guns are a guess.
4. Barlin or Onah?
5. Crew numbers for anything but Lowelana.
