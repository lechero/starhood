import { groundVoices } from './moon-words';
import type { Keeper } from './words';

// The thirteen who keep the counters beyond the belt. The rules of a line are
// those of `words.ts`: short, one habit of speech each, and nothing read out
// that the screen shows beside it.

/** A dock mends. It fits nothing bigger and sells no craft. */
type Dock = Keeper<'yard', 'craft' | 'craftSold' | 'cradles'>;

// Solveig Marchbank, landing master of Valhalla Landing.
// Habit: the dose. Everybody near Jupiter wears a badge, and she reads it first.
const solveig: Keeper<'harbour' | 'claims'> = {
  claims: groundVoices.callisto,
  greet: [
    'Badge on the counter, Captain. First the dose, then the ship.',
    'A dose, and a small one. So you came in from the right side. Most people find out which side that is.',
    'Welcome to the one big moon with a dose you can live with. We put the harbour here for a reason.',
  ],
  harbour: {
    fuel: ['Full tanks. Keep them between you and Jupiter, and your dose stays down.'],
    stores: ['Stores aboard. They got a smaller dose on the way here than you did.'],
    berth: ['Paid, and your dose is in the book. You take neither of them home.'],
    wages: ['Good. People who work at this dose like to be paid on the day.'],
    renamed: ['New name, same badge. The dose stays with the crew, not with the name.'],
    full: ['She is full. That is the only thing here you cannot overdose on.'],
    short: ['Your dose is small and so is your purse. I can only be pleased about one.'],
    unpaid: ['Docking fees first. I do not let a ship out with an open fee or an unread dose.'],
  },
};

// Ansgar Quaye, foreman of the Ice dock at Valhalla Landing.
// Habit: ice. It is the best thing there is to build with, and he has a whole moon of it.
const ansgar: Dock = {
  greet: [
    'Everything here is ice with ideas. The dock, the walls, my second wife’s house. What is broken?',
    'I patch with ice and I finish with steel. People only ever complain about the steel.',
    'A metre of ice stops more of Jupiter than a hand of lead. Bring her in under the roof.',
  ],
  yard: {
    repaired: ['Mended. Under the plate there is ice, and the ice will hold longer than the plate.'],
    sound: ['Sound all over. I knocked on her, and she rings like good ice.'],
    upgraded: ['Fitted. It took an hour, and then an hour to get the ice off it.'],
    done: ['There is no more of that to fit. I could make you one out of ice, but you go near suns.'],
    bigger: ['That wants a yard, and the yards are where the ice melts. Mars, or Highport.'],
    drill: ['Your drill pack is on. Try it out the back. It is all ice, nobody will mind.'],
    short: ['Ice is free, Captain. The steel is not, and neither am I.'],
  },
};

// Bettina Osei, who runs the mess hall at Valhalla Landing.
// Habit: the spoon. The big one is for those who earned it.
const bettina: Keeper<'bar'> = {
  greet: [
    'Sit where you like, except there. Crews off Io eat there, and they get the big spoon.',
    'You came the whole way from the Sun for stew? Then you had better have the big spoon.',
    'Small spoon for clerks, big spoon for crews. Let me see your hands.',
  ],
  bar: {
    round: ['I had this with a spoon from a driver who was under the belts last week.'],
    nothing: ['Nobody has said anything but “pass the spoon”. I do not charge for that.'],
    enough: ['That was three. A fourth one I keep under the spoon until you come again.'],
    hired: ['A good one. Washes the spoon before anybody asks.'],
    noBunk: ['Where are they to sleep? One does not stow a person like a spoon.'],
    letGo: ['They can stay here. There is always somebody who needs a second spoon in the kitchen.'],
    short: ['Nothing in the purse? You get the small spoon, and no stories with it.'],
  },
};

// Ebbe Haugland, ferry master of Kraken Harbour. The Keel dock is his too.
// Habit: the haze. It is under everything he does, and he has given up waiting for it to clear.
const ebbe: Keeper<'harbour' | 'claims'> & Dock = {
  claims: groundVoices.titan,
  greet: [
    'The haze is closed today. It has been closed for four billion years. Sign here.',
    'You can see Saturn from this window. You cannot see Titan from any window, for the haze.',
    'The ferry goes down at six. It comes up out of the haze when it does. Were you going down?',
  ],
  harbour: {
    fuel: ['Fuelled, straight off the beach under the haze. They have a whole sea of it.'],
    stores: ['Stores aboard. Keep them closed, or everything will taste of haze by Jupiter.'],
    berth: ['Paid. Your berth is above the haze. That is what you pay for.'],
    wages: ['Paid. Now they can go down into the haze and spend it on rain boots.'],
    renamed: ['A new name, painted large. People have to be able to read it through the haze.'],
    full: ['She is full. I can see that even from under the haze.'],
    short: ['I looked in your purse, and there was nothing in it but haze.'],
    unpaid: ['Fees first. I have found unpaid ships in the haze before, and I was not even looking.'],
  },
  yard: {
    repaired: ['Mended. We build for the sea under the haze. Your hull is easy, nothing sloshes.'],
    sound: ['Nothing to mend. If there is a dent, the haze hides it.'],
    upgraded: ['Fitted. Carried up through the haze by people who could not see what it was.'],
    done: ['No more of that to fit. Not up here, and not under the haze either.'],
    bigger: ['We make keels here, for under the haze. For that you want a yard, and the Sun.'],
    drill: ['One drill pack. It came out of the haze last spring, and nobody has asked for it back.'],
    short: ['That will not pay for a keel. It will not even pay for the haze on it.'],
  },
};

// Marisol Ekwueme, steward of the Shore market at Kraken Harbour.
// Habit: the scale of things. Metal by the gram, sea by the tonne.
const marisol: Keeper<'exchange'> = {
  greet: [
    'Metal I buy by the gram. Sea I sell by the tonne. Which are you here for?',
    'There is not one gram of iron in the ground here. You would not believe what a spoon costs.',
    'We have a tonne of everything that burns and not a gram of air to burn it in.',
  ],
  exchange: {
    bought: ['Yours, every gram of it. Say hello to the warm people.'],
    sold: ['Sold. By tonight it is weighed out by the gram, and by morning it is gone.'],
    full: ['I have tonnes more, and you have no room for a gram of it.'],
    short: ['I sell by the tonne, Captain. You are paying by the gram.'],
    none: ['That belongs to a job. I will not take a gram of what is promised.'],
  },
};

// Fenwick Sorley, barkeeper of the Low Tide.
// Habit: the tide. Saturn pulls the methane up and down, and his opinions with it.
const fenwick: Keeper<'bar'> = {
  greet: [
    'You have come at low tide. It is always low tide. That is why there is a bar.',
    'Saturn lifts the whole sea a hand high, and then thinks better of it. That is our tide. Sit down.',
    'Sixteen days from one tide to the next, Captain. A man gets to finish his sentences.',
  ],
  bar: {
    round: ['This washed up with the last tide, and I dried it off a little.'],
    nothing: ['The tide has brought nothing in. Keep your money dry.'],
    enough: ['Three is a tide. The next one is in a fortnight.'],
    hired: ['Good sailor. Gets seasick, but only at high tide.'],
    noBunk: ['No bunk? Then leave them here. The tide will look after them, and so will I.'],
    letGo: ['Put ashore at the Low Tide. People have been put ashore in worse places. Name one.'],
    short: ['Your purse is at low tide as well, I see.'],
  },
};

// Ulrike Penhallow, who runs Messina Station for Longline. The Tender dock is on her timetable.
// Habit: the seasons. Each pole of Uranus has forty-two years of light and forty-two of dark.
const ulrike: Keeper<'harbour'> & Dock = {
  greet: [
    'You are on the timetable, Captain. Under “summer, others”.',
    'Spring took twenty-one years here. I filed it. Your papers, please.',
    'One does not say “see you next summer” on this station. People have said it, and been held to it.',
  ],
  harbour: {
    fuel: ['Fuelled. That will last you to Saturn, or until winter.'],
    stores: ['Stores aboard. They were meant for the winter. We have time to order more.'],
    berth: ['Paid. Your berth is on the summer side. So is everything, for another few years.'],
    wages: ['Paid. Mine are paid once a season, and I have had one season.'],
    renamed: ['A new name. I shall enter it in the winter timetable too, in case you are slow.'],
    full: ['Full is full, in summer and in winter.'],
    short: ['That does not cover it. Longline gives credit in winter, and it is summer.'],
    unpaid: ['There is a fee open. I can wait for it until autumn, but you cannot.'],
  },
  yard: {
    repaired: ['Mended. It will hold until winter, and nobody here has seen a winter.'],
    sound: ['Nothing to mend. I shall put it down as a mild summer.'],
    upgraded: ['Fitted. That was planned for the spring, so we are nine years late.'],
    done: ['There is no more of that to fit before the winter. Or after it.'],
    bigger: ['A dock for tenders does not do that. Ask at a yard, and be back before winter.'],
    drill: ['One drill pack, from the winter stores. I have the other key.'],
    short: ['No money, no dock. I have a whole summer to say that in.'],
  },
};

// Domingo Stensrud, cook at the long table of Messina Station.
// Habit: the chairs. There are thirty, and each of them belongs to somebody.
const domingo: Keeper<'bar'> = {
  greet: [
    'Thirty people, thirty chairs, one table. You have the chair of the man who went to Triton.',
    'Take that chair, Captain. We have been keeping it warm since March. Of what year, I forget.',
    'Nobody eats standing here. There is a chair for you, and there is soup on it. Mind the soup.',
  ],
  bar: {
    round: ['I heard this from the third chair on the left. She only talks when there is pudding.'],
    nothing: ['Thirty chairs, and not one of them has any news. It happens most years.'],
    enough: ['Three stories for one chair. The others are beginning to look.'],
    hired: ['There goes a good one, and here stands another empty chair.'],
    noBunk: ['You have no bunk for them, and I have a chair. They stay.'],
    letGo: ['Put them on any chair. Nobody has ever been sent away from this table.'],
    short: ['Put your purse away. The chair is free, it is the talk that costs.'],
  },
};

// Kazimir Oduwole, captain of Cipango Dock.
// Habit: years. He counts a voyage in them, and most other things as well.
const kazimir: Keeper<'harbour'> = {
  greet: [
    'You were years on the way, by the look of your paint. Mine was the same. Sit.',
    'Three voyages, twenty-six years. I asked for a desk with a view, and they took me at my word.',
    'A ship a year, in a good year. You are this year’s. Let me find the book.',
  ],
  harbour: {
    fuel: ['Full. I have left here with less, and for more years.'],
    stores: ['Stores aboard. Count them again in half a year, and then again in the dark.'],
    berth: ['Paid. I shall keep the berth for you. Nobody else is due this year.'],
    wages: ['Paid to the day. After a year under way that is what they remember of you.'],
    renamed: ['Renamed. My first ship had three names in eleven years. She answered to none of them.'],
    full: ['She holds no more. Ships were bigger in my year, and we filled them with worry.'],
    short: ['Not enough. I have waited years for payment. It does not get better with age.'],
    unpaid: ['Pay the berth, Captain. I do not chase ships. It takes years.'],
  },
};

// Inga Batbayar, rigger at the Long dock.
// Habit: spares. Whatever it is, there is one left, and she would like to keep it.
const inga: Dock = {
  greet: [
    'If it is broken, I have a spare. If I have only one spare, it is not broken enough.',
    'Everything on these shelves is a spare. Do not touch the ones with names.',
    'The next spare after mine is at Saturn. So tell me slowly what you did to her.',
  ],
  yard: {
    repaired: ['Mended, with the spare I call Gerda. Be good to her.'],
    sound: ['There is nothing wrong with her. Thank you. I get to keep my spare.'],
    upgraded: ['Fitted. It was a spare for a long ship, so for you it will do two lifetimes.'],
    done: ['There is no more of that, not even as a spare.'],
    bigger: ['I have spares, not a yard. For that you go back towards the Sun, and keep going.'],
    drill: ['One drill pack. A spare of a spare. It has never seen work, and it is very excited.'],
    short: ['A spare costs what the next one costs to bring here. Work that out, and come back.'],
  },
};

// Celestine Mwale, barkeeper of the Geyser.
// Habit: the geysers. She knows when the next one is due, and says so.
const celestine: Keeper<'bar'> = {
  greet: [
    'Hold on to your glass at ten past. That is the south geyser. It is never late.',
    'Eight kilometres straight up, and then the wind takes it. I mean the geyser. Sit down.',
    'There is a geyser under this floor, in a manner of speaking. Nobody tips like people who know that.',
  ],
  bar: {
    round: ['I got this between two geysers, so it is short.'],
    nothing: ['No news. Only the geyser, and you can hear that for yourself.'],
    enough: ['Three. Now drink up, the small geyser is due and it likes the front row.'],
    hired: ['Steady hands. Never spilled a drop, geyser or no geyser.'],
    noBunk: ['No bunk for them? They can have the one over the geyser. It rocks you to sleep.'],
    letGo: ['Leave them with me. After the third geyser they stop packing their bag.'],
    short: ['An empty purse. Even the geyser gives me more than that, and it only gives gas.'],
  },
};

// Hedda Torvik, warden of the lamp at Tombaugh Halt. She keeps the door with the postings as well.
// Habit: the lamp. It burns for whoever is still out there.
const hedda: Keeper<'harbour'> & Keeper<'jobs'> = {
  greet: [
    'You saw the lamp, then. Good. That is all it is for.',
    'Close the door, Captain. The lamp does not mind the cold, but the rest of us do.',
    'There are eleven of us and one lamp. You are the first ship it has brought this year.',
  ],
  harbour: {
    fuel: ['Fuelled. We turned the lamp down for an hour to do it. It is back up now.'],
    stores: ['Stores aboard. If they run low, turn round and look for the lamp.'],
    berth: ['That pays for the lamp for a week. Thank you. Most people think it is free.'],
    wages: ['Your people are paid. I pay mine in turns at the lamp. They ask for more.'],
    renamed: ['I have written it beside the lamp, with the others. Now somebody will look out for it.'],
    full: ['She is full, Captain. I keep a lamp, not a bigger tank.'],
    short: ['That does not cover it. Sit by the lamp for a while, and we will think of something.'],
    unpaid: ['There is a fee open. It is for the lamp. Somebody else will need it after you.'],
  },
  jobs: {
    taken: ['I have taken it off the door. Whoever wrote it will see it from the lamp room, and be glad.'],
    loaded: ['It is aboard. I held the lamp for them, so nothing was dropped.'],
    paid: ['You brought it. People have stood at the lamp and talked about you for months.'],
    tipped: ['They left you something extra, under the lamp. I did not count it.'],
    late: ['You are late. The lamp was on, in case you wondered. They kept a part of the pay.'],
    givenBack: ['Then I hang it on the door again, where the lamp falls on it.'],
    dropped: ['Leave it by the lamp. Somebody will take it on, some year. It pays you nothing.'],
  },
};

// Barnaby Adisa, warden of the kettle: cook, doctor and the Swap table.
// Habit: the kettle. It is on.
const barnaby: Keeper<'exchange'> & Keeper<'bar'> = {
  greet: [
    'The kettle is on. Put what you want to swap on the table, and your feet on the pipe.',
    'Is it a cup you want, or a bandage, or a pod of ice? It is all the one kettle.',
    'You have been a year on the way. The kettle can wait another minute while you sit.',
  ],
  exchange: {
    bought: ['Yours. I shall tell the others at the kettle that somebody took it all that way.'],
    sold: ['Sold, and thank you. There will be eleven people round the kettle tonight, just looking at it.'],
    full: ['Your hold is full. So is the kettle, but there I can help.'],
    short: ['That is not enough, Captain. It buys a cup from the kettle, and the cup is free.'],
    none: ['That is promised to somebody. They will be standing at their own kettle, waiting for it.'],
  },
  bar: {
    round: ['One hears things over a kettle. Mostly the kettle, but also this.'],
    nothing: ['Nothing new, only hot water. The kettle and I find that it is often enough.'],
    enough: ['That was three, and the kettle is empty. Come back when it sings.'],
    hired: ['Take good care of them. There will be one cup too many at the kettle.'],
    noBunk: ['They cannot sleep in a kettle, Captain. Make room first.'],
    letGo: ['Twelve at the kettle, then. We shall find a cup.'],
    short: ['Never mind the purse. The kettle does not take money. The gossip does.'],
  },
};

export const farVoices = {
  'solveig-marchbank': solveig,
  'ansgar-quaye': ansgar,
  'bettina-osei': bettina,
  'ebbe-haugland': ebbe,
  'marisol-ekwueme': marisol,
  'fenwick-sorley': fenwick,
  'ulrike-penhallow': ulrike,
  'domingo-stensrud': domingo,
  'kazimir-oduwole': kazimir,
  'inga-batbayar': inga,
  'celestine-mwale': celestine,
  'hedda-torvik': hedda,
  'barnaby-adisa': barnaby,
};
