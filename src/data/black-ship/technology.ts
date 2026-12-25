import { battlePage, techPage, type TopicText } from './text';

// Seven ideas that make this universe different. Each page answers one
// question in its first line, and its picture is the scene of the same id.

const part = (id: string) => ({ to: 'part/' + id, as: 'see also' as const });

export const technology: readonly TopicText[] = [
  {
    id: 'stealth',
    name: 'The Boogeyman skin',
    type: 'How to hide 1,800 meters of ship',
    summary:
      'The skin of a black ship pushes every scan aside, so only her heat, her plume and a sharp pair of eyes can find her.',
    color: '#9a8cff',
    sections: [
      {
        title: 'What the story says',
        text: [
          'The outer plates are not armor, although everybody calls them that. They run many small fields over the hull, and those push radar and targeting beams away. No missile can lock on. Aboard, the hull hums softly. The engines are tuned to look like the faint glow that fills all space, as long as the captain is patient.',
          'Then somebody warms up the plasma cannons. Heat has to go somewhere, and at Wood Shaft the scanners see a patch that slowly grows warmer. Very close by, the trick stops working altogether. Every black ship that dies in this book is killed at close range, or by something that lay still in her way.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'Partly. Real aircraft and ships are shaped and painted to send radar elsewhere. Heat is the honest problem: a ship in space can lose it only by glowing. A warm ship shows up against a cold sky, and no skin changes that. The story knows it and builds its best scene on it.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'The Boogeyman skin comes in three sizes. A ship that wears it is hard to find while she is cold. Guns, shields and drives warm her up, a heat bank holds some of that back for a while, and then she can be seen by anybody. It costs a great deal and cannot be bought.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'An engineer tries to copy the skin some 700,000 times and fails each time. He does learn how it behaves. It blends into the noise of space. The larger the hull, the worse it hides her, and yet nothing else hides a ship as well. Full heat banks weaken it and never switch it off. A plate that is fixed to any other ship destroys itself.',
        ],
        book: 3,
      },
    ],
    links: [part('skin-l'), part('heat-bank-l'), part('quiet-drive-l'), { to: 'tbs-noir-navio', as: 'see also' }],
    aliases: ['Boogeyman armor plating hide sensor heat cloak'],
  },
  {
    id: 'pulse-beam',
    name: 'The pulse beam',
    type: 'Why it needs a target as large as a cruiser',
    summary:
      'It kills a cruiser with one shot, but the beam needs seconds to arrive, and a smaller ship is somewhere else by then.',
    color: '#5cb8ff',
    sections: [
      {
        title: 'What the story says',
        text: [
          'A thick blue stream of very hot particles that runs the whole length of the ship before it leaves the bow. It is accurate, it reaches far, and one hit is enough for anything without strong protection. It has to charge first, and the heat can give her away.',
          'At Wood Shaft two cruisers fly 50,000 kilometers apart. Noir Navio aims so that both stand in one line. The near one sees it coming, fires her brakes and rises out of the way. The far one never learns why.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'The time is right. From the clock of the scene we worked out that the beam flies at about a sixth of the speed of light. Over 150,000 kilometers that takes three seconds. A real beam of charged particles would spread out on the way because its particles push each other apart. This one keeps together, and nobody explains how.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'It fills the largest mount there is and runs along the spine, so a ship is built round it. A smaller one sits in a turret. Both need a capacitor or a very patient reactor.',
        ],
      },
    ],
    links: [
      part('pulse-beam'),
      part('pulse-beam-turret'),
      part('capacitor-m'),
      { to: battlePage('wood-shaft'), as: 'see also' },
    ],
    aliases: ['spinal cannon particle blue ray'],
  },
  {
    id: 'shields',
    name: 'Two shields in one',
    type: 'What a second layer changes',
    summary:
      'A layered shield has two separate charges, so a blow that empties the outer one still has to begin again on the inner one.',
    color: '#83c9ff',
    sections: [
      {
        title: 'What the story says',
        text: [
          'Every ship here has some field round her. Even the garbage hauler has one, against dust. A warship has a shield, and it is shown as a percentage. Noir Navio has two numbers where all others have one.',
          'Missiles wear a shield down slowly. A Drazzan destroyer takes about 48 of them and her shield only flickers. One rail gun slug then breaks it at once.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'No. Nobody knows how to stop a missile with a field. The idea of layers is real, though. Modern armor uses a first plate to break a projectile up and a second one to catch the pieces.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'The layered shield splits its strength in two. What is left of a heavy blow when the outer layer breaks does not reach the inner one. That helps a lot against a few big hits and hardly at all against many small ones. Press the buttons in the picture and compare.',
        ],
      },
    ],
    links: [part('shield-twin-l'), part('shield-twin-xl'), part('reactive-l'), part('rail-l')],
    aliases: ['layered shield double layer percentage'],
  },
  {
    id: 'mines',
    name: 'Mines: tactical and Haywire',
    type: 'How small ships kill large ones',
    summary:
      'A mine carries more force than a fighter could ever fire, and it only asks the enemy to come to the right place.',
    color: '#ffb35c',
    sections: [
      {
        title: 'What the story says',
        text: [
          'A Raptor carries one mine under her spine. The tactical mine is a bomb. Eight of them open a cruiser of three kilometers along her side, and one takes twenty-three fighters that flew too close together. The Haywire mine breaks no metal. It burns out power lines, so that the ship can neither fight nor blow herself up, and somebody can go aboard and take her.',
          'The trick is to know the way that the enemy will take. Wyatt guesses it and switches everything off but the air. Then he waits.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'The idea is, and it is old. Sea mines let a small navy close a harbor to a large one. Space is so much wider that a mine only works near a place where ships must pass, or with a pilot who guesses well. In a vacuum there is no blast wave either. A real one would throw splinters or heat.',
        ],
      },
      {
        title: 'In Starhood',
        text: ['The mine clip fits under a fighter and takes either sort. Fleets have a rail for laying larger ones.'],
      },
      {
        title: 'In Book three',
        text: [
          'A volley of missiles, each with a Haywire mine on a line, switches off the ships in a dock and leaves the station beside them whole. The Navy calls this the Stapleian assault, after the pilot who thought of it. Pirates lay Haywire mines too, on the way that they expect a fighter to take.',
        ],
        book: 3,
      },
    ],
    links: [
      part('mine-clip'),
      part('mine-rail'),
      { to: battlePage('ambush'), as: 'see also' },
      { to: 'tbs-raptor', as: 'see also' },
    ],
    aliases: ['Haywire tactical mine proximity trap ambush'],
  },
  {
    id: 'chair',
    name: 'The captain’s chair',
    type: 'How to fly a ship with your mind',
    summary:
      'A noble commands a ship through an implant. This chair does the same for anybody who sits down in it.',
    color: '#77e9c2',
    sections: [
      {
        title: 'What the story says',
        text: [
          'On other ships of the Principality a commander is joined to the ship by an implant, and only nobles receive it. It is one more reason why a commoner never commands anything.',
          'Noir Navio has a chair instead. Wires go into the helmet, the visor goes dark, and the ship becomes a cockpit. Wyatt sees with her cameras and feels the heat of her engines as if it were his own. She has no thinking computer that could help, so every system has a person behind it. He is good at it because he is a pilot. It wears him out for the same reason.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'Closer than one might think. People have moved a cursor and a robot arm with signals from the brain, mostly with electrodes under the skull. What nobody can do yet is the other direction, a rich feeling of a machine as one’s own body.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'The chair is a small part for the inside of a hull. For about eight minutes the person in it aims better than any machine. After that they are too tired, and the ship aims as well as her crew can.',
        ],
      },
    ],
    links: [
      part('captains-chair'),
      part('ai-core'),
      { to: 'tbs-noir-navio', as: 'see also' },
      { to: techPage('implants'), as: 'see also' },
    ],
    aliases: ['neural interface command VR bridge'],
  },
  {
    id: 'implants',
    name: 'Implants',
    type: 'What they do to a pilot',
    summary:
      'Three small machines make a pilot faster, let orders reach them, and keep their bones whole in a hard turn.',
    color: '#ff9fb2',
    sections: [
      {
        title: 'What the story says',
        text: [
          'Delaxis sits along the spine. It dulls pain, speeds up reactions and helps a tired body to recover. Onoro is a chip at the back of the head. It receives orders and cannot answer, up to a hundred kilometers from a relay. Kinor goes in near the heart. It breaks and mends the bones all the time in tiny steps, so that they grow strong enough for a fighter.',
          'A robot places each one in seconds. The hours afterwards are bad: no balance, no hearing, much pain, and no medicine against it. Commoners normally have a chip with their name and nothing else.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'Some of it. Bones do grow denser under load, which is why astronauts have to exercise. A trained pilot in a special suit can bear about nine times their weight for a few seconds. The limit is blood that leaves the head, and stronger bones would not change that.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'Pilots here have no implants. The dampers for small craft do a part of the work: they let a fighter turn harder than her crew could bear without them.',
        ],
      },
    ],
    links: [part('dampers-xs'), part('burner-xs'), part('medicare'), { to: 'species/tbs-human', as: 'see also' }],
    aliases: ['Delaxis Onoro Kinor cybernetic pilot body'],
  },
  {
    id: 'jumps',
    name: 'Jumps',
    type: 'Why nobody can jump next to a star',
    summary: 'A ship can jump only where gravity is weak, so everybody knows roughly where she will appear.',
    color: '#c3b2ff',
    sections: [
      {
        title: 'What the story says',
        text: [
          'First a ship has to climb out of the gravity of the star. Then she jumps, and the jump itself is quick. The slow part is the way to the next good place. Between two neighbors there are points that everybody uses. Whoever sits beside one can collect a toll, and that is how Wood Shaft began.',
          'A jump leaves a mark in space that no skin can hide, before and after. A black ship is invisible until she has to go home.',
        ],
      },
      {
        title: 'Is that real physics?',
        text: [
          'Nothing we know of travels faster than light. Good stories make up a rule and keep to it, and this rule is a useful one. It gives space a coast with harbors, so a fight can happen somewhere.',
        ],
      },
      {
        title: 'In Starhood',
        text: [
          'Our ships use the drives of their own universe. A hull from this story comes with a drive of the right size, so that she could make her own way.',
        ],
      },
    ],
    links: [part('ftl-m'), part('ftl-l'), { to: 'tbs-wood-shaft', as: 'see also' }],
    aliases: ['FTL warp jump point gravity well signature'],
  },
];
