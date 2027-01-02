# Karuzara and the Earth support fleet

The Defender, Intrepid, Takaran cruiser, Takaran battleship, FTL scout, Aurora EV-01 and Jung fighter are covered in [CANON-FLEET.md](CANON-FLEET.md), and the rest of the Jung fleet in [JUNG-FLEET.md](JUNG-FLEET.md).

Open **/ship → Flight deck → Karuzara**. The orbit map also has selectable markers for Karuzara, Vigil and Wayfarer. All three follow independent Earth orbits. They are inspection targets. The berths inside the rock show scale models and do not accept flight plans.

## Walk through the base

1. **Rock** shows the mine entrance, its approach lights and the antenna ridge. Start **Test jump field** and rotate the model. Select **Isolate bank 01** to break synchronization, then reconnect it to restore the envelope. This local test leaves Aurora’s energy reserves and course alone.
2. **Cutaway** removes the upper crust, masts and their associated emitter banks. The rows of workshops flank a central refit hall.
3. **Docks** frames four crane-served slips. Count the amber bars on the sills. They mark a Vigil, an Explorer, a Wayfarer and a vacant berth in that order. The same builders and physical dimensions feed the ship inspector and the repair hall, where the frigates are drawn at half detail.
4. **Falcons** opens the fighter gallery. **Track Falcon** follows the duty craft off its pad, through the guide rings into the cavern and back along the recovery lane. **View hangar** returns to the gallery. With reduced motion enabled, the craft waits on its pad until you start tracking.
5. **Scale** places a 1,477 m Aurora outside the entrance. The model spans 60 km. Zoom in to see how little of the cavern a single ship occupies.

## Change Aurora’s wing

Choose **Flight deck → Fighter hangar**. **Lineup** shows the four designs at a common scale, with the Jung fighter and a Petrel beside them. **Cockpit** and **Drives** zoom in on the selected aircraft.

| Airframe | Model length | Flight hardware |
| --- | ---: | --- |
| Eagle | 17 m | Folding wingtips and carrier catapult |
| Corinari | 8 m | Short and broad, with fixed wings and an engine through each. Measured on the author’s drawing ([sources](craft/corinari.md)). Carrier catapult |
| Takaran | 23 m | Fixed delta, twin drives and carrier catapult |
| Falcon | 23 m | Measured on the author’s drawings ([sources](craft/falcon.md)). Her own tunnel at Karuzara |
| Jung fighter | 14 m | Hostile type, shown for recognition. It cannot be fitted |

At berth, select a carrier fighter. If the patrol is out, choose **Recover wing to refit**, wait for **Secured**, then **Return to hangar**. Select **Equip on Aurora**. Both bays change together, including the reserves. **Launch fighters** runs the selected wing through the bow tubes. A power or equipment hold opens the relevant circuit. Saves from before this feature default to Eagles.

The eight aircraft on B deck represent the larger wing. The hangar, lifts and flight views all use the lengths above. The Falcon never uses Aurora’s launch hardware.

## Inspect a battery

Choose **Weapons** on any armed ship in the fleet list. The FTL scout, Aurora EV-01 and Karuzara have no range. The six-second range shows the selected battery firing at shielded practice drones. Use **Guns** to move alongside a mount, then **Range** to see the intercepts. Drag the playhead or use the play button to pause and replay. Space toggles playback when the model canvas has focus. Reduced motion starts on a paused frame.

| Model | Demonstration |
| --- | --- |
| Eagle and Corinari | Paired railguns, and a cannon in each wing root of the Corinari |
| Takaran | Paired plasma cannons |
| Falcon and Super Falcon | The ball turret under the nose. The Super Falcon adds a cannon in each wing root |
| Vigil and Wayfarer | Forward point defense and two escort batteries |
| Avendahl | Two twin plasma batteries at the bow, above and below the hull |
| Ton-Emora | Sixteen rails firing around eight arms |
| Defender and Intrepid | Two twin rail mounts at the waist |
| Takaran cruiser | One twin plasma mount on the bow and two on the sponsons |
| Takaran battleship | Six forward twin plasma turrets: spine, keel and both faces of each forward gun wing |

The inspector demonstrates one selected battery per hull. Its timing, colors, weapons assignments and target lanes are Starhood simulation choices. It runs independently of Aurora’s live equipment grid. A shared table in `src/engine/fleet-arsenal.ts` sets the gun locations for the hull builders and the range.

## Design evidence

- Ryk Brown describes [the former mining operation](https://frontierssaga.com/community/general-discussion/asteroid-shipyards-and-the-oap/) and the protection a thick rock shell offers a shipyard. The model retains a hollow interior with a continuous entrance, inner wall and distinct lower crust.
- In [Brown’s account of the Explorer refits](https://frontierssaga.com/community/frontiers-saga-tech-talk/question-jump-drives-the-eapd-and-antimatter-power/), Karuzara synchronized more than thirty jump systems before crews salvaged them. This model depicts the earlier mobile configuration. Starhood uses 32 generator and bank assemblies, each with eight emitter heads. Their positions, test controls and visible field are artistic choices.
- [Brown’s fighter comparison](https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/) distinguishes the Eagle’s retracting wings, the rigid Corinari and Takaran airframes and the larger Falcon. The lengths, paint, weapons and cockpit details here are Starhood designs, and so are the contours of the Takaran.
- Reader discussions on the author’s site informed the [approximate 60 km span](https://frontierssaga.com/community/the-frontiers-saga-episodes/episode-12-spoiler-thread-discussion/paged/4/), [separate Falcon hangar and Earth placement](https://frontierssaga.com/community/the-frontiers-saga-episodes/episode-12-spoiler-thread-discussion/paged/5/) and [four Explorer-sized berths](https://frontierssaga.com/community/the-frontiers-saga-episodes/what-is-in-the-darvano-system/paged/7/). Treat these as reader reports. The layout, number of parked fighters and demonstration flight path are interpretations.
- **Vigil** (720 m) and **Wayfarer** (630 m) are original Starhood frigates. The picket carries a sensor sail and patrol bays. The tender carries propellant flasks, transfer cranes and service bays. Their names, roles, sizes and orbits are invented for the Earth fleet.
