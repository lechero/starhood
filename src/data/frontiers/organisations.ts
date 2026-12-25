// The powers of Ryk Brown's Frontiers Saga, for the ships in
// src/engine/capitals.ts. We have not checked the books themselves. The facts
// come from the author's site, his forum and the fan wiki, and each is marked
// with where it came from. `ours` is Starhood's own.
import type { Organisation } from '../encyclopedia/organisation';
import type { Source } from '../encyclopedia/page';

const wiki = (page: string, title = page.replaceAll('_', ' ')): Source => ({
  title,
  url: 'https://the-frontiers-saga.fandom.com/wiki/' + page,
  tier: 'wiki',
});
const site = (page: string, title: string): Source => ({
  title,
  url: 'https://frontierssaga.com/' + page,
  tier: 'official',
  by: 'Ryk Brown',
});
const forum = (page: string, title: string, tier?: Source['tier']): Source => ({
  title,
  url: 'https://frontierssaga.com/community/' + page,
  tier,
  by: tier === 'author' ? 'Ryk Brown' : 'Readers',
});

export const organisations: Organisation[] = [
  {
    id: 'org/edf',
    name: 'Earth Defense Force',
    kind: 'Fleet',
    universe: 'frontiers',
    origin: 'Earth',
    color: 0xc4d4ea,
    // A wedge bow and a second rank behind it, between the world and the sky.
    emblem: [
      ['M32 3 L61 30 L61 42 L32 16 L3 42 L3 30Z'],
      ['M32 21 L50 37 L44 37 L32 27.5 L20 37 L14 37Z', 'half'],
      ['M8 60C12 47 21 41 32 41C43 41 52 47 56 60Z'],
    ],
    article: {
      summary:
        'The fleet that Earth built when it saw how near the Jung had come. Most of its ships were slower than light. One of them could do something much stranger than fast.',
      aliases: ['EDF'],
      facts: [
        { label: 'Answers to', value: 'United Earth Republic', tier: 'wiki' },
        { label: 'Founded', value: 'The year 3430', tier: 'wiki' },
        { label: 'Commander at the invasion', value: 'Admiral Galiardi', tier: 'wiki' },
        { label: 'Defender class', value: 'Two builds, BV-01 to BV-02 and BV-03 to BV-06', tier: 'official' },
        { label: 'Explorer class', value: 'Aurora CV-01 and Celestia CV-02', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'A world that forgot',
          tier: 'wiki',
          text: [
            'A plague that struck machines and people alike once knocked Earth, and the worlds it had settled, back by centuries. Earth recovered slowly. Then it found the Data Ark, a store of what its ancestors had known, and began to catch up in a hurry.',
            'One government came out of that, the United Earth Republic. The countries under it kept their own armies and paid together for a single fleet. That fleet is the EDF.',
          ],
        },
        {
          title: 'Two kinds of ship',
          tier: 'wiki',
          text: [
            'The Defenders came first: big, thick-skinned and unable to leave home, since they could not pass the speed of light. The Explorers were lighter and slimmer, and were meant to look less like a threat. Under the skin they carried the best kept secret on Earth, an experimental drive that does not cross space at all. It jumps.',
          ],
        },
        {
          title: 'The invasion',
          tier: 'wiki',
          text: [
            'The Jung reached the Sol system in 3472. Celestia was only half built, and flew anyway. The shipyard over Earth was destroyed and the planet was occupied. The fan wiki dates the occupation to July and the liberation to November of the same year.',
          ],
        },
        {
          title: 'In Starhood',
          tier: 'ours',
          text: [
            'Here the EDF still holds Earth orbit, with a squadron at the Moon and the Jung kept out past Uranus. The ships at the Moon, and all of their names, are our own. The EDF has nothing to do with the Earth Accord, which is the government in our own Sol.',
          ],
        },
      ],
      links: [
        { to: 'org/karuzari-alliance', as: 'part of', note: 'Earth was a founder of the first Alliance' },
        { to: 'org/jung-empire', as: 'enemy of' },
      ],
      sources: [
        site('pt01-08/', 'Part 1, Episode 8: the author’s page'),
        site('aurora-technical-details/', 'Aurora technical details'),
        site('concept-art/', 'Concept art, with the Defender class sheet'),
        wiki('United_Earth_Republic'),
        wiki('Explorer_Class'),
        wiki('Timeline_of_Events'),
      ],
    },
  },
  {
    id: 'org/karuzari-alliance',
    name: 'The Alliance',
    kind: 'Faction',
    universe: 'frontiers',
    origin: 'Earth and the Pentaurus cluster',
    color: 0x7de2bd,
    // Two far-off worlds, and the flash of a jump between them.
    emblem: [
      ['M3 51a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z'],
      ['M41 13a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z'],
      ['M32 10Q37.7 26.3 54 32Q37.7 37.7 32 54Q26.3 37.7 10 32Q26.3 26.3 32 10Z'],
    ],
    article: {
      summary:
        'Worlds that had never heard of each other, held together by a drive that makes an impossible distance a short trip. The books use the word for three alliances, one after the other.',
      aliases: ['Karuzari Alliance', 'Earth-Pentaurus Alliance', 'Sol-Pentaurus Alliance', 'Confederated Systems Alliance'],
      facts: [
        { label: 'Begun by', value: 'Captain Nathan Scott of the Aurora', tier: 'wiki' },
        { label: 'First members', value: 'Earth, Corinair and the Karuzari', tier: 'wiki' },
        { label: 'First formed', value: 'The year 3472', tier: 'wiki' },
        { label: 'Enemy of the second', value: 'The Dusahn', tier: 'official' },
        { label: 'Latest form', value: 'Confederated Systems Alliance, dozens of systems', tier: 'official' },
      ],
      sections: [
        {
          title: 'The first: a captain’s promise',
          tier: 'wiki',
          text: [
            'Aurora’s first jump went wrong and left her absurdly far from home, in the middle of someone else’s rebellion. Readers do not agree on how far. Nathan Scott was young, new to command and had nobody to ask. He took a side. The rebels got a warship, and in return Earth would have friends when its own war came. It came soon.',
            'The wiki gives this pact several names and more than one list of members. Takara joined later, once it had been relieved of its emperor.',
          ],
        },
        {
          title: 'The second: starting again',
          tier: 'official',
          text: [
            'The second part of the series brings back the old rebel name. The Karuzari Alliance has too few ships, too little of everything else and one famous flagship. At one point the author’s own summary has that ship unable to defend herself at all, and the Alliance trying both to mend her and to make the enemy pay for it.',
          ],
        },
        {
          title: 'The third: peace, more or less',
          tier: 'official',
          text: [
            'By the third part it is the Confederated Systems Alliance. It has spread to dozens of systems and stands for peace and good trade. Naturally, there are powerful people who cannot bear it.',
          ],
        },
        {
          title: 'In Starhood',
          tier: 'ours',
          text: [
            'We fly three kinds of ship under this name. Vigil and Wayfarer are frigates of our own invention and are in no book. Aurora EV-01 belongs to the third part of the series. In the books they would never have met, and here they share an orbit.',
          ],
        },
      ],
      sources: [
        site('pt02-10/', 'Part 2, Episode 10: the author’s page'),
        site('pt02-12/', 'Part 2, Episode 12: the author’s page'),
        site('pt03-01/', 'Part 3, Episode 1: the author’s page'),
        wiki('The_Alliance'),
        wiki('Alliance'),
      ],
    },
  },
  {
    id: 'org/takaran-empire',
    name: 'Takaran Empire',
    kind: 'Government',
    universe: 'frontiers',
    origin: 'Takara',
    color: 0x6aa0ff,
    // A crown whose points have been sharpened.
    emblem: [
      ['M9 45 L3 16 L17 31 L19 9 L27 26 L32 3 L37 26 L45 9 L47 31 L61 16 L55 45Z'],
      ['M10 50 L54 50 L53 59 L11 59Z', 'half'],
    ],
    article: {
      summary:
        'An old and splendid empire in the Pentaurus cluster, ruled by a man who had murdered his way to the throne. It built the largest and handsomest warships in this story.',
      aliases: ['Ta’Akar Empire', 'Ta’Akar', 'Takara', 'Ta’Kara'],
      facts: [
        { label: 'Home world', value: 'Takara', tier: 'wiki' },
        { label: 'Capital', value: 'Answari', tier: 'wiki' },
        { label: 'Ruler when the story begins', value: 'Caius Ta’Akar, called the Great', tier: 'wiki' },
        { label: 'Most feared soldiers', value: 'The Ghatazhak', tier: 'wiki' },
        { label: 'Avendahl', value: 4851, unit: 'm', tier: 'measured' },
      ],
      sections: [
        {
          title: 'One empire, two spellings',
          tier: 'wiki',
          text: [
            'Takara is the world. Takaran is anything that comes from it: a ship, a noble, an accent. Ta’Akar is the family on the throne. So the Takaran Empire and the Ta’Akar Empire are the same place, named once for the planet and once for the people who thought they owned it. Readers have found further spellings.',
          ],
        },
        {
          title: 'The brothers',
          tier: 'wiki',
          text: [
            'Caius took the throne by having his father, King Austyn, killed. His brother Casimir, the heir, was counted among the dead. Lords of the family ruled the four chief worlds, and the systems round them were taken in one at a time, whether they liked it or not.',
            'He also wanted to be believed. There was an official doctrine about where mankind had come from, and his soldiers were sent out to see that people agreed with it. That is what started the rebellion.',
          ],
        },
        {
          title: 'After Caius',
          tier: 'wiki',
          text: [
            'The empire did not outlast him. Takara did, and later joined the Alliance it had tried to crush. In the end Earth’s Data Ark was moved there for safety, which is a good deal of trust to place in an old enemy.',
          ],
        },
        {
          title: 'The ships',
          tier: 'official',
          text: [
            'The author has published drawings of a cruiser, a battleship and the capital ship Avendahl. Aurora’s outline stands on two of those sheets for scale, and she looks like something that Avendahl might have dropped. He gives no lengths. The ones we show are measured from the drawings or worked out from them, and each ship’s page says which.',
          ],
        },
      ],
      links: [
        { to: 'org/karuzari-alliance', as: 'ally of', note: 'Only after the fall of Caius' },
        { to: 'org/karuzari', as: 'enemy of' },
      ],
      sources: [
        site('concept-art/', 'Concept art, with the Takaran sheets'),
        wiki('Takara_(planet)', 'Takara'),
        wiki('Caius_Ta%27Akar', 'Caius Ta’Akar'),
        wiki('Casimir_Ta%27Akar', 'Casimir Ta’Akar'),
        wiki('Ghatazhak'),
        wiki('Timeline_of_Events'),
      ],
    },
  },
  {
    id: 'org/corinair',
    name: 'Corinair',
    kind: 'Government',
    universe: 'frontiers',
    origin: 'Darvano system',
    color: 0xff946a,
    // The forward-swept wings of its fighter, which also make a rising bird.
    emblem: [
      ['M32 3 L36.5 20 L36.5 50 L32 61 L27.5 50 L27.5 20Z'],
      ['M40 32 L54 6 L61 3 L61 24 L40 48Z'],
      ['M24 32 L10 6 L3 3 L3 24 L24 48Z'],
      ['M40 52 L48 46 L48 55 L40 60Z', 'half'],
      ['M24 52 L16 46 L16 55 L24 60Z', 'half'],
    ],
    article: {
      summary:
        'A stubborn, well-run world that spent thirty years under an empire and used the time to practise. It had an old legend about a man who would come and set it free, and then somebody with nearly the right name turned up.',
      aliases: ['Corinairans', 'Corinari'],
      facts: [
        { label: 'System', value: 'Darvano', tier: 'wiki' },
        { label: 'Capital', value: 'Aitkenna', tier: 'wiki' },
        { label: 'Its soldiers', value: 'The Corinari', tier: 'wiki' },
        { label: 'Under the empire', value: 'Just over thirty years', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'Three words that look alike',
          tier: 'wiki',
          text: ['Corinair is the world. A Corinairan lives on it. The Corinari are its soldiers. In our hangar, a Corinari is also the fighter that they fly.'],
        },
        {
          title: 'Training instead of toys',
          tier: 'wiki',
          text: [
            'Darvano was once an ally of the Ta’Akar. Then Caius conquered it, which is a hard thing to forgive in a friend. The empire would not let the Corinari have modern weapons. So they became extremely good at everything that does not need any: discipline, planning, and knowing every street in town. One of their fighter wings went to war aboard Aurora, under a Corinari officer called Jonas Prechitt.',
          ],
        },
        {
          title: 'Na-Tan',
          tier: 'wiki',
          text: [
            'An old story on Corinair promises a deliverer called Na-Tan. The captain of the strange ship from Earth is called Nathan. He would like everyone to know that this is a coincidence. Nobody is listening.',
          ],
        },
      ],
      links: [
        { to: 'org/karuzari-alliance', as: 'part of', note: 'A founding member' },
        { to: 'org/takaran-empire', as: 'enemy of', note: 'While Caius ruled' },
      ],
      sources: [
        site('pt01-04/', 'Part 1, Episode 4: the author’s page'),
        wiki('Corinair'),
        wiki('Jonas_Prechitt'),
        wiki('Pentaurus_Cluster'),
      ],
    },
  },
  {
    id: 'org/karuzari',
    name: 'Karuzari',
    kind: 'Faction',
    universe: 'frontiers',
    origin: 'Pentaurus cluster',
    color: 0xffc478,
    // The hollow rock, and a Falcon leaving by the tunnel.
    emblem: [
      ['M12 15L24 5L37 9L50 6L58 17L56 30L61 43L48 58L33 56L20 61L6 50L9 36L3 26Z'],
      ['M16.5 34.6 L66 -14.9 L80.9 0 L31.4 49.5 L20.4 45.6Z', 'cut'],
      ['M58.6 7.4 L50.1 23 L41.6 31.5 L37.4 41.4 L32.4 46.3 L30.3 35.7 L19.7 33.6 L24.6 28.6 L34.5 24.4 L43 15.9Z'],
    ],
    article: {
      summary:
        'Rebels of the Pentaurus cluster. They had very little of everything until they acquired an asteroid, hollowed it out and taught it to jump.',
      facts: [
        { label: 'Enemy', value: 'The Ta’Akar', tier: 'wiki' },
        { label: 'Rebellion begins', value: 'About the year 3450', tier: 'wiki' },
        { label: 'Leader', value: 'A man who goes by the name of Tug', tier: 'wiki' },
        { label: 'Base', value: 'Karuzara, “home of the freedom fighters”', tier: 'wiki' },
        { label: 'Jump drives in the base', value: 'More than thirty', tier: 'author' },
      ],
      sections: [
        {
          title: 'Who they are',
          tier: 'wiki',
          text: [
            'The Karuzari began among people who were told what to believe and declined. Whether that makes them freedom fighters or terrorists depended on which side of the palace wall you asked. Their leader used the name Redmond Tugwell, or Tug. He knew a surprising amount about how the emperor thought, and took his time explaining why.',
          ],
        },
        {
          title: 'The rock',
          tier: 'author',
          text: [
            'The author has explained the base on his forum. It was a mining works first, and he points out that a thick shell of rock is a very fine thing to have round a shipyard. To move it, the crews made more than thirty jump drives fire as one. Later the drives were taken out again and put to use in ships.',
          ],
        },
        {
          title: 'What became of them',
          tier: 'wiki',
          text: [
            'They sent twenty Falcons that could jump, under Commander Dumar, to help to defend Earth. When the empire fell there was no more need for rebels, and the Karuzari disbanded. The wiki has the rock going back to Corinair in one place and becoming a port for Earth in another. The name was too good to waste. It came back in the second part of the series, along with the need for it.',
          ],
        },
        {
          title: 'In Starhood',
          tier: 'ours',
          text: [
            'Our Karuzara is the rock while it could still jump. She lies near Earth with her drives in place. The number of drives, their field and the layout inside are our own guess.',
          ],
        },
      ],
      links: [{ to: 'org/karuzari-alliance', as: 'part of', note: 'A founder of the first, and the name of the second' }],
      sources: [
        forum('general-discussion/asteroid-shipyards-and-the-oap/', 'The author on asteroid shipyards', 'author'),
        forum(
          'frontiers-saga-tech-talk/question-jump-drives-the-eapd-and-antimatter-power/',
          'The author on jump drives',
          'author',
        ),
        wiki('Karuzara'),
        wiki('Casimir_Ta%27Akar', 'Casimir Ta’Akar'),
        wiki('Timeline_of_Events'),
      ],
    },
  },
  {
    id: 'org/jung-empire',
    name: 'Jung Empire',
    kind: 'Government',
    universe: 'frontiers',
    origin: 'Nor-Patri',
    color: 0xff5a3c,
    // Heavy plates, each in its place, closing round one small world.
    emblem: [
      ['M34 4 L48 4 L56 12 L45 19 L41 15.5 L34 15.5Z'],
      ['M58.5 15.5 L61 20 L61 35 L48 33 L48 23Z'],
      ['M60.5 39 L54 50 L34 61 L34 54 L44 45 L47.5 36.5Z'],
      ['M30 4 L16 4 L8 12 L19 19 L23 15.5 L30 15.5Z'],
      ['M5.5 15.5 L3 20 L3 35 L16 33 L16 23Z'],
      ['M3.5 39 L10 50 L30 61 L30 54 L20 45 L16.5 36.5Z'],
      ['M23 33a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z'],
    ],
    article: {
      summary:
        'Everyone in it is born to a place and stays there. That goes for planets too: it had taken every settled system round Sol except one.',
      aliases: ['Jung', 'Jung Dynasty'],
      facts: [
        { label: 'Home world', value: 'Nor-Patri', tier: 'wiki' },
        { label: 'Founder', value: 'Kristoff Jung, captain of the colony ship', tier: 'wiki' },
        { label: 'Chief castes', value: 'Ruling, business, military and labour', tier: 'wiki' },
        { label: 'Invades Earth', value: 'The year 3472', tier: 'wiki' },
        { label: 'Published ship sizes', value: 'None', tier: 'measured' },
      ],
      sections: [
        {
          title: 'The captain’s heirs',
          tier: 'wiki',
          text: [
            'Kristoff Jung brought the first settlers to Nor-Patri just before the plague cut the worlds off from each other. His colony kept its order while others lost theirs. Order was a good idea. It was then improved by people who were not Kristoff Jung, until it needed uniforms, and then neighbours.',
          ],
        },
        {
          title: 'Castes',
          tier: 'wiki',
          text: [
            'There are four great castes, and the ruling one is split. The old families are Isolationists, who would like to be left alone with their own world. The Expansionists would like everyone else’s. The soldiers are divided as well. The Honor caste sees itself as the shield of the Jung. The Warrior caste thinks that a shield is something you hit people with.',
            'One caste tried to seize power centuries ago, failed and was thrown out. It called itself Dusahn. It has been quiet ever since, and it is the trouble in the second part of the series.',
          ],
        },
        {
          title: 'The war for Earth',
          tier: 'wiki',
          text: [
            'The Jung took the settled systems near Sol one after another. Alpha Centauri fell in the winter before the war, and Earth was then the only one left. They came in 3472, unprovoked, and did not answer when Earth called. By July they had the planet. By November they had lost it again.',
          ],
        },
        {
          title: 'In Starhood',
          tier: 'ours',
          text: [
            'Our Jung battle line lies at Neptune with its tankers and tugs, and the light ships keep a picket line at Uranus. The author has drawn the Jung fighter, and ours follows his drawing. He has painted a battleship too, but ours is a different ship. Every other hull here, and the battle platform Ton-Emora, is Starhood’s own design, and so is every length.',
          ],
        },
      ],
      links: [{ to: 'org/karuzari-alliance', as: 'enemy of', note: 'The first Alliance' }],
      sources: [
        site('pt01-08/', 'Part 1, Episode 8: the author’s page'),
        site('concept-art/', 'Concept art, with the Jung fighter'),
        wiki('Jung_Dynasty'),
        wiki('Dusahn_Empire'),
        wiki('Timeline_of_Events'),
      ],
    },
  },
];
