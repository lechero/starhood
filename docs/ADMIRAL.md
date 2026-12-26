# Flying from Admiral

Choose **Play Admiral** on Home. If a flight is saved, the button reads **Continue Admiral**. Both open [Operations](/admiral?board=operations) on the current flight. Use **G** to bring it back. The top card shows the next decision. Opening the desk leaves the voyage clock alone.

## Try a delivery

1. At Meridian Yard, inspect the suggested course to the Moon. The optional **Moon express** posting carries dispatches. Select **Accept mission** to take it. Choosing a course alone earns no reward.
2. Select **Plot course to Moon**. Try **Orbit**, then Back twice. The first step restores the chart and the next step reopens the job. A phone’s Back button and the ruler’s Back control work here. Back never undoes a purchase, job or burn.
3. Close the job, execute the course and let Aurora reach her berth. A saved flight can finish the crossing while you are away. Open the active mission in Operations and claim **1,200 cr**. Check **Economy → Ledger** for one bonus.
4. For local work, use **Cargo runs** to assign a shuttle. **Station board** lists courier and freight postings. **See bounties** leads to Contracts.

## Watch a transfer

Choose **Transit** in the dock after plotting a transfer or while under way. It uses Admiral’s main view. Drag to orbit, scroll or pinch to zoom, and use **Reset camera** to reacquire the selected view. Back returns to the chart and panel you left.

- **Route** frames the departure world, the moving destination and Aurora. The dashed path is behind her. The bright path and chevrons lead to the rendezvous. **Arrival** focuses the receiving station. Use **Orbits** for the two berths or **Slingshot** to compare flybys.
- **Aurora** shows the ship up close. Compare **Track** with **Bow**. Both bearings use the frame named on screen, Earth for a lunar transfer and the Sun for an interplanetary flight. At the flip the ship turns to point the drive into her direction of travel. She keeps moving forward as she brakes.
- **Fleet** appears when task force ships are close enough. Select a hull or its name to highlight it and read its distance from Aurora. The ships open their spacing and turn at different times. Their maneuvers illustrate station keeping along the same planned course. They share the flight clock and do not spend extra fuel for these visual corrections.

In a **Preview**, scrub or select **Depart**, **Coast**, **Flip**, **Brake** or **Dock**. A preview started here ends when you leave Transit. An existing preview continues from its current point. In a **Live** flight the phase buttons only change the camera. Space plays or pauses when the main view has focus. Use **Slower** and **Faster** or the comma and period keys to step the clock.

## Command a defense

- **First Command** opens the [story briefing](STORY-MODE.md). At the Moon, load fleet stores and signal three ships. Review their postings under **Task force**. A raid at Ceres takes priority over routine work.
- **Fleet** in Operations shows the ships available for a remote intercept. Vigil escorts Aurora. Send Wayfarer and Defender from the threat map, advance until both have arrived and take command. Check their individual returns after recall or combat. A disabled ship stays unavailable until home.
- **Fighters** opens a close plot. Select a pilot, pair or squadron and give an attack, patrol or defense order. For missile defense, choose **Defend → Missiles + → Aurora**. The first two radii are 4 and 32 km. The 400 km plot includes the 300 km gun ring. Sortie covers the 3,500 km operating range.
- **Practice** opens [battle scenarios](BATTLE-SCENARIOS.md). In Falcon screen, protect Haven. The score follows Aurora’s survival. Training uses simulated aircraft, rounds and armor. During a live raid or bounty, fight the assigned contact. Restart and scenario selection are unavailable.
- Check **Damage control** for repairs. Expand the wing in Operations to see aircraft away, recovering, ready and spare, plus parts on hand. Gather ore and use **Materials & assembly** to order a replacement. Finished fighters can take vacant stands between fights. A ship in the encyclopedia grants no aircraft or authority.

## Know which clock is running

| Where | What moves | Where progress lives |
| --- | --- | --- |
| Admiral, Ship, Vessel | One local flight. Only Admiral advances First Command. | This browser, in `starhood:ship`. Orders for the fleet share the flight epoch in `starhood:vessel-orders`. |
| Battle and recovery | The battle steps the voyage clock while the carrier operates. Fighter orders hold the action. Next event advances to a contact or weapons event. Closing an order preserves a manual pause. | A checkpoint in the local flight keeps orders and returning aircraft. A stale or damaged checkpoint can be set aside without discarding the flight. |
| Living Sol → Captain → Open Aurora in Admiral | The commissioned carrier runs on Sol time. Both planners show one trip and the same credits. Long Odds waits while the captain commands Aurora. | The career in this browser for guests, or the signed-in account. A save conflict requires reloading the newer career. |

Use **Return to Living Sol** for the same career. **Local Admiral** opens the independent local voyage. **More** on Home also leads to the other ship views, the registry, Courier and Nightwatch.

For reference, follow a ship and open its encyclopedia entry. Try **Scale** or **Try parts** where available. On a phone, Back closes the index first. The named return link brings back the original ship and chart range. A standalone article defaults to Vessel.

## Reproducing the integration checks

Run `pnpm typecheck`, `pnpm lint`, `pnpm exec vitest run --maxWorkers=4` and `pnpm build`. The client build checks public assets and emitted chunks against the current publication settings. For the browser walkthrough, use a fresh profile at 1440 px, repeat Home and Operations at 375 and 320 px, then rotate to 812 × 375 with fighter orders open.

- `ship-store.test.ts` covers the Moon express payout after offline arrival. `story-save.test.ts` covers a pre-story save and a resumed muster. `story.test.ts` exercises the Ceres raid, missed defense and damage.
- `VesselBattle.test.ts` covers a pair with one loss, reload during recovery, a wrong epoch or flagship and training inventory. `fleet-intercepts.test.ts` covers two escorts and a tow home.
- `career-sync.test.ts` simulates account conflicts and offline guest saves. `lent-ship.test.ts` exercises commissioning, the crossing and return of the loan.

The integrated flight builds on [Operations and task forces](https://github.com/lechero/starhood/pull/208), [chart history](https://github.com/lechero/starhood/pull/209), [fighter command](https://github.com/lechero/starhood/pull/210), the [phone index](https://github.com/lechero/starhood/pull/211) and [fighter assembly and economy](https://github.com/lechero/starhood/pull/212).
