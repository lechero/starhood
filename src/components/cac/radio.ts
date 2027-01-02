import { createSignal, onSettled } from 'solid-js';
import type { Call, Report } from '~/engine/cac/calls';
import { Radio } from '~/engine/cac/radio';
import { CacSound, rememberSound, soundWanted } from '~/engine/cac/sound';
import type { CacDesk } from './desk';

// The radio belongs to the fight and not to the view, so the log is still
// there for somebody who was away at the fleet's plot for a minute.
const radios = new WeakMap<object, Radio>();
const radioOf = (fight: object) => {
  let radio = radios.get(fight);
  if (!radio) radios.set(fight, (radio = new Radio()));
  return radio;
};
const sweep = 120;

/** Listens to the picture for as long as the view is open. */
export function createRadio(desk: () => CacDesk) {
  const [call, setCall] = createSignal<Call>();
  const [live, setLive] = createSignal(false);
  // Goes up with every call, for whoever shows the log.
  const [told, setTold] = createSignal(0);
  const [sound, setSound] = createSignal(soundWanted());
  const room = new CacSound();
  const wall = () => performance.now() / 1000;
  const format = { distance: (metres: number) => desk().distance(metres) };
  const radio = () => radioOf(desk().game());

  function listen() {
    const { controls } = desk();
    const silent = document.hidden || !controls().running();
    room.hush(silent);
    if (document.hidden) return;
    const on = radio();
    const now = wall();
    const before = on.log.length;
    const { said, cues } = on.hear(desk().air(), now, format);
    for (const cue of cues) room.cue(cue);
    if (said) room.talk(on.until - now, said.urgency === 3);
    setCall(on.now);
    setLive(now < on.until);
    if (said || on.log.length !== before) setTold((n) => n + 1);
  }
  onSettled(() => {
    const timer = setInterval(listen, sweep);
    // A browser lets a page make a sound only after a tap or a key.
    const wake = () => {
      if (sound()) room.start();
    };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
    listen();
    return () => {
      clearInterval(timer);
      removeEventListener('pointerdown', wake);
      removeEventListener('keydown', wake);
      room.stop();
    };
  });

  return {
    call,
    live,
    /** The log, newest first. */
    log() {
      told();
      return [...radio().log].reverse();
    },
    sound,
    toggleSound() {
      const on = !sound();
      setSound(on);
      rememberSound(on);
      if (on) room.start();
      else room.stop();
    },
    say: (report: Report) => radio().announce(report, wall()),
  };
}
