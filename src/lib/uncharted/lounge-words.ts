import { pick } from './types';
import type { Trouble } from './lounge';
import { visitorHulls, type Flag, type Mood, type Visitor } from './visitors';

// What captains say in the Lounge. The mood of a captain picks the line and
// the facts are filled in from the timetable, so nobody says a port they are
// not bound for. Lines never say "he" or "she" of a captain: a ship is "she".

type Lines = Record<Mood, readonly [string, ...string[]]>;

const lines = {
  hello: {
    dry: ['{ship}. That’s my ship, not my mood. Sit down.', 'You’re the one off {ours}. Fine. This seat is free.'],
    warm: ['Come and sit, Captain. Nobody should drink dock coffee alone.', 'You’ve just come in, haven’t you? Sit. {name}, off {ship}.'],
    proud: ['Captain {name}, {ship}. You’ll have seen her on the way in. Everybody does.', 'That was {ship} at the berth, yes. Good eye.'],
    wary: ['Do I know you? {ours}. Right. Keep your voice down and we’ll get along.', 'I’m only here till she’s loaded. What is it?'],
    cheerful: ['A new face! {name}, {ship}. I’ve been talking to the coffee machine for an hour.', 'Off {ours}? I watched you dock. I’ve seen worse! I’ve done worse!'],
    formal: ['Good day, Captain. {name}, commanding {ship}. How may I help?', 'Captain. {ship}, at the next berth. A pleasure to meet a neighbour.'],
  },
  again: {
    dry: ['You again. Good.', '{ours} is still in one piece, then.'],
    warm: ['There you are! I kept you the good chair.', 'Captain! How did the last run treat you?'],
    proud: ['Back again? {ship} has that effect on people.', 'Captain. You remember {ship}, of course.'],
    wary: ['Oh. You. Sit with your back to the wall, will you?', 'I remember you. You didn’t talk too much. I liked that.'],
    cheerful: ['{ours}! I told them you’d turn up!', 'Look who’s in port! Sit, sit!'],
    formal: ['Captain. I am glad our timetables agree.', 'Good to see you in good health, Captain.'],
  },
  friend: {
    dry: ['I’d fly with you. Don’t make me say it twice.', 'Sit. You’re one of four people I like.'],
    warm: ['My favourite ship in the whole timetable. What do you need?', 'Anything you want to ask, ask. You’ve earned it.'],
    proud: ['There are two good captains in this room, and we’re both at this table.', '{ship} dips her lights for you. She doesn’t do that.'],
    wary: ['You I trust. Close the door and tell me what we’re doing.', 'Good, it’s you. Now I can take my hand off my coat.'],
    cheerful: ['Tell me it’s another big one. Please tell me it’s another big one.', 'My whole crew asks after you. It’s embarrassing!'],
    formal: ['Captain. My ship and I are at your disposal.', 'I have put your name in our log, among the friends.'],
  },
  ship: {
    dry: ['{ship}. {years} together. She leaks. So do I.', '{hull}, crew of {crew}. She goes where I point her.'],
    warm: ['{years} I’ve had her, and the {crew} aboard are as good as family.', 'She’s a {hull}. Old girl’s at {points} percent and never once let me down.'],
    proud: ['Finest {hull} on this run. {years} in my hands, and look at her lines.', 'Crew of {crew}, every one picked by me. You won’t find a better {hull}.'],
    wary: ['A {hull}. {crew} aboard. That’s all on the register, so I’m telling you nothing.', '{points} percent hull. The rest you’ll have to guess.'],
    cheerful: ['She’s a {hull}! {crew} of us, one shower, and we’re still friends!', '{years} and I still say good morning to her.'],
    formal: ['{ship} is a {hull} with a crew of {crew}. She last passed survey at {points} percent.', 'I have had command of her for {years}. She is a fair ship.'],
  },
  route: {
    dry: ['Here to {to}. {to} to here. That’s the job.', '{to} next. We dock there in {docks}. Then I turn round.'],
    warm: ['We fly between here and {to}, and we cast off in {leaves}. Come and see us off.', '{to} next. I’ll be there in {docks}, if you’re out that way.'],
    proud: ['Here to {to} and back. {docks} from now I’ll be at the berth, to the hour.', 'We leave for {to} in {leaves}. {ship} keeps her times.'],
    wary: ['{to}. In {leaves}. You didn’t hear it from me.', '{to}. Then back here. Why do you ask?'],
    cheerful: ['{to} in {docks}! I know a place there with real windows.', '{to} and back, {to} and back! I could fly it asleep. I don’t!'],
    formal: ['We arrived from {to} and return there in {leaves}.', 'Our next berth is {to}, {docks} from now.'],
  },
  /** Where they go when they sail with us. */
  along: {
    dry: ['{to}. With you. We signed for it.', 'Same as you. {to}.'],
    warm: ['{to}, right beside you.', 'Where you go, we go. {to}, isn’t it?'],
    proud: ['{to}. {ship} will be the good-looking one beside you.', 'To {to}, with you. Try to keep up.'],
    wary: ['{to}. It’s in the contract. I read it twice.', 'With you, to {to}. I’d keep that quiet.'],
    cheerful: ['{to}! With you! Had you forgotten already?', 'We’re off to {to} together! I’ve packed snacks!'],
    formal: ['We sail with you to {to}, as agreed.', '{to}, Captain. {ship} is ready when you are.'],
  },
  /** The first words at the far end. */
  landed: {
    dry: ['We made it. I had my doubts about one of us.', 'Same view for the whole crossing: your engines.'],
    warm: ['We made it, the both of us. Sit down, you’ve earned it.', 'It’s good to have company out there. Thank you for that.'],
    proud: ['{ship} and {ours}, berth by berth. People are looking.', 'A clean crossing. I expected no less of us.'],
    wary: ['Nobody followed us. I checked. Sit.', 'We’re in one piece. Let’s not talk about it too loudly.'],
    cheerful: ['We did it! Did you see me wave? I waved the whole way!', 'Here we are! My crew wants to know when we do it again!'],
    formal: ['A safe crossing, Captain. My compliments to your crew.', '{ship} arrived beside you and in good order.'],
  },
  /** The way back to their own run. */
  home: {
    dry: ['A few days here. Then {to}, in {docks}.', 'Back to my own run. {to}. It won’t miss me.'],
    warm: ['We rest here a while, then it’s home to {to}. Look for us there in {docks}.', 'My crew wants to see the place. After that, {to}.'],
    proud: ['{to} is waiting for {ship}. {docks} from now, to the hour.', 'We leave in {leaves}. {to} has been without us long enough.'],
    wary: ['{to}. Not yet. {leaves}.', 'Back to {to}. By another lane.'],
    cheerful: ['{leaves} of holiday, and then {to}!', 'Home to {to}! I’ll have so much to tell them!'],
    formal: ['We cast off in {leaves} and rejoin our run at {to}.', 'Our next berth is {to}, {docks} from now.'],
  },
  drink: {
    dry: ['Accepted. This changes nothing. It changes a little.', 'That’s decent of you. Don’t tell anyone I said so.'],
    warm: ['That’s kind. The next one, in the next port, is mine.', 'To short queues and long berths.'],
    proud: ['Your taste is good, Captain. To {ship}. And to yours.', 'I’ll allow it. To the two best-kept ships in port.'],
    wary: ['You drink first. Good. Then thank you.', 'What do you want for it? Nothing? Hm. Thank you.'],
    cheerful: ['You’re my new favourite! Don’t tell the last one!', 'To {ours}! And whoever pays for the next round!'],
    formal: ['Most kind, Captain. Your health.', 'I accept with thanks. To safe crossings.'],
  },
  news: {
    dry: ['One thing, then.', 'This is free. Use it before it goes off.'],
    warm: ['You’ll like this.', 'I thought of you when I heard it.'],
    proud: ['Naturally I heard it first.', 'People tell {ship} things.'],
    wary: ['Lean in.', 'It didn’t come from me.'],
    cheerful: ['Oh, have I got one for you!', 'Wait till you hear this!'],
    formal: ['I can report the following.', 'This has been confirmed to me.'],
  },
  handover: {
    dry: ['Yours now. The clock’s running.', 'Sign there. Good. Go.'],
    warm: ['You’ve saved my name with that client. Thank you.', 'I’ll sleep tonight, thanks to you.'],
    proud: ['I don’t hand my work to just anyone. Remember that.', 'Fly it as I would have.'],
    wary: ['The seals are whole. You saw that they were whole.', 'Take it, and be quick about it.'],
    cheerful: ['You star! It’s coming over the pier right now!', 'Off my books and into your hold. Lovely!'],
    formal: ['The manifest is in order. I am obliged to you, Captain.', 'Signed over at this hour. You have my thanks.'],
  },
  yes: {
    dry: ['{share}. I’ll be at the berth when you go.', 'I’ve flown worse for less. {share}.'],
    warm: ['With you? Gladly. {share} keeps my crew happy.', '{share}, and I’ll bring the good coffee.'],
    proud: ['{share}. You are getting {ship}, after all.', 'You want it done properly, so you ask me. {share}.'],
    wary: ['{share}, on delivery. And I read the contract first.', 'All right. {share}. I fly on your left, where I can see you.'],
    cheerful: ['A convoy of our own? {share} and I’m in!', '{share}! When do we go?'],
    formal: ['{ship} is available. Our share is {share}.', 'We can offer our services for {share}, Captain.'],
  },
} satisfies Record<string, Lines>;

export type Topic = keyof typeof lines;

const troubles: Record<Trouble, readonly [string, ...string[]]> = {
  coil: ['Her drive coil is cracked. The yard says a week, the client says Tuesday. This can’t wait for me.', 'I heard the coil go on approach. She’s not flying till it’s changed, and this load is due.'],
  crew: ['Half my crew is down with dock fever. I won’t fly her short-handed, so somebody else must take this.', 'My pilot broke a wrist on a pod latch. We’re stuck here, and this is not.'],
  orders: ['New orders came in: a different hold, a different port. This one still has my name on it.', 'They’ve changed my run and left me holding this. Take it off me.'],
  racks: ['I’ve sold more rack than I have. Don’t laugh. These pods need another hold.', 'We loaded in the wrong order, and these don’t fit any more. They’d fit you.'],
  client: ['I called the client’s cousin a thief. It was the client. Best somebody else delivers this.', 'The last time I handed over there we disagreed about the word “fragile”. You take it.'],
};

/** Whose colours they fly, in a line. */
const colours: Record<Flag, readonly [string, ...string[]]> = {
  independent: ['Nobody’s flag. My own ship, my own debts, my own hours.', 'I fly for whoever pays on time. It’s a short list.'],
  'earth-accord': ['The Accord. Slow with the money, but it always comes, and nobody fires on the flag.', 'Accord service. More forms than fuel. You get used to it.'],
  'mars-commonwealth': ['The Commonwealth. My sister lives under one of those domes. I fly for the air she breathes.', 'Commonwealth service. The pay is thin. The people are not.'],
  selene: ['Selene Combine. They own the slip she was built on, and most of the coffee you’re drinking.', 'The Combine. They count every bolt, and then they buy you a new bolt.'],
  meridian: ['Meridian Lines. They run on time or they run you off the board.', 'Meridian. It’s all timetables. I like timetables.'],
  halden: ['Halden Ore. They dig, I carry, nobody smiles.', 'Halden. If it’s heavy and it’s from Vesta, it has been in my hold.'],
  occator: ['Occator Water. Ice out, everything else in. Nobody is ever sorry to see us.', 'The Water Company. We’re the reason your tank is full.'],
  ironvale: ['Ironvale Security. We charge by the day, and we count the nights.', 'Ironvale. If you never saw us out there, we did it right.'],
  ishtar: ['The Ishtar Co-operative. We voted on my route. I lost, and here I am.', 'The co-op. Everybody owns a share of her, and everybody has an opinion.'],
  jovian: ['The League. We come from Jupiter, and we are still warming up.', 'Jovian League. My vest is lead. It is the fashion at home.'],
  'titan-assembly': ['The Titan Assembly. At home I can fly with two paddles and my own arms. Here I need a ship.', 'Titan. It rains, we vote, we go home.'],
  longline: ['Longline. I left when my niece was born. She has a captain’s ticket now.', 'Longline Deep Space. Ask me something that takes a long time to answer.'],
  'far-wardens': ['The Far Wardens. Somebody has to change the lamps.', 'I keep a light, out where you would not think to look. I came for bulbs.'],
  freehold: ['The Freehold. We take ships apart. This one was too good, so I kept her.', 'Freehold. Nobody asks what she was called before.'],
};

const years = (n: number) => (n === 1 ? 'one year' : n + ' years');
const fill = (line: string, facts: Record<string, string | number>) => line
  .replace(/\{(\w+)\}/g, (_, key: string) => String(facts[key]))
  .replace(/(^|[.!?] )([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
const factsOf = (v: Visitor) => ({
  ship: v.ship, name: v.name, hull: visitorHulls[v.berth].hull, crew: v.crew, years: years(v.years), points: v.hull,
});

/** `round` keeps a line for a whole stay: the same question gets the same answer until they are back. */
export const loungeSay = (v: Visitor, topic: Topic, round: number, facts: Record<string, string | number> = {}) =>
  fill(pick(lines[topic][v.mood], v.id, topic, round), { ours: 'your ship', ...factsOf(v), ...facts });
export const troubleSay = (v: Visitor, trouble: Trouble, round: number) => pick(troubles[trouble], v.id, trouble, round);
export const flagSay = (v: Visitor) => pick(colours[v.flag], v.id, 'colours');
export const everyLine = { lines, troubles, colours };
