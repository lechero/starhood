import { createMemo, createSignal } from 'solid-js';
import { airShot } from '~/engine/cac/picture';
import { isRound } from '~/engine/cac/theme';
import type { AirFlight, AirPicture, AirTrack, AirWeapon } from '~/engine/cac/types';
import { weaponRings, type Leash } from '~/engine/cac/weapons';
import type { VesselBattle } from '~/engine/vessel-battle';

/** The weapon in hand: which module the controller has picked from the bays of
 * the flight, how good a shot it is at the marked contact, and the launch. */
export function createWeaponHand(
  game: () => VesselBattle,
  air: () => AirPicture,
  flight: () => AirFlight | undefined,
  track: () => AirTrack | undefined,
  publish: () => void,
) {
  const [picked, pick] = createSignal<string>();
  // A receipt stands for a few seconds of the fight, so not while it is paused.
  const [said, say] = createSignal<{ text: string; until: number }>();
  const receipt = () => {
    air();
    const word = said();
    return word && game().now < word.until ? word.text : '';
  };
  // A flight without the picked module has the first of her own in hand.
  const store = createMemo(() => {
    const list = flight()?.stores.filter((s) => s.shoots) ?? [];
    return list.find((s) => s.module === picked()) ?? list[0];
  });
  const prey = () => {
    const t = track();
    return t && !t.friendly && t.kind !== 'Slug' ? t : undefined;
  };
  const ids = () => flight()?.members.map((t) => t.id) ?? [];
  const shot = createMemo(() => {
    const s = store(),
      t = prey();
    // Read the picture, so that the chance follows the clock.
    air();
    return s && t ? airShot(game(), ids(), t.id, s.module) : undefined;
  });
  return {
    store,
    shot,
    prey,
    receipt,
    pick(module: string) {
      pick(module);
      say(undefined);
    },
    launch() {
      const s = store(),
        t = prey();
      if (!s || !t) return;
      const by = shot()?.by;
      const why = game().air.launch(ids(), t.id, s.module);
      say({ text: why || (by ? by + ' opens her bay' : ''), until: game().now + 5 });
      publish();
    },
    /** Tell the flight in hand, or the whole wing. */
    tell(leash: Leash, wing = false) {
      game().air.tell(leash, wing ? undefined : ids());
      publish();
    },
    /** What the plot draws of it, from a fresh picture. */
    drawn(f: AirFlight | undefined, t: AirTrack | undefined): AirWeapon | undefined {
      const s = store();
      if (!f || f.lead.held || !s || !(s.left || s.endless)) return;
      const hostile = t && !t.friendly;
      const line = hostile ? t.at.map((x, i) => x - f.lead.at[i]) : [1, 0, 0];
      // A round comes to us. How far off it is says nothing about the odds.
      if (hostile && isRound(t)) return;
      const far = Math.max(1, Math.hypot(...line));
      const closing = hostile
        ? -line.reduce((sum, x, i) => sum + x * (t.velocity[i] - f.lead.velocity[i]), 0) / far
        : 0;
      return { at: f.lead.at, rings: weaponRings(s.module, hostile && t.kind === 'Ship', closing) };
    },
  };
}
export type WeaponHand = ReturnType<typeof createWeaponHand>;
