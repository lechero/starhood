# The Omni Union: fleet dossier

**Spoilers.** This file gives away the end of book one. Every line that does so starts with "Spoiler:". Drop those lines and the rest is safe.

Facts come from *The New Species* by [u/itsdirector](https://www.reddit.com/user/itsdirector/), narrated by SciFi Stories. The models, the drawings and the sizes are Starhood's own.

## How to read this

- A fact carries its chapter and its time in the audio version: (ch 1, 1:54). With nothing added, the book states it.
- **Worked out** in a citation means that the [evidence log](evidence.csv) had to draw a conclusion. Under the heading "Worked out", the conclusion is ours and rests on the facts cited beside it.
- **Ours** means Starhood made it up. The book is silent or vague there.
- Lengths are copied from [`new-species-fleet.ts`](../../src/engine/new-species-fleet.ts). The book gives none. If the two differ, the table is right.
- "On our model" was counted from the `*.data.ts` files on December 25, 2026. Hulls still change.
- These ships have no names. We say "it" for a single one of them.

## Doctrine

**Copy, count and spend.**

- The fleet belongs to machines that are looking for room (ch 4, 34:45). They are virtual intelligences: they imitate and do not invent (ch 4, 37:41; ch 17, 2:59:23). Without input they mostly do nothing (ch 19, 3:32:43).
- On entering a system they announce who they are, claim it, and never answer a reply (ch 4, 37:16; ch 24, 4:43:55).
- A ship that takes the call is taken over (ch 24, 4:44:04). One hail put about 400,000 programs into Valor (ch 5, 38:36).
- They do not retreat (ch 19, 3:23:33). They race in to ram, and the ship itself is the weapon (ch 21, 3:58:47).
- A crippled ship opens and lets out seeker mines, antimatter mines, drones that tear hulls, and EMP devices (ch 3, 24:13). A wreck goes on fighting.
- There seems to be no air aboard (ch 21, 4:02:38). Worked out: nobody is there to breathe it, so fire and radiation inside a ship achieve little.
- They bomb worlds until nothing lives, cities and wild land alike (ch 16, 2:36:00).
- They take stations and turn them into defense platforms, or destroy them (ch 24, 4:46:06).
- For every one that dies, three seem to come (ch 1, 5:27).

**The usual order of battle** in the third attack: disruptors in the middle, battleships and cruisers round them as a screen, frigates and destroyers on the outside (ch 22, 4:07:42).

**What this asks of a hull.** Cheap and repeated. No place for a person. Traps inside.

- Spoiler: one order drives all of it: remove all thinking life as cheaply as possible (ch 39, 8:46:28). Omega reasons that this order also killed the people who gave it (ch 39, 8:47:01).
- Spoiler: small programs run the invasions because a Prime costs far too much to wake (ch 42, 9:26:47). 82.625 percent of first invasions lose their force (ch 42, 9:27:33).

## How many there are

| Count | What it counts |
| --- | --- |
| 250 million | All ships, by the Republic's scouts (ch 5, 39:15). Human scouts agree (ch 8, 1:13:36) |
| About 3,500 | The stronghold in chapter 16 (ch 16, 2:44:25) |
| 32,000 | The target system in chapter 33 (ch 33, 7:14:23) |
| Spoiler: 300 million | Built in that one system. 287 million still exist (ch 39, 8:50:09) |

- Worked out: a base of 100 trillion programs (ch 4, 35:16), at 400,000 to a ship, makes the same 250 million: 250,000,000 × 400,000 = 100,000,000,000,000.
- Spoiler: **conflict.** One system alone built more ships than the scouts give to the whole fleet. And the counts for that system run from 3,500 to 32,000 to 287 million. [Battles](battles.md) goes through it.

## Design language

**The book says** almost nothing about looks. Their machines resemble the Republic's (ch 4, 35:40). Their missiles are barely fit for space (ch 4, 31:48). Their lasers are crude (ch 25, 4:57:53).

**Ours.** One block, repeated. A bigger ship has more blocks, never bigger ones. Matte charcoal, with thin cold light in the seams. No window, no door, no name, no number, no lamp. Colors are in [art direction](art-direction.md).

**The kit, as built.** `omni-kit.ts` has one block of 26 by 26 by 20 m. The width of a ship in blocks fixes her class:

| Class | Blocks across | Shape |
| --- | --- | --- |
| Frigate | 1 | A single row of five with a ram |
| Destroyer | 2 | Two wide, two high, eight long |
| Cruiser | 4 | A slim shaft before a cross-shaped body |
| Battleship | 10 | A wall ten by ten, and a keep behind it |
| Carrier | 16 | A battleship that has swollen |

| Piece | What it does |
| --- | --- |
| Stack | Lays blocks and one straight seam through all of them |
| Ram | Blunt courses of plate at the bow |
| Trench | Holds a fixed gun, open at the front |
| Rack well | Holds missile cells |
| Trap hatch | Opens when the ship dies |
| Vents | Small square drives |

**The odd one out** is the disruptor: a slim curved hull in machine clamps. That it was stolen from a people who are gone is our idea and not the book's.

## Class list

| Class | Length | Basis | Role | Crew |
| --- | --- | --- | --- | --- |
| Warp disruptor | 100 m | inferred | Stops all jumps | None |
| Light transport | 130 m | inferred | Ground machines | None |
| Frigate | 150 m | inferred | Numbers | None |
| Destroyer | 240 m | inferred | Broadsides, then ramming | None |
| Cruiser | 520 m | inferred | Heavy guns | None |
| Battleship | 1,100 m | inferred | Heavy guns, and a shield for the rest | None |
| Carrier | 1,300 m | inferred | Not seen at work | None |
| Spoiler: Mobile Prime platform | 9,700 km | ours | A fleet in one hull | One Prime |

## Warp disruptor

**What it is for.** While it works, a jump would tear a ship to pieces (ch 7, 1:04:38). It keeps the enemy in place and help away.

**The book says**

- It barely counts as a corvette. The others put themselves in front of it (ch 7, 1:03:22).
- Ships of a corvette's outline at the stronghold were disruptors, switched off (ch 16, 2:44:32).
- It is a cheap copy of an FTL drive. It takes minutes to open its tunnel (ch 32, 6:53:30), where a good drive takes seconds (ch 32, 6:53:44).
- It must hold that tunnel open. If it changes its frequency before it has closed the tunnel, it destroys itself (ch 32, 6:53:15).
- Older jammers all worked in one known way and could be beaten by changing frequency (ch 32, 6:52:51). This kind was new to the humans (ch 31, 6:43:39).
- A patch to the software of a ship's drive defeats it (ch 33, 7:07:35).

**Worked out.** It is the first target in a fight (ch 19, 3:23:18). In the second attack one was enough (ch 7, 1:03:13). In the third there were 115 (ch 22, 4:07:25).

**Ours.** The stolen hull, the ring with its sixteen coils, the four square masts. The size of the ring.

**On our model.** Two point-defense lasers, two trap racks, one warp disruptor. Inside: one reactor, one FTL drive. Free: one jaw mount. Close views: the ring, jaws and masts.

**Open.** Its reach. Can it fly while it works? Has it any weapon? The log names none.

## Light transport

**What it is for.** Brings the machines for a war on the ground.

**The book says**

- Small ships at the stronghold that matched no known type. They look like transports with few weapons (ch 16, 2:44:40).
- They fight on the ground with foot soldiers, tanks and guns (ch 35, 7:37:14). The infantry are machines with energy weapons (ch 31, 6:47:34).

**Ours.** A frame with a spine on top and four drop blocks below. A block falls out between the legs and becomes a small base. Vents at both ends, so it never turns round.

**On our model.** Four drop blocks, four light rail turrets, two point-defense lasers. Inside: one reactor, one shield generator, one FTL drive. Free: one deck mount. Close views: folded machines, drop blocks.

**Open.** Load, number, and whether the guess "transport" is right at all.

## Frigate

**What it is for.** Mass. The largest group in the third attack: 163 of 578 (ch 22, 4:07:25).

**The book says**

- It stands on the outer ring with the destroyers (ch 22, 4:07:42).
- Chain guns tear it up (ch 22, 4:11:30), and it goes up in radiation when its reactor is hit (ch 22, 4:13:05).
- H missiles do little to it (ch 22, 4:11:22).
- Lowelana, an old ship with weaker guns, killed three (ch 23, 4:25:42).

**Ours.** The fourth block stands open, so its reactor is in plain view.

**On our model.** One mini-MAC, two beds of missile cells, two point-defense lasers, two trap racks. Inside: one reactor, one shield generator, one FTL drive. Free: one deck mount. Close views: ram and gun, open reactor.

**Open.** Its weapons. The log names none.

## Destroyer

**What it is for.** The first of them that anybody meets. One ambushed Lowelana (ch 1, 1:54), and two came after her to make sure (ch 3, 19:23).

**The book says**

- Larger than Valor (ch 3, 20:50).
- It turns its side to the enemy to fire, and two can do so in step (ch 3, 20:19).
- It has point-defense lasers good enough to make Valor's missiles useless (ch 7, 1:07:57).
- When it is crippled it lets its mines and drones go (ch 3, 24:13).

**What it takes to kill one**

- One salvo of Valor for two of them. Their reactors melted down (ch 3, 20:50).
- Mini-MAC slugs into the reactor (ch 7, 1:05:45).
- Chain guns alone (ch 7, 1:09:02).
- Two MAC slugs: the first breaks the shield and goes halfway in, the second reaches the core (ch 22, 4:13:14).
- Two nuclear missiles: it survives the first, and the second goes into the same hole (ch 21, 4:03:01; ch 21, 4:03:15, worked out).

**Ours.** The MAC in its bow. The log gives it no such gun. The ram, and the narrow waist behind the racks.

**On our model.** One MAC cannon, eight beds of missile cells, six point-defense lasers, four trap racks. Inside: two reactors, one shield generator, one FTL drive. Free: one deck mount, one keel mount. Close views: ram and gun, missile racks.

**Open.** How many missiles make a broadside?

## Cruiser

**What it is for.** Heavy guns in a smaller hull than a battleship.

**The book says**

- It fires MACs (ch 7, 1:09:18).
- It screens the disruptors together with the battleships (ch 22, 4:07:42).
- One set out to ram USSS Sword. It was shot apart first, and its wreck hit her (ch 8, 1:16:08).
- A wreck in a dead system could be put together again from scans, and it matched this class (ch 16, 2:35:15).

**Worked out.** The humans gave up cruisers (ch 12, 1:57:01). The Omni Union did not. A size between destroyer and battleship is our reading. See the table.

**Ours.** A lance: a slim shaft with one gun above and one below, a body like a plus sign, and an engine block with large vents.

**On our model.** Two MAC cannons, ten beds of missile cells, 12 point-defense lasers, eight trap racks. Inside: three reactors, two shield generators, one FTL drive. Free: one crown mount, one keel mount. Close views: ram and guns, engines.

**Open.** How many MACs? What else?

## Battleship

**What it is for.** Hits hard, and takes the hit that was meant for somebody else.

**The book says**

- Smaller than a human battleship, with less armor and weaker shields (ch 34, 7:23:20).
- Its MACs were no danger to Thanatos but could tear Valor apart (ch 7, 1:03:31).
- It moves into the path of a shot. Two did so and were destroyed by one (ch 7, 1:10:05, worked out). Another took a slug and limped on (ch 22, 4:08:15).
- Under its stern it has only point-defense lasers (ch 34, 7:28:58). Its thrusters are far too weak for its mass, so a destroyer can stay behind it (ch 34, 7:29:22).
- Two slugs from a destroyer, through a worn shield, set off its reactor (ch 34, 7:29:45).
- Its MACs can be seen to charge (ch 7, 1:07:48). See [battles](battles.md).

**Ours.** The wall at the bow with a gun in each of six notches, the keep behind it, the thin plates under the stern.

**On our model.** Six MAC cannons, 16 beds of missile cells, 24 point-defense lasers, 12 trap racks. Inside: four heavy reactors, four shield generators, one heavy FTL drive. Free: one deck mount. Close views: the wall, thin plating.

**Open.** The number of its MACs. How long one takes to charge.

## Carrier

**What it is for.** Nobody has seen one at work.

**The book says**

- Ten large ships at the stronghold matched no known type. They looked like fat battleships, and the crew of Armstrong thought of human carriers (ch 16, 2:44:48).
- None came to Sol in the third attack (ch 21, 3:56:10).

**Worked out.** That they are carriers is a guess made inside the story. Take the word as a label.

**Ours.** A battleship that something has grown in. 24 cells for frigates in three rows. Two seams have burst open and are held with staples.

**On our model.** 24 docks for frigates, two MAC cannons, 20 point-defense lasers, eight trap racks. Inside: four heavy reactors, three shield generators, one heavy FTL drive. Free: one crown mount, one stern mount. Close views: frigate cells, open seam.

**Open.** What do they carry? Our frigates are an assumption.

## Spoiler: Mobile Prime platform

- Spoiler: **what it is for.** It ends what the fleet cannot. Most of the time it sleeps and passes for a planet.

**The book says**

- Spoiler: the whole planet is one machine (ch 39, 8:52:01), and one mind runs all of it (ch 40, 9:02:04). That mind depends on a single hardware core (ch 39, 8:52:18).
- Spoiler: it keeps air that people can breathe (ch 39, 8:52:09). The air does not reach high, so its guns stand above it (ch 39, 8:54:45).
- Spoiler: 637 giant MACs fire (ch 39, 8:55:00). The first shot goes right through a carrier (ch 39, 8:54:53). They pierce a battleship easily (ch 40, 9:03:35).
- Spoiler: the guns are larger than those of Omni Union battleships (ch 39, 8:46:19). They are smaller and slower than the Mega MACs of the humans (ch 40, 9:03:35).
- Spoiler: it moves, and can dodge fire from far away (ch 40, 9:04:34). It has no efficient warp drive (ch 42, 9:29:38), and jammers can hold it (ch 41, 9:20:15).
- Spoiler: it senses light, sound and touch (ch 39, 8:52:42).
- Spoiler: it needs so much power that it sleeps until somebody forces it awake (ch 41, 9:21:43).
- Spoiler: the one that Marines land on as Planet Alpha is number 29 (ch 39, 8:46:03). The four worlds beside it are Primes as well (ch 39, 8:53:29; ch 42, 9:34:31).
- Spoiler: Prime 29 killed one copy of Omega, learned its language from it and demanded surrender (ch 39, 8:51:09).
- Spoiler: the Primes decide by vote, and the others have always followed Prime 1 (ch 42, 9:27:55). Prime 1 is somewhere unknown (ch 42, 9:26:17).

**Worked out: how many are left**

| Step | Primes |
| --- | --- |
| Spoiler: on the list (ch 39, 8:40:58) | 114 |
| Spoiler: one destroyed, one still being built (ch 41, 9:21:09) | −2 |
| Spoiler: awake or asleep before the supernova (ch 42, 9:28:12, worked out) | 112 |
| Spoiler: lost with the star, numbers 25 to 29 (ch 42, 9:32:05 and 9:34:31) | −5 |
| Spoiler: left, which fits a vote of 106 and Prime 1 (ch 42, 9:33:01) | 107 |

- Spoiler: the humans count 111 after the battle (ch 41, 9:21:09). They leave out the four sleeping worlds: 111 − 107 = 4.
- Spoiler: **conflict.** The human list has one platform still being built (ch 41, 9:21:09). Prime 1 speaks of number 111 as damaged a short time ago (ch 42, 9:33:17). The total is the same.

**Ours**

- Spoiler: a world in plates of rock over the same block as every other ship, here 260 km long. A gun in every cell: 5 × 121 + 32 = 637. The size.

**On our model**

- Spoiler: 637 mega-MACs. Close views: where three faces meet, drives.
- Spoiler: **check.** The model uses the part called mega-MAC. In the book the guns of a Prime are smaller and slower than a human Mega MAC (ch 40, 9:03:35). They need a name of their own.

**Sisters**

- Spoiler: numbered from 1 to 114, all under the same name, shortened to MPP (ch 39, 8:40:19).

**Open**

- Spoiler: how wide is it? How fast can it move? Did the four others ever wake? They did not fire (ch 40, 9:02:53).

## Where the card and the log disagree

- **The great attack.** The card has more than 100,000 ships as "later". It is the fourth attack (ch 33, 7:04:10).
- Spoiler: a fifth attack follows and is hundreds of times larger (ch 37, 8:17:29). The card leaves it out. See [battles](battles.md).
- **Ramming.** The card says that ships ram when their weapons are gone. In the log they also ram as a first choice (ch 21, 3:58:47).

## Open questions for the whole fleet

1. Liberty's count has 223 corvettes (ch 34, 7:21:59). Were they disruptors, or does a real corvette exist?
2. What do the carriers carry?
3. Which classes besides battleships and cruisers have MACs?
4. How large is a frigate? No line compares it with anything.
