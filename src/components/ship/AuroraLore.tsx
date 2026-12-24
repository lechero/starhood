import { For } from 'solid-js';
import { manifest, sources } from '~/lib/flight/aurora/manifest';
import type { SystemId } from '~/lib/flight/aurora/manifest';

// The evidence tiers of src/engine/aurora/canon.ts. A fan wiki would be C,
// and nothing here rests on one.
const tiers = {
  A: 'official plans and book descriptions',
  B: 'the author’s own answers',
  D: 'measured from the official plans',
  E: 'Starhood invention',
} as const;
// Each entry pairs a public source with an exercise in the composite fit.
// The operating values and trial outcomes belong to the simulation.
const entries = [
  {
    era: 'Episode 1 · Aurora: CV-01',
    title: 'The experimental drive',
    url: 'https://play.google.com/store/audiobooks/details/Ryk_Brown_Aurora_CV_01?id=AQAAAABriG-IFM',
    story:
      'The first voyage carries a secret propulsion experiment. On this Explorer, taking the jump equipment offline still leaves a conventional way home.',
    try: 'Isolate the emitter array. Check that the EAPDs can still burn.',
    ids: ['array', 'feed', 'd1'],
    tier: 'A',
  },
  {
    era: 'Episode 7 · The Expanse',
    title: 'A thousand light-years home',
    url: 'https://books.google.com/books/about/Ep_7_The_Expanse.html?id=R5PHngEACAAJ',
    story:
      'After repairs and upgrades, Aurora faces a thousand light-years of unexplored space. A long crossing makes the difference between peak range and sustained operations matter.',
    try: 'Fill both banks and test a long jump. The remaining 20% can pay for a short escape hop.',
    ids: ['port', 'starboard'],
    tier: 'A',
  },
  {
    era: 'Explorer refit · Ryk Brown',
    title: 'One ship, two half-fields',
    url: sources.plant[1],
    story:
      'The Takaran rebuild makes room for larger field generators by retiring the old linear FTL installation. Port and starboard must work together. A second complete pair, as described for Celestia, would be a different refit.',
    try: 'Stop a field generator. Even full banks cannot close the field on their own.',
    ids: ['fieldP', 'fieldS', 'array'],
    tier: 'B',
  },
  {
    era: 'Engineering · Ryk Brown',
    title: 'What survives a blackout?',
    url: sources.plant[1],
    story:
      'Four antimatter plants serve the Explorer, with two fusion units in reserve. Each main reactor can recharge just one jump system at a time.',
    try: 'Choose Emergency to see the essential load. Choose Cruise to reconnect the main plants.',
    ids: ['r1', 'fusionP', 'fusionS'],
    tier: 'B',
  },
  {
    era: 'Astrogation · Ryk Brown',
    title: 'The space in between',
    url: sources.jump[1],
    story:
      'Jumping preserves speed and direction. An empty arrival point can still be lethal if a planet lies along the approach.',
    try: 'Compare Blocked path with Long jump. The second test offsets the approach before committing the field.',
    ids: ['nav', 'sensors'],
    tier: 'B',
  },
  {
    era: 'Defense · Ryk Brown',
    title: 'The Jar-Keurog lesson',
    url: sources.shield[1],
    story:
      'Takaran bubbles were strongest against energy fire. Studying the captured Jung ship Jar-Keurog helped the designers add protection against fast projectiles.',
    try: 'Compare a plasma hit with a missile salvo. Repair between drills. The mini railguns and countermeasures buy the shield time.',
    ids: ['shield', 'pd', 'ecm'],
    tier: 'B',
  },
  {
    era: 'Starhood refit · Weapons',
    title: 'Twelve missiles off the foredeck',
    url: sources.hull[1],
    story:
      'Brown’s technical poster lists one quad launcher, 120 missiles and 60 torpedoes. Starhood keeps those stores, adds two quad banks ahead of the bridge and mounts two plasma turrets on the bow.',
    try: 'Compare Ripple and Salvo in the missile drill. Then watch the plasma turrets train before the collars fire.',
    ids: ['missiles', 'plasma', 'tubes'],
    tier: 'E',
  },
  {
    era: 'Flight operations · Ship plans',
    title: 'Protect the apron',
    url: 'https://frontierssaga.com/aurora-ship-schematics/',
    story:
      'Sheet six of the plans shows two closed fighter bays either side of the main hangar, with three locks onto the shuttle apron in the waist. The quad railguns ride tunnels through the hull just abaft it.',
    try: 'Try the quad railgun drill alongside Meridian. The capture arm keeps the port battery safe.',
    ids: ['rails', 'eagles', 'petrels'],
    tier: 'D',
  },
  {
    era: 'Flight operations · Starhood',
    title: 'Four squadrons of twelve',
    url: 'https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/',
    story:
      'The technical poster gives the wing as 48 fighters and stops there. On Brown’s forum a reader counts two ready and twenty-four stowed in each alley, and Brown adds that Eagles fold their wings to fit. No source names a squadron, so Starhood flies one fighter a tube to a flight and three flights to a squadron.',
    try: 'In Admiral, launch a squadron and recall it whole. The lifts take one fighter a side, so the rest land on the centre lane of the apron and are towed through the lock, clear of a standing Petrel.',
    ids: ['eagles', 'petrels', 'ops'],
    tier: 'E',
  },
] as const;
export function AuroraLore(props: { pick: (id: SystemId) => void }) {
  return (
    <section class="as-record">
      <small>CV-01 · Field manual</small>
      <h3>Aurora’s refits</h3>
      <p>
        Starhood combines equipment from several stages of the saga. These notes link to book descriptions, plans and
        author commentary, and each names its evidence: A is official, B is the author’s own answers and D is measured
        from the official plans. Power units, drills and repair times are game rules, which is E: Starhood invention.
      </p>
      <For each={entries}>
        {(entry) => (
          <article>
            <a target="_blank" rel="noopener noreferrer" href={entry.url}>
              {entry.era} ↗
            </a>
            <small class="as-tier">
              Evidence {entry.tier} · {tiers[entry.tier]}
            </small>
            <h4>{entry.title}</h4>
            <p>{entry.story}</p>
            <p>{entry.try}</p>
            <div class="as-links">
              <For each={entry.ids}>{(id) => <button onClick={() => props.pick(id)}>{manifest[id].name}</button>}</For>
            </div>
          </article>
        )}
      </For>
    </section>
  );
}
