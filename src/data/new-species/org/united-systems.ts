import { factionPage, type FactionText } from '../text';

export const unitedSystems: FactionText = {
  id: 'united-systems',
  name: 'United Systems',
  type: 'Union of four peoples',
  summary: 'Four peoples with one navy, a senate, and a circle of directors who go by number.',
  color: '#9db4cf',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Humans, Gont, Alumari and Knuknu, joined in a cooperative government. The Uluna will follow when they can travel in space. Hunger is almost gone on their settled worlds, slavery is illegal in every form, and machines do most of the farming and building. Companies are rich and hard to control. AIs work here under contract and draw a wage.',
      ],
    },
    {
      title: 'How they are governed',
      text: [
        'Each people governs itself in its own way. A senate and a judiciary deal only with what concerns all of them, such as trade, contact and expansion. Members may keep police but no fleets, for there is one navy. A directorate leads it, and its members stay unknown even to each other, so that none of them can play to a crowd.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To hold Sol and strike back at the same time. Under their founding agreement, every colony can count on help. They are careful with strangers: rescued crews have a right to shelter, food and medicine, and technology is not simply handed over. Since the Dorin war, no envoy travels unarmed.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'With short, exact jumps in the middle of a battle. A ship appears on the blind side of an enemy, fires, and is gone. These jumps made cruisers pointless, and the navy stopped building them. Against an enemy who exterminates, no fleet may retreat.',
      ],
    },
    {
      title: 'Later in the story',
      text: [
        'USSS Nidhogg is officially the only dreadnought. Her main weapon makes a star explode, and she can survive the blast. Dozens or even hundreds of ships like her lie hidden in deep space without crews. In the end she destroys the star of the stronghold.',
        'USSS Armstrong is lost in the battle against 578 ships. Her drive is overloaded among the enemy’s disruptors, and the blast takes most of them with her. The AI Omega, who served aboard, can copy itself. That is one of its best-kept secrets.',
      ],
      book: 1,
    },
  ],
  facts: [
    {
      label: 'Members',
      value: 'Humans, Gont, Alumari and Knuknu',
      tier: 'stated',
      at: 'ch 27, 5:27:56; ch 36, 7:58:55',
    },
    {
      label: 'Government',
      value: 'Senate, judiciary and a directorate for the military',
      tier: 'stated',
      at: 'ch 36, 7:58:26; ch 15, 2:26:05',
    },
    { label: 'Fleet', value: 50000000, unit: 'ships', tier: 'worked', at: 'ch 27, 5:28:49; ch 36, 8:06:26' },
    { label: 'Ships in one fleet', value: 5000000, unit: 'ships', tier: 'stated', at: 'ch 36, 8:06:26' },
    {
      label: 'Leaders',
      value: 'Admirals Heckit, Bakir and Archibald, and the numbered directors',
      tier: 'stated',
      at: 'ch 27, 5:33:57; ch 25, 4:54:18; ch 34, 7:25:33; ch 8, 1:12:15',
    },
    {
      label: 'First contact with humans',
      value: 'Humans and Alumari met, and founded it together',
      tier: 'stated',
      at: 'ch 12, 1:50:17',
    },
  ],
  links: [
    { to: factionPage('republic'), as: 'ally of' },
    { to: factionPage('omni-union'), as: 'rival of' },
    { to: factionPage('gont-insurrection'), as: 'rival of' },
    { to: factionPage('dorin'), as: 'rival of' },
  ],
  aliases: ['USSS USS navy senate directorate directors Marines Heckit Bakir Archibald Omega Tim'],
};
