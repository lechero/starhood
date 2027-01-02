# The Navy's second flight

Norfolk is full of ships that look as if they belong on the sea: a gray carrier, a destroyer, a black boat with a sail, all with a waterline and a red bottom. This is the same Navy, drawn again by somebody who knows that there is no water. They are the **Flight II** ships, as the Navy calls a class that it designs again. The fighter is **Block II**.

**The old ships stay.** Nobody changes their models, their ids, their pages or their berths. They are there for scale: every new ship is exactly as long as the old one, and lies beside her at Norfolk and on the Scale view of the encyclopedia.

| Id | Ship | From | Long | Number |
| --- | --- | --- | --- | --- |
| `yorktown-ii` | EAS Lexington, fleet carrier | Yorktown | 960 m | 16 |
| `tarawa-ii` | EAS Kearsarge, assault ship | Tarawa | 640 m | 3 |
| `decatur-ii` | EAS Farragut, missile destroyer | Decatur | 390 m | 99 |
| `barracuda-ii` | EAS Moray, attack boat | Barracuda | 260 m | 31 |
| `yellowjacket-ii` | Strike fighter | Yellowjacket | 32 m | 311 |
| `mudskipper` | Lander of the assault ships | The lander on the old decks, which has no page | 46 m | 07 |

All of it is our own design. The names are those of old ships of the sea, and no hull copies a real one or one from a film.

## Where everything is

| What | Where |
| --- | --- |
| Size, crew, weapons, the room she may take, and `ready` | `src/lib/world/space-navy/<id>.ts` |
| Her hull and her collars | `src/engine/space-navy/hulls/<id>.ts` |
| Her page | `src/data/starhood/space-navy/<id>.ts` |
| The contract | `src/engine/space-navy/types.ts` |
| Paint and parts that all of them share | `src/engine/space-navy/kit.ts` |
| Notes on one ship | `docs/navy/<id>.md` |
| The old ships | `src/engine/uncharted/navy-ships.ts` |

The encyclopedia, the scale view and the outlines need no edit for a ship. With `ready: false` she is in none of them.

## The look

It has to be the US Navy at first sight, and a spaceship at second sight.

**What she keeps from the sea**

- Haze gray. Flat sides that lean, and meet in hard knuckles. No curves for show.
- A big white number with a black shadow, the star on a blue disc, and her name on the stern.
- Flat eight-sided radars on the corners of a tower. They look everywhere at once and never turn.
- Missile cells in blocks, square and flush. White domes over close-in guns.
- Dark decks with white and yellow lines that mean something.
- The outline of her trade. From a kilometer you see which is the carrier, the assault ship, the destroyer and the boat.

**What space changes**

- No waterline, no red bottom, no screws and no funnel. What was under water is now a working side with cells, sensors, bays and guns. A ship can be attacked from below, so look at her from below as often as from above.
- Drives. A heavy armored block at the stern with bells that stand back in it. This is the largest new thing about her, and it must look strong enough to push all the rest.
- Heat. Radiators, dark with a glowing root. A warship folds them along her flanks or keeps them behind armor.
- Thrusters in fours at her corners, so that she can turn without a rudder.
- Holes that go right through. A hangar may have two ends.
- Collars where a ship is moored to an arm and not to a pier.

**What is new must have a reason.** Ask what a part does and who works there. If nobody can say, leave it off. Large calm plates with small busy places between them look large. Detail spread evenly looks like a toy.

## A direction for each

A start, and not a drawing. Do better where you can.

- **Lexington, the carrier.** She has two flight decks back to back, one above and one below, with a hangar between them that is open at the sides and the stern. An angled lane, catapults, lifts and rows of fighters on both. The island stands to starboard above, and a smaller one hangs below. The overhang of the decks shades the radiators along her waist.
- **Kearsarge, the assault ship.** A block of flats with engines. Landers hang in lit alcoves along both sides. The well dock is still in her stern, so the drives stand on either side of the gate. Hatches in her belly for what is dropped. A long low island with two towers.
- **Farragut, the destroyer.** The one that everybody wants a model of. A spear: a fine bow, one tower above and a smaller one below, and radars that cover the whole sphere between them. Cells fore and aft, on her back and under her. Two guns. A bay for two drones over the drives.
- **Moray, the attack boat.** Black, smooth and nearly without light. No window, no radiator in sight: she stores her heat and hides. A sail, torpedo doors in her bow, a double row of hatches along her back, one shrouded drive. She is the only one that may be round.
- **Yellowjacket Block II, the fighter.** Two seats, two tails, two engines and two guns. Short thick wings that carry missiles and lose heat, thrusters at the tips, no air intakes. Her wings fold for the hangar. Her file also gives a fighter of few triangles for a deck, with the signature of `parked` in `navy-ships.ts`, and `far` for the air.
- **Mudskipper, the lander.** A box that wants to be a frog. Four fans or engines that swing, a ramp at the front or the back, doors at the sides, legs. Her file also gives one of few triangles for a deck or an alcove, and `far` for the air.

## Norfolk

The old piers stay as they are. The new ships lie in **the Roads**, an anchorage of its own below the piers: long arms that take hold of a ship by her collars, with gangways, hoses and lamps, and no pretense of a quay. The player has to see old and new together from the berth, and see at once that a Decatur and a Farragut are equally long. What lies where, and what moves, is in [norfolk.md](norfolk.md).

Away from home she has eight bases, from Halfway to Titan, and ships of the same classes with names and numbers of their own lie there: [bases.md](bases.md).

The harbor asks `collarsOf` where to take hold of a ship, and `room` what to keep free. A hull that keeps to both can change without an edit there.

## To build one

1. Look at the old ship first: `node --import tsx scripts/navy-views.ts <folder> <id> scale`. Keep the folder outside the repository.
2. Write down what makes her hers in two or three sentences. Then build the large shape, and look at it from all sides before you add anything. If her outline is not good in flat gray, no detail will help her.
3. Work from large to small: hull, drives and tower, openings, weapons and radars, paint, small parts and lamps.
4. After every step draw her again and look at her with a hard eye: `node --import tsx scripts/navy-views.ts <folder> <id>`. `near=x,y,z,r` shows one piece. Plan at least four rounds. Look for plates that flicker through each other, parts that float, holes that look into nothing, and sides that nobody has thought about.
5. Set `ready: true` and look at her in the finish of the encyclopedia, where she has shadows, plates and dirt: start the dev server and open `/encyclopedia?object=<id>`. Look at her from above, below and behind, in the Scale view beside the old ship, and on a screen as narrow as a phone.
6. Write her page, in the voice of `src/data/starhood/navy.ts`: dry, friendly, short. American spelling. Say nothing on the page that the model does not show.
7. Draw her outline with `node --import tsx scripts/silhouettes.ts <id>`, and take her small picture as `docs/SHIP-FINISH.md` says.
8. Write `docs/navy/<id>.md`: what she is, what stands where, the numbers, and what you would do next.

## The limits

`src/engine/space-navy/space-navy.test.ts` checks them.

| | At most |
| --- | --- |
| `display`, looked at up close | 60,000 triangles |
| `flight`, in the harbor | 8,000 triangles. Leave small parts out with `c.fine`, and keep everything that makes her outline |
| `far`, small craft in the air | 300 triangles |
| Her size | `metres` long, and inside her `room`. If she needs more room, say so in her notes |

| Faces that look inwards | 1.5% of all that can be seen of her. The most today is 1.3%, on the Lexington in `flight` |

Three things that are easy to get wrong:

- Paint lies flat on a surface with a glow of `coat(n)`, and the shader of the Ring lifts it clear. Give two layers two numbers. Never paint with a thin box.
- The front of a face is where its corners run round to the left. The material draws the back too, so the pictures of `navy-views` hide a face that looks inwards, but in the encyclopedia its shadow is wrong. `insideOut` in `faces.ts` counts them, and tells which they are. The kit winds all of its parts outwards, and `bell` is the drive bell of the whole game put right.
- `far` of a fighter has its flames where `flames` in `navy-ships.ts` says. The shader of the Ring makes them longer and shorter.

## The kit, and what the ships have of their own

Six people built these ships at once, each in files of their own, so some parts exist twice. `kit.ts` has what all of them use. The notes of each ship name what else she has that another could use. Move a part to the kit when a second ship needs it.

Letters are laid with `lettering`. An M is five cells wide in it and an N four: in three, as the old ships have them, an M is an H.
