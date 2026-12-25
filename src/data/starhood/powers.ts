// What the encyclopedia says about the nine powers of the living Sol. Their
// names, colours, homes, aims, relations, ships, ports and stations are in the
// game's own tables (src/lib/world/factions.ts and its neighbours), and the
// page reads them from there. This file holds only the emblems and the words.
// The game's calendar reads 2026, so no history here gives a year.
import type { FactionId } from '../../lib/world/factions';
import type { Emblem } from '../encyclopedia/emblem';
import type { Article } from '../encyclopedia/page';

export const powers: Record<FactionId, { emblem: Emblem; article: Article }> = {
  'earth-accord': {
    // Three signatories, three rings. Take one away and the other two come apart.
    emblem: [
      ['M30.3 40.1A18.2 18.2 0 0 1 17.2 32.6L21.7 29.3A12.6 12.6 0 0 0 30.8 34.5ZM13.8 22.1A18.2 18.2 0 1 1 41 37.8L38.2 33A12.6 12.6 0 1 0 19.4 22.1Z'],
      ['M28.6 31.2A18.2 18.2 0 0 1 41.7 23.7L42.2 29.3A12.6 12.6 0 0 0 33.2 34.5ZM52.4 26A18.2 18.2 0 1 1 25.2 41.7L30.8 41.7A12.6 12.6 0 1 0 49.6 30.8Z'],
      ['M29.8 57.5A18.2 18.2 0 1 1 29.8 26.1L26.9 30.9A12.6 12.6 0 1 0 26.9 52.7ZM37.1 34.2A18.2 18.2 0 0 1 37.1 49.4L32 47A12.6 12.6 0 0 0 32 36.6Z'],
    ],
    article: {
      summary:
        'The government of Earth, its orbits and its Moon, and the strongest power in Sol. It was written to end one argument and has been busy with a bigger one ever since.',
      aliases: ['The Accord', 'Earth'],
      facts: [
        { label: 'Founded by', value: 'A treaty between the ground, the orbits and the Moon' },
        { label: 'Seat', value: 'The Assembly, Highport' },
        { label: 'Head', value: 'A Speaker, changed every year' },
        { label: 'Motto', value: 'No valve shut' },
      ],
      sections: [
        {
          title: 'The Dry Winter',
          text: [
            'Before the Accord there were three Earths. The ground had the people, the orbits had the ships and the Moon had the propellant, and each was sure that the other two lived at its expense. The quarrel ended in a winter when the lunar tank farms shut their valves over an unpaid bill. Hundreds of ships hung in orbit with nothing to burn. Nobody fired a shot. People got cold, and then they got sensible.',
            'The treaty was short. The ground would pay its bills. The orbits would carry anyone’s freight at the same rate. The Moon would never again shut a valve on a ship that was already flying. Three parties signed, so the emblem is three linked rings. Cut any one of them and the other two fall apart. The people who drew it were very pleased with that.',
            'Mars was offered a seat in the gallery. Earth remembers this as generous. Mars left, set up a government of its own, and gave the Accord something it had never had before: somebody to disagree with together.',
            'What the treaty did best was build. Highport grew from a fuel dump into the largest shipyard in Sol, because it was the one place that all three signatories would pay for. The navy came next. It was meant to keep the lanes clear. It grew because Mars had one too.',
          ],
        },
        {
          title: 'What it runs',
          text: [
            'The Assembly sits at Highport and not on the ground, because the ground could never agree on a city. The Speaker comes from each ring in turn and has a year to finish anything.',
            'Beyond home orbit the Accord is mostly quiet machinery: relays and observatories at every planet from Mercury to Neptune, except round Mars. It also holds the charter of Terminator Foundry. Its rescue posts over Earth and the Moon answer any call from any flag and send no bill. Ask a Mars captain what is good about Earth and this is what you will hear, after a pause.',
          ],
        },
        {
          title: 'Its quarrel with Mars',
          text: [
            'Earth’s position is that the belt should belong to nobody. Mars hears that it should be for sale to whoever has the most money, and can guess who that is. Earth points out that it buys the metals, keeps the lanes safe and has never closed a dome. Mars points out who used to own the domes.',
            'So each side stops the other’s freighters and calls it an inspection. When it goes too far, envoys fly to Ishtar and talk until everyone has calmed down. The Accord is close to Selene, warm with Meridian and Halden, and polite to the rest.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'The Accord pays what it said, when it said, once you have filled in the form. There is a form for the form. Captains grumble, but nobody has ever had to chase Earth for money.',
            'A captain it trusts can join the navy’s reserve. That closes doors at Phobos and at Pallas on the same day.',
          ],
        },
      ],
    },
  },

  'mars-commonwealth': {
    // A mountain under glass, and one small moon: home, and all of it theirs.
    emblem: [
      ['M4 47V33A28 28 0 0 1 60 33V47H53.8V33A21.8 21.8 0 0 0 10.2 33V47Z'],
      ['M13 47C21 43 25 34 27 24L31 27.5L35 24C38 35 43 43 51 47Z'],
      ['M39.5 24a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z'],
      ['M4 52h56v7h-56Z', 'half'],
    ],
    article: {
      summary:
        'The government of Mars: younger than Earth’s, poorer, and finished with being told what to do. It feeds half the belt, and worries every day about water.',
      aliases: ['The Commonwealth', 'Mars'],
      facts: [
        { label: 'Founded by', value: 'A rent strike' },
        { label: 'Seat', value: 'The Dome Council, which moves to a new dome each year' },
        { label: 'Vote', value: 'One dome, one vote' },
        { label: 'Motto', value: 'Our air' },
      ],
      sections: [
        {
          title: 'The air strike',
          text: [
            'The first domes were built with Earth’s money and leased to the people who lived in them. So was the air. It ran through a meter by the bunk, and a family that fell behind got a yellow light, then an amber one. The lights were never allowed to go red. Everybody knew that they could.',
            'One spring, nine domes stopped paying. The managers warned that the plants would have to close. It was then explained to them that the plant crews were on strike too, and had been running the machines for a week out of kindness. The strike lasted a hundred days. Nobody missed a breath. By the end the meters had been taken out and planted with beans.',
            'The Commonwealth was founded in a seed store, because it was the only room with enough chairs. It took over the survey base at Phobos, turned it into a yard, and put guns on three ore tugs. That was the first Mars Navy.',
            'Earth says that Mars was offered a seat in the Accord. Mars has kept the letter. It offers one chair in the gallery, without a vote, and asks Mars to pay for the ticket.',
          ],
        },
        {
          title: 'Life in the domes',
          text: [
            'Children learn the seal drill before the alphabet. Water is counted by the cup, and washing a ship is a scandal. Food is the one thing that nobody counts, because Mars grows far more than it eats. The greenhouses feed ports from Vesta to Pallas, and a Martian tomato is worth real money in the belt.',
            'The emblem is a mountain under glass. Visitors ask which mountain. Every dome says that it is theirs.',
          ],
        },
        {
          title: 'How it deals with others',
          text: [
            'Occator sells it water, and Mars has never forgotten a friend with a well. A pair of its warships is always on picket at Ceres. Occator did not exactly ask for them.',
            'Earth is the rival. Mars does not want to own the belt, it says. It wants a say, and it has noticed that people who are not in the room do not get one. With Halden it is civil and short. Halden sells most of its metal to Earth, and Mars sends a squadron to Vesta now and then so that everyone remembers there is another customer.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'The pay is the same as Earth’s, which Mars likes to mention, and it comes with dinner. The orders are clear, the officers are young, and somebody will ask what you think. A captain who helps Mars gets fresh food at Phobos Yard for years, and long looks from the Orbital Guard.',
          ],
        },
      ],
    },
  },

  meridian: {
    // A clock. The minute hand is a ship, and it is leaving.
    emblem: [
      ['M6.5 35.5a25.5 25.5 0 1 0 51 0a25.5 25.5 0 1 0 -51 0ZM13.5 35.5a18.5 18.5 0 1 0 37 0a18.5 18.5 0 1 0 -37 0Z'],
      ['M9.5 33.5h3.5v4h-3.5ZM51 33.5h3.5v4h-3.5ZM30 54.5h4v3.5h-4Z', 'cut'],
      ['M32 1 L40.5 13 L38.6 30 L38 40 L26 40 L23.5 13Z', 'cut'],
      ['M32 3 L37.3 13 L35.5 37.5 L28.5 37.5 L26.7 13Z'],
      ['M33 32 L48 41 L45 46.5 L29 37.5Z'],
    ],
    article: {
      summary:
        'The shipping company that carries people and freight between the inner worlds. It began with one ship and one promise, to leave on time, and it has never let anyone forget either.',
      aliases: ['Meridian'],
      facts: [
        { label: 'Founder', value: 'Ines Corrigan, freight clerk' },
        { label: 'First ship', value: 'Noon Bell, a hauler' },
        { label: 'Motto', value: 'With you or without you' },
      ],
      sections: [
        {
          title: 'The noon ship',
          text: [
            'Ships used to leave when they were full. A crate might wait a month on the pier for company, and so might the person who owned it. Ines Corrigan, a freight clerk at Highport, had to apologise to those people. After eleven years she bought a tired old hauler, called her Noon Bell and put up a notice. She would sail for the Moon at noon, every third day, full or empty.',
            'On the first run she carried four crates and a man who had misread the notice. On the second she carried nothing at all. Other captains came down to the pier to watch an empty ship leave on time, and thought it was the funniest thing in orbit. By the end of the year they had stopped laughing. It turned out that a shipper would pay well for half a hold today, and very little for a whole one some day soon.',
            'The clock went on the hull and then into the emblem. The minute hand is a ship, it stands at noon, and it is always just leaving.',
            'The company tells one more story about her. When it was big enough to have a board of directors, the board was two minutes late for its own inspection cruise. Corrigan left without them. The chairman was her brother.',
          ],
        },
        {
          title: 'What it runs',
          text: [
            'Liners join Highport, the Moon, Mars and Venus, and haulers go wherever a pod will fit. Meridian also owns the freight terminals and piers at every planet as far out as Uranus. It has none in the belt, where Halden and Occator build everything themselves and agree about nothing else.',
          ],
        },
        {
          title: 'Three things called Meridian',
          text: [
            'The numbered stations over Earth are called Meridian too, and so is Meridian Gateway, the passenger port. They took the name because they all kept Highport noon, and so did everyone who had to catch a ship. The company runs the terminals among them and nothing else. It has never asked the others to change their names. It likes to say that they are welcome to try and keep the time.',
          ],
        },
        {
          title: 'How it deals with others',
          text: [
            'Meridian has no politics. It has a timetable. It is friendly with Earth, which keeps its busiest lanes safe, and it is Ironvale’s oldest client. Mars is a good customer and boards a liner now and then to make a point about somebody else. Meridian sends no protest. It sends a bill for the minutes.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'It pays well and forgives nothing. A convoy will hold her departure for half a day if you have signed to escort her. That half day goes in the log against your name. Captains who like an ordered life stay for good. The rest do one run, sleep for two days and go back to Halden, where people only shout.',
          ],
        },
      ],
      links: [
        { to: 'org/ironvale-escorts', as: 'protected by', note: 'Its first client, and still its best' },
        { to: 'site/gateway', as: 'see also', note: 'Shares the name, and not the owner' },
        { to: 'station/earth/0', as: 'see also', note: 'The first of the numbered Meridian stations, a habitat of the Independents' },
      ],
    },
  },

  selene: {
    // A hull standing in a crater, which is also a cradle, which is also a moon.
    emblem: [
      ['M3 23A29 29.5 0 1 0 61 23L53 27C51 38 43 45.5 32 45.5C21 45.5 13 38 11 27Z'],
      ['M32 3C40.5 11 43.5 22 40.5 34H23.5C20.5 22 23.5 11 32 3Z'],
      ['M25.5 37H38.5L36 41.5H28Z', 'half'],
    ],
    article: {
      summary:
        'The company behind the Moon’s fuel and most of Sol’s new hulls. It is what happens when nineteen rivals share one ice crater and nobody can afford the fight.',
      aliases: ['The Combine', 'Selene'],
      facts: [
        { label: 'Founded by', value: 'Nineteen ice crews at one crater' },
        { label: 'Board', value: 'Nineteen seats, one for each crew' },
        { label: 'Unanimous votes', value: 'Two so far' },
        { label: 'Motto', value: 'Share the heater' },
      ],
      sections: [
        {
          title: 'Nineteen foremen and one heater',
          text: [
            'The floor of Shackleton crater never sees the Sun, so the ice in it has never had a reason to leave. Nineteen small outfits went down there to dig it out. The power came from masts up on the rim, along one line, and every crew spliced into it. So did every crew’s excuse for why the power was low.',
            'One night somebody cut somebody else’s cable, and somebody answered. By morning there was no light in the crater and one working heater. Nineteen foremen spent three days round it in a shelter built for six. They came out with a company. The agreement was written on the back of a shift roster, and it still hangs in the boardroom, soup stain and all.',
            'Pooled, the ice was enough to sell. The Combine built tanks to hold it, then put engines on the tanks and had tankers. After that the shipyards more or less followed.',
            'The Combine learned how strong it was in the Dry Winter, when it shut its valves on Earth over a bill. It got its money. It also got a look at a sky full of freezing ships, and signed the Accord that spring. It has not shut a valve on a flying ship since.',
          ],
        },
        {
          title: 'What it builds',
          text: [
            'Hulls, at Shackleton and in yards and drydocks from Earth out to Neptune. It mends them as well, which pays better. Its tankers carry propellant to the belt, and its crews are known for welds that nobody ever has to look at twice.',
          ],
        },
        {
          title: 'Living beside Earth',
          text: [
            'The Accord gives the Combine its licence and calls it an ally. The Combine calls the Accord its best customer, which it says is a warmer word. It votes with Earth on most things and sends its bills on the first of the month.',
            'It stays on good terms with everybody else, because everybody else burns propellant. The nineteen crews keep their hostility for each other. They have agreed on everything at once only twice: to found the company, and to mend the heater.',
          ],
        },
        {
          title: 'The name',
          text: [
            'The numbered Selene stations round the Moon are not all the Combine’s. They belong to half the powers in Sol, and the company runs only the docks among them. Selene Exchange is a cargo port and a neighbour. Selene was simply the obvious name, and nobody on the Moon has ever let that stop them.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'A run for the Combine is long, dull and paid in full. Dull is the idea. A ship loaded with propellant is a poor place for an adventure. New captains who want to be bored and solvent should start here.',
          ],
        },
      ],
      links: [
        { to: 'site/selene', as: 'see also', note: 'A cargo port that shares the name' },
        { to: 'site/shackleton', as: 'see also', note: 'The polar camp where the ice comes up' },
        { to: 'station/moon/0', as: 'see also', note: 'The first of the numbered Selene stations, an Accord relay' },
      ],
    },
  },

  halden: {
    // The claim wedge, driven into the rock and splitting it.
    emblem: [
      ['M4 37 L15 20 L30 20 L30 60 L18 60Z'],
      ['M34 20 L49 20 L60 37 L46 60 L34 60Z', 'half'],
      ['M12 3 L52 3 L32 54Z', 'cut'],
      ['M19 4 L45 4 L32 40Z'],
    ],
    article: {
      summary:
        'The biggest mining company in the belt, with one world of stone and another of metal. It will share a drink, a drill bit or a lifeboat, and never a claim.',
      aliases: ['Halden'],
      facts: [
        { label: 'Founders', value: 'Maren and Osk Halden, prospectors' },
        { label: 'First wedge', value: 'Hangs over the bar at Rheasilvia Works' },
        { label: 'Motto', value: 'Ours. Next question' },
      ],
      sections: [
        {
          title: 'The first wedge',
          text: [
            'Maren Halden could read rock and her brother Osk could mend anything. They came to Vesta in a ship that was mostly patches, set down in the great southern basin, and found that something enormous had once done most of the digging for them. They had no beacon to mark the place. So Osk took a steel splitting wedge, stamped their name in it and drove it into the floor with a hammer.',
            'Two better equipped ships landed the next week. Both captains looked at the wedge, looked at Osk, who still had the hammer, and went to try the other side of the basin. That is the company’s account. The other captains said that the Haldens gave them soup and a fair map. Both stories may be true.',
            'The basin paid for a refinery, and the refinery for a fleet of prospectors. One of them came home from Psyche with a hold full of metal so clean that the assay office thought it was a joke. Halden drove a wedge there too. It has been the richest claim in Sol ever since, and the worst guarded.',
            'The Haldens are gone, but the wedge is on every hull the company owns. Crews touch it for luck on the way in.',
          ],
        },
        {
          title: 'How a claim works',
          text: [
            'Belt custom has three rules. Mark the place. Work it. Be there when somebody asks. A wedge with a beacon in it does for the first. The second means that rock must come out every year, or the claim is open again. The third is why the company keeps warships.',
            'The trouble is the book. Halden writes its claims down at Vesta. Occator keeps a register of its own at Ceres, open to all comers. The two books do not agree, and each company is quite sure which one is the copy.',
          ],
        },
        {
          title: 'The argument with Occator',
          text: [
            'You cannot mine without water. It cools the drills, settles the dust and keeps the crew alive, and Psyche has none. Halden buys it from the one company it cannot stand, at the posted price, and hates every litre.',
            'Every so often the argument over claims becomes a campaign, with ships, along three fronts. It lasts for months and ends in a truce. The water tankers keep calling at Vesta all the way through, though some of them are searched rather slowly.',
          ],
        },
        {
          title: 'How it deals with others',
          text: [
            'Earth buys the metal and does not lecture, so Halden likes Earth. Mars keeps saying that the belt should have a say in the belt, and Halden wonders aloud who asked Mars. Raiders are the daily problem. Halden also bought the ore stations at Pallas when the old owner went under, and has been a neighbour of the raiders ever since. Neither side likes to talk about it.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'Hard, loud and fair. Halden pays danger money without being asked, because there is generally danger. Finish the job and a foreman will buy you a drink. Lose the cargo and he will still buy the drink, but you will hear about the cargo.',
          ],
        },
      ],
      links: [
        { to: 'site/quarry', as: 'see also', note: 'The open pit on Vesta' },
        { to: 'site/driver', as: 'see also', note: 'The launch rail that throws metal off Psyche' },
        { to: 'station/pallas/0', as: 'see also', note: 'An ore station at Pallas, next door to the raiders' },
      ],
    },
  },

  occator: {
    // Half water, half ice, with a line down the middle that nobody crosses.
    emblem: [
      ['M29.5 4C27 15 7 27 7 41C7 52 17 60 29.5 60Z'],
      ['M34.5 4 L51 20 L34.5 32Z'],
      ['M51 20 L58 43 L34.5 32Z', 'half'],
      ['M58 43 L45 60 L34.5 60 L34.5 32Z'],
    ],
    article: {
      summary:
        'It sells water and fuel to everyone, whatever flag they fly and whoever they are shooting at. It has stayed neutral in every war but its own.',
      aliases: ['Occator', 'OWC'],
      facts: [
        { label: 'Founded by', value: 'A research crew that nobody came to fetch' },
        { label: 'House rule', value: 'One price, on the wall' },
        { label: 'Motto', value: 'Everybody drinks' },
      ],
      sections: [
        {
          title: 'The yellow line',
          text: [
            'There is a bright patch on the floor of Occator crater where salt water once came up and dried. A research crew of fourteen was sent to Ceres to find out how. They drilled, and the water came up again. About a month later the institute that had sent them ran out of money, and the ship that was to bring them home was sold.',
            'So they had a well, a beacon and no ticket. They let it be known that anyone who called could fill up, in return for food, parts or news. The first two ships to arrive had been shooting at each other the week before. The station chief, a small botanist named Teodora Lamm, took a tin of yellow paint and drew a line down the middle of the pier. One crew stood on each side. Both filled their tanks, both paid the same, and nobody spoke. She is said to have watched them the whole time with the brush still in her hand.',
            'The line is still there, repainted every year on the day the well came in. The first pier became the Exchange, and the well became the water supply of half the belt. The company sent the institute a bill for fourteen fares home. It has never been paid, and it is the only debt that Occator has ever forgiven.',
          ],
        },
        {
          title: 'How the market works',
          text: [
            'The price goes up on the wall and is the same for everyone. There is no haggling, no credit for governments and no question about where you are going. Water, fuel and ore change hands on the main floor. Sellers and buyers who are at war may use the same clerk, one after the other.',
            'The company also runs fuel depots at most of the worlds in Sol, and every station of any kind round Ceres. Its fleet of bulk freighters is slow, plain and hardly ever empty.',
          ],
        },
        {
          title: 'What being neutral costs',
          text: [
            'Mars buys the most water and stands picket at Ceres, which makes some people wonder how neutral the place is. Occator answers that any navy may guard the well, and that so far only one has offered. When an Earth squadron does call, it fills its tanks at the same pier, on its own side of the line.',
            'The real cost is Halden. Occator keeps an open register of claims, and Halden calls that theft with a stamp on it. When it comes to blows, Occator fights, usually by hiring. The clerks go on selling water to Halden’s ships, and nobody at the Exchange sees anything strange in that.',
          ],
        },
        {
          title: 'The name',
          text: [
            'Occator is a crater first. The port is Occator Exchange, the numbered Occator stations round Ceres are ore and ice ports, and Occator Springs is the well field down on the ground. They all belong to the company, which was never very interested in names.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'Quiet voices, exact sums and good soup. Occator does not much care who else you work for, unless it is Halden in a campaign year. It will ask you to leave your quarrel at the lock. People who cannot are shown the line, then the brush.',
          ],
        },
      ],
      links: [
        { to: 'site/ice', as: 'see also', note: 'The well field on the ground' },
        { to: 'station/ceres/0', as: 'see also', note: 'The first of the numbered Occator stations' },
      ],
    },
  },

  ironvale: {
    // A shield in two halves with the client between them. Rude captains say it is a coin slot.
    emblem: [
      ['M27 5L6 11V32C6 46 15 54.5 27 60V44L19 37V29L27 15Z'],
      ['M37 5L58 11V32C58 46 49 54.5 37 60V44L45 37V29L37 15Z'],
      ['M32 10 L39.5 30 L39.5 35 L35 39 L35 53 L29 53 L29 39 L24.5 35 L24.5 30Z'],
    ],
    article: {
      summary:
        'A private company that guards ships for money. Its escorts arrive on time, its clients arrive alive, and the raiders always seem to get away.',
      aliases: ['Ironvale'],
      facts: [
        { label: 'Founders', value: 'Two retired captains, one from each navy' },
        { label: 'Named after', value: 'A bar on the lower ring at Highport' },
        { label: 'Motto', value: 'You will arrive' },
      ],
      sections: [
        {
          title: 'Two captains in a bar',
          text: [
            'Joanna Pell commanded a destroyer for Earth and Anders Voss one for Mars. They spent the best part of twenty years following each other round the belt, each ready to open fire and each too good to be given a reason. They retired in the same month. They met for the first time in the Ironvale, a bar on Highport’s lower ring, and found that they had both hated the same thing. While they were watching each other, raiders had been robbing the freighters behind them.',
            'A navy guards a lane, they agreed. Nobody guards a ship. They bought two old frigates with their pensions and offered to fly beside anyone who would pay. Meridian Lines signed the next morning. It had a liner leaving at noon.',
            'The frigates were named after weapons on long poles. Voss said that a sword is for people who want to fight, and a pike is for people who want to be left alone. The custom has held ever since, apart from one ship and one lost bet.',
            'The two of them ran the company from a corner table until they died, and the table is still kept free. New escorts are sworn in there. The bar charges them for it.',
          ],
        },
        {
          title: 'How a contract works',
          text: [
            'You name the ship, the lane and the day. An escort joins as she casts off, flies ahead and to one side, and leaves when she is in her berth. The fee depends on the cargo, the lane and the latest news. It is paid for arriving. It is not paid for shooting, and there is no bounty in the contract at all.',
            'That is clause nine, and it explains a good deal about how Ironvale fights. The escort closes, fires until the raiders lose interest and goes back to her client. She does not follow them home.',
          ],
        },
        {
          title: 'Does it want the raiders gone?',
          text: [
            'Everybody asks. Nobody has ever proved that Ironvale lets raiders go. Nobody has ever seen it chase one very far either. The company says that an escort who runs after a raider has left her ship alone, which is exactly what a second raider would like. This is true, and it is very convenient.',
            'The emblem is a shield in two halves with a ship safe between them. Captains who have just paid the bill say that the gap is a coin slot.',
          ],
        },
        {
          title: 'How it deals with others',
          text: [
            'Meridian is the first client and the best. The two navies think Ironvale is a bill for something that they do free, and will not say so in front of a freighter captain. Occator rents it a pier and keeps the change. It takes no side between Halden and Occator, and has guarded both on the same day.',
          ],
        },
        {
          title: 'Working for it',
          text: [
            'Ironvale takes on free captains when its own wings are busy. It wants calm people. The briefing is short, the pay is good, and it never, ever comes with a speech.',
          ],
        },
      ],
    },
  },

  raiders: {
    // A grin in the dark. By the time you see it, it has seen you.
    emblem: [
      ['M4 30C14 38 50 38 60 30C57 50 46 60 32 60C18 60 7 50 4 30Z'],
      ['M11 39L17 47L23 41L28 50L32 43L36 50L41 41L47 47L53 39L52 45L47 53L41 47L36 56L32 49L28 56L23 47L17 53L12 45Z', 'cut'],
      ['M5 8 L28 22 L25 29 L10 22Z'],
      ['M59 8 L36 22 L39 29 L54 22Z'],
    ],
    article: {
      summary:
        'Four crews out of Pallas Freehold who live on other people’s cargo. They are not an army and not a family. Some are greedy, some are clever, and some are only hungry.',
      aliases: ['Raiders', 'Pirates'],
      facts: [
        { label: 'Leader', value: 'None, and do not ask who would like to be' },
        { label: 'Law', value: 'Three rules, painted over the Freehold’s main lock' },
        { label: 'Toll', value: 'Usually negotiable, before the first shot' },
      ],
      sections: [
        {
          title: 'The town that was not in the contract',
          text: [
            'Pallas was a mining town. The company that owned it went bankrupt, as companies do, and the receivers sold off what they could find. Halden bought the ore stations. A bank took the tankers. Nobody bought the four hundred people, because they were not on the list.',
            'The supply ship was sold as well. It was on its way to Pallas when that happened, with a season’s food aboard, and the new owner told it to turn round. Eleven miners took a survey boat out and stopped it. They took the food, gave the crew a receipt and let them go. They thought of it as collecting a delivery.',
            'Then they were wanted, and wanted people cannot buy food either. So they stopped another ship. Within a few years it was a trade, with customs, prices and young people who hoped to go into it. People who had never been hungry came from all over Sol to join. The town calls itself the Freehold now. It means that nobody can sell it.',
            'The supply ship was called Second Helping. Her name plate hangs in the canteen, over the hatch where the food comes out.',
          ],
        },
        {
          title: 'How they hunt',
          text: [
            'A crew runs dark, without a transponder, and coasts to a place far enough off a port that the guards will not hear it. Then it waits, sometimes for months. It strikes as a ship brakes in to dock, when she is slow, busy and pointing the wrong way.',
            'They count guns first. A ship with a good escort is allowed to pass and never knows it. A ship without one gets a call and a price. Most captains pay, and lose a part of their earnings instead of all of them. When a navy starts to move the crews work out how long it will take, and are gone a day before. They have never been good at fair fights, and see no reason to practise.',
          ],
        },
        {
          title: 'What they never do',
          text: [
            'The three rules over the lock are these. Never take the air. Never take the radio. Never take a ship twice in one trip. The crews are proud of them. They will also tell you, if you ask, that a dead crew brings a navy for a year, and that a captain who has lost everything stops flying.',
            'There are lone raiders who keep no rules. The Freehold does not sell them fuel.',
          ],
        },
        {
          title: 'The Corvids',
          text: [
            'Three frigates that work Psyche Deep. They like small, bright, expensive things, and will leave forty tonnes of iron behind for one case of platinum. They always leave something in exchange: a brass button, a chess piece, once a live hen. Collectors pay for these. The Corvids have started to sign them.',
          ],
        },
        {
          title: 'The Sighthounds',
          text: [
            'Three frigates off the approaches to Ceres. They hunt by running. Other crews wait for a ship to slow down, but the Sighthounds will flush one, let her bolt and see who is quickest. Their engines are beautiful and their food is terrible, because all the money goes into the engines. If they cannot catch a ship they salute her.',
          ],
        },
        {
          title: 'The Tacks',
          text: [
            'The heavy crew, off Vesta, and the only one with a destroyer. They began as dock hands and riggers whom Halden had laid off. They know its ships bolt by bolt, having put in the bolts. Tacks do not chase or threaten. They pin you in place, take the load off in good order and sign your manifest. They are the crew that other crews call when something is stuck.',
          ],
        },
        {
          title: 'The Cinders',
          text: [
            'Two frigates that hardly ever leave Pallas. The Cinders are the bank. They buy what the others bring home, find somebody respectable to sell it to and lend money at a rate that has ended more careers than either navy. They took the name from a joke about what is left after a fire. The other crews are very polite to them.',
          ],
        },
        {
          title: 'Names',
          text: [
            'Each crew names its ships from one drawer: crows, running dogs, ironmongery, embers. It started so that a drunk could tell on the radio whose ship was whose. A ship that leaves a crew must leave the name behind.',
          ],
        },
        {
          title: 'Dealing with them',
          text: [
            'Every lawful power is their enemy, and most lawful captains have done them a small favour. Pallas has cargo that needs carrying, and it does not say where it came from. Run enough of it and a crew may let you fly beside them for a share. After that no navy will want you, and customs will want you very much.',
          ],
        },
      ],
      named: {
        // The four crews and their ships are in forces.ts. These five are not.
        title: 'Raiders without a crew',
        list: [
          { name: 'Black Kestrel', note: 'Works Jupiter from a hidden berth called Carme Roost' },
          { name: 'Cinder Jack', note: 'Also at Carme Roost. Not one of the Cinders, whatever the name says' },
          { name: 'Ragged Sal', note: 'Works Saturn from a hidden berth called Phoebe Deep' },
          { name: 'Grinning Moon', note: 'Also at Phoebe Deep' },
          { name: 'Long Knife', note: 'Also at Phoebe Deep' },
        ],
      },
    },
  },

  independents: {
    // Four captains each drew a quarter. They never agreed on the design.
    emblem: [
      ['M29.5 29.5V4A25.5 25.5 0 0 0 4 29.5Z'],
      ['M34.5 29.5 L34.5 15 L45 4 L60 4 L60 18 L48.5 29.5Z', 'half'],
      ['M4 34.5h8.5v8.5h-8.5ZM21 34.5h8.5v8.5h-8.5ZM12.5 43h8.5v8.5h-8.5ZM4 51.5h8.5v8.5h-8.5ZM21 51.5h8.5v8.5h-8.5Z'],
      ['M60 60 L34.5 51 L44 44 L51 34.5Z'],
    ],
    article: {
      summary:
        'Everyone in Sol who works for themselves: free captains, families with one ship, and co-ops like Ishtar. They have no leader, no home port and no agreed opinion on anything.',
      aliases: ['Free captains', 'Indeps'],
      facts: [
        { label: 'Founded by', value: 'Nobody. It began as an empty box on a form' },
        { label: 'Meetings', value: 'One, unfinished' },
        { label: 'Motto', value: 'Under discussion' },
      ],
      sections: [
        {
          title: 'The empty box',
          text: [
            'The transponder form has a line for the power that a ship belongs to. Some captains left it blank. The clerks at Highport could not file a blank, so they typed “indep.” and went to lunch. A year later they counted, and found that the largest fleet in Sol was the one that had not filled in the form.',
            'Someone thought that the Independents ought to have a flag. Four captains met at Ishtar to draw it. They argued for two days and then each drew a quarter, and the emblem is what they had when the bar closed. Nobody is sure which way up it goes. The meeting was never closed either, so in a sense it is still going on.',
            'Nothing else about them is official. They are haulers with a child asleep behind the pilot’s seat, prospectors with a map that they will not show you, and mail pilots who have not been home since spring. What they share is a debt that is paid off, or nearly, and the right to say no.',
            'Most of the powers find this annoying. All of them hire Independents, because there is always one more box to move and never quite enough ships.',
          ],
        },
        {
          title: 'If you are new',
          text: [
            'You are one of these people. A captain in Sol begins with one small courier, paid off and fuelled, at Shackleton Port. Nobody owes you anything and you owe nobody. Buy something cheap, carry it to a place where it is dear, and read the job board while you are there. Do good work and the powers will start to know your name. Work for one and its rivals will know it as well.',
          ],
        },
        {
          title: 'How they find work, and help',
          text: [
            'Work comes off the boards, or from the person at the next table. Help comes from custom. If a ship puts out a lamp call, the nearest Independent goes. You pay her back in fuel, or by going when the next lamp is lit. Nobody keeps count, and everybody knows who did not go.',
          ],
        },
        {
          title: 'The Ishtar co-op',
          text: [
            'Ishtar Aerostat floats above the clouds of Venus and belongs to the people who live in it. Every member has one share, one vote and one week a year in the kitchen. The co-op makes chemicals out of the air and food out of the chemicals. It also rents rooms to envoys. When Earth and Mars have come close to shooting they talk it over here, because this is the one place where both of them are equally uncomfortable.',
          ],
        },
        {
          title: 'What they run',
          text: [
            'Besides Ishtar, most of the habitats: the stations where people simply live, from Venus to Saturn. Several carry the name of a company that has nothing to do with them, and are tired of explaining it.',
          ],
        },
      ],
      links: [{ to: 'station/venus/0', as: 'see also', note: 'One of the habitats they run' }],
    },
  },
};
