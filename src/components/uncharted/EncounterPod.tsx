import { Match, Show, Switch } from 'solid-js';

type Instrument = 'cold' | 'port' | 'starboard' | 'radio' | 'advance' | 'radar' | 'pulse' | 'drone' | 'gun' | 'salvo' | 'evade' | 'seal' | 'vent' | 'decoy';

// The instruments share a cutaway pressure shell. Keep the outlines
// strong enough to read when the whole room is 48 pixels across.
export function EncounterPod(props: { instrument: Instrument }) {
  const part = () => props.instrument;
  return (
    <svg viewBox="0 0 96 96" fill="#243a52" stroke="#071423" stroke-width="1.6"
      stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M4 33Q4 27 9 25L48 5l39 20q5 2 5 8v33L66 86H30L4 66Z" fill="#aeaeb7" />
      <path d="M5 61V31l4-6L48 5l39 20 4 6v30h-6V31L48 13 11 31v30Z" fill="#fff1df" />
      <path d="M11 31 48 13l37 18v31L48 50 11 62Z" fill="#243851" />
      <path d="M48 13v37l37 12V31Z" fill="#142237" />
      <path d="M11 62 48 50l37 12-21 17H32Z" fill="#67839a" />
      <path d="M17 64 48 54l31 10-16 12H33Z" fill="#17283c" />
      <path d="M16 33v24m64-24v24M24 28v26m48-26v26" stroke="#658099" fill="none" />
      <path d="m12 34 14-7v6l-14 7Zm72 0-14-7v6l14 7Z" fill="currentColor" />
      <path d="M26 69v-7l10-6h24l10 6v7l-9 5H35Z" fill="#607489" />
      <path d="M30 66h36v5H30Z" fill="#ffb344" />
      <Switch>
        <Match when={part() === 'port' || part() === 'starboard'}>
          <g transform={part() === 'port' ? 'translate(96 0) scale(-1 1)' : undefined}>
            <path d="M14 48 4 43l17-2 7 6v10l-18 4 7-7L1 50Z" fill="#27c7f7" />
            <path d="m9 50 18-3v7Z" fill="#efffff" stroke="none" />
            <path d="m22 37 19 5v15l-19 6Z" fill="#637b9b" />
            <path d="M22 37h5v26h-5Z" fill="#ffb73b" />
            <path d="M35 41h36l9 9-9 9H35Z" fill="#a6c4d2" />
            <path d="M38 43h28v6H38Z" fill="#fff2df" stroke="none" />
            <path d="M43 40v20m7-20v20m7-20v20" stroke="#293b53" stroke-width="4" />
            <path d="M62 42h7v16h-7Z" fill="#e57730" />
            <path d="M34 26h20v-7l15 11-15 10v-6H34Z" fill="#88ffe4" />
          </g>
        </Match>
        <Match when={part() === 'cold'}>
          <path d="M21 36h12v27H21Zm42 0h12v27H63Z" fill="#5a89a0" />
          <path d="M21 40h12v5H21Zm42 0h12v5H63Z" fill="#8effed" />
          <path d="M31 31 48 21l17 10v29L48 71 31 60Z" fill="#0f536d" />
          <path d="M48 30v32M34 38l28 16M34 54l28-16m-19-5 5 5 5-5M43 59l5-5 5 5" stroke="#b2ffff" stroke-width="3.6" fill="none" />
        </Match>
        <Match when={part() === 'radio' || part() === 'radar'}>
          <path d="M31 64v-7l10-10 5-15h6l6 15 9 10v7Z" fill="#879caf" />
          <path d="M15 31q2 34 43 23Z" fill="#dee7e9" />
          <path d="M15 31q21-2 43 23-25-3-43-23Z" fill="#407893" />
          <path d="m33 42 13-16-5 20Z" fill="#d9e7ea" />
          <circle cx="46" cy="27" r="4" fill="currentColor" />
          <path d="M53 28q8 2 9 11m-6-18q13 4 14 17" fill="none" stroke="currentColor" stroke-width="3" />
          <path d="M44 50h26v15H44Z" fill="#132f4d" />
          <path d={part() === 'radio' ? 'M48 57h18m-9-5v11' : 'm48 59 5-3 5 4 8-7'} fill="none" stroke="currentColor" stroke-width="3" />
        </Match>
        <Match when={part() === 'advance' || part() === 'evade'}>
          <path d="m27 65 13-17 8-26 8 26 13 17-21-5Z" fill="#fbf4df" />
          <path d="m48 31-5 19h10Z" fill="#32bbf0" />
          <path d="m41 61 7 13 7-13Z" fill="#ff9529" />
          <path d={part() === 'evade' ? 'M16 59q-2-26 20-32m-10-4 10 4-5 9m47 23Q80 33 60 27' : 'm17 51 9-9 9 9m26 0 9-9 9 9'} stroke="currentColor" stroke-width="4" fill="none" />
        </Match>
        <Match when={part() === 'seal' || part() === 'vent'}>
          <path d="M22 28h52v38H22Z" fill="#33465d" />
          <Show when={part() === 'vent'} fallback={<>
            <path d="M22 28h52v8H22Zm0 10h52v8H22Zm0 10h52v8H22Zm0 10h52v8H22Z" fill="#6f8ea6" />
            <path d="M26 31h44m-44 10h44m-44 10h44m-44 10h44" stroke="#8effed" stroke-width="2.4" />
          </>}>
            <path d="M22 28h52v38H22Z" fill="#7d2d17" />
            <path d="M31 30v34m11-34v34m12-34v34m11-34v34" stroke="#ff9a3d" stroke-width="6" />
            <path d="M31 30v34m11-34v34m12-34v34m11-34v34" stroke="#fff0c8" stroke-width="2" />
            <path d="M34 25q-4-5 0-9t0-8m14 17q-4-5 0-9t0-8m14 17q-4-5 0-9t0-8" fill="none" stroke="currentColor" stroke-width="3" />
          </Show>
        </Match>
        <Match when={part() === 'decoy'}>
          <path d="M34 66V34q0-12 14-16 14 4 14 16v32Z" fill="#e7dacc" />
          <path d="M34 42h28v9H34Z" fill="#ff603a" />
          <path d="M40 66h16l-3 9H43Z" fill="#55667a" />
          <circle cx="48" cy="31" r="6" fill="#ffd27a" />
          <path d="M22 30q-6 12 0 24m-8-29q-8 17 0 34m60-29q6 12 0 24m8-29q8 17 0 34" fill="none" stroke="currentColor" stroke-width="3" />
        </Match>
        <Match when={part() === 'drone'}>
          <path d="m48 20 9 19 25 9-3 11-22-5-9 13-9-13-22 5-3-11 25-9Z" fill="#ccd6ec" />
          <path d="M18 48h11v17H18Zm49 0h11v17H67Z" fill="#7478af" />
          <path d="M20 64h7m42 0h7" stroke="#54efff" stroke-width="4" />
          <circle cx="48" cy="46" r="10" fill="#24395e" /><circle cx="48" cy="46" r="5" fill="#94f9ff" />
        </Match>
        <Match when={part() === 'pulse'}>
          <circle cx="48" cy="45" r="24" fill="#2a3663" />
          <circle cx="48" cy="45" r="18" stroke="#b397fc" fill="#241b48" />
          <path d="M21 45h14l5-9 8 23 8-30 4 16h15" stroke="#adfaff" fill="none" stroke-width="4" />
        </Match>
        <Match when={part() === 'gun'}>
          <path d="M25 67V47l11-8h21l10 8v20Z" fill="#b16741" />
          <path d="M24 51h42v12H24Z" fill="#e4d8c8" />
          <path d="M30 51 63 18l7 7-26 26Zm17 0 25-25 7 7-18 18Z" fill="#a5bbd0" />
          <path d="m57 24 7 7m3 0 7 7" stroke="#ff784c" stroke-width="5" />
          <path d="M35 54h20v6H35Z" fill="#ff9137" />
        </Match>
        <Match when={part() === 'salvo'}>
          <path d="M21 46h54v18H21Z" fill="#55667a" />
          <path d="M27 57V34l6-9 6 9v23Zm30 0V34l6-9 6 9v23Z" fill="#e7dacc" />
          <path d="M27 35h12v6H27Zm30 0h12v6H57Z" fill="#ff603a" />
          <path d="M40 60V31l8-13 8 13v29Z" fill="#fff2de" />
          <path d="m40 31 8-13 8 13Zm0 10h16v6H40Z" fill="#ff6338" />
          <path d="M22 57h52v10H22Z" /><path d="M27 62h42" stroke="#ffba58" stroke-dasharray="5 3" stroke-width="4" />
        </Match>
      </Switch>
      <path d="m3 61 8-3 22 17h30l22-17 8 3v9L64 88H32L3 70Z" fill="#f3e7d8" />
      <path d="m8 65 25 15h30l25-15v5L64 85H32L8 70Z" fill="#8792a2" />
      <path d="m3 61 10 5v10L3 71Zm90 0-10 5v10l10-5ZM36 78h24l2 10H34Z" fill="#233952" />
      <path d="M41 83h14M6 67l4 2m80-2-4 2" stroke="#ffac46" stroke-width="3" />
    </svg>
  );
}
