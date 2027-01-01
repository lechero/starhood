import { engineOf, works } from './engine-room';
import { ANSWER_AFTER, build, COUPLING_HOURS, engineer, jobPace, openCoupling, workHold, workHours } from './engineering';
import { book, note } from './money';
import { HOUR, cr, daysOf, did, no, type Did, type Game, type HumPart } from './types';
import { say } from './words';
import { left, span } from './readings';

// The tale of the hum: what the engineer hears on the first long crossing,
// what is found in the port coupling, and what the captain does with it. It
// runs beside the chapters, so a captain who is past them, or who left the
// story, hears it all the same. Every part that asks something waits for an
// answer in Engineering, as long as it takes.

/** What the slips pay for the pictures, at once. */
export const SALE = 900;
/** What the other owners put together for whoever wrote it down. */
export const THANKS = 1_400;
/** Magpies that fly on that casting. */
const SISTERS = 41;

export type HumChoice = 'open' | 'later' | 'collar' | 'letter' | 'sell' | 'close';
export interface HumAsk {
  id: HumChoice;
  label: string;
  /** What it costs or brings, in a few words. */
  small?: string;
  /** Why it cannot be done now. */
  hold?: string;
}
export interface HumCard {
  part: HumPart;
  title: string;
  text: string;
  /** Who tells it. Nobody: then it is Pip. */
  who?: { id: string; name: string };
  /** The answers, the first of them the one that goes on with it. */
  asks: HumAsk[];
}

type Teller = 'mirela' | 'ingrid' | 'pip';
type Told = 'heard' | 'crack' | 'quiet' | 'open' | 'sold';
const titles: Record<Told, string> = {
  heard: 'A hum in the stern',
  crack: 'The casting',
  quiet: 'Quiet',
  open: 'Thirty-eight letters',
  sold: 'Improved',
};
// Mirela speaks for the ship, Ingrid of what she can reach, and Pip looks it up.
const tale: Record<Teller, Record<Told, string>> = {
  mirela: {
    heard:
      'Come aft a moment, Captain. Put your hand there, on the port coupling. She hums. One note, and she did not do that when we cast off.\n\nI built couplings like this one on the slips, and they do not hum. I want to open it and look. She flies on one bell meanwhile. She will not mind. I do.',
    crack:
      'A crack in the casting, as long as my thumb. She can carry it for years if nobody asks too much.\n\nI know this casting. I wrote it up on the slips four years ago, and they signed it out. The Godwit flew on one like it. One hard burn off Vesta, and her crew came home without her. That odd plate on our starboard wall is hers. I put it there, so that she would still be going somewhere.',
    quiet:
      'Your hand again, Captain. Nothing. She likes that, and she pulls better for it.\n\nForty-one Magpies fly on that casting, and nobody has told them. I have the crack in pictures, with the dates and the signatures. I can send it to every owner tonight. Or the slips will pay for the pictures and change the casting, and not say why. She is your ship, so it goes out under your name.',
    open:
      'Letters, Captain. Thirty-eight of the forty-one. Nineteen of them had the crack, and the Lapwing had it right through, a week before a hard burn.\n\nThey put some money together. It says: for the engineer who wrote it down. I have read that line a few times now. She should have something nice from it. So should supper.',
    sold:
      'The slips have changed the casting. New ships get a good one, and the notice says improved. It does not say from what.\n\nThe Lapwing found her crack by herself. Her crew brought her in on one bell, and it took them five weeks. It was your name and your decision, Captain. She flies well, and I have more to build.',
  },
  ingrid: {
    heard:
      'Hold this pipe a moment, Captain. You feel that? It’s the port coupling. It hums, and I can’t reach what does it from the outside.\n\nI fitted two dozen of those on the slips and none of them sang. I want it open. We fly on one bell until I’m done, and nobody will spill their tea.',
    crack:
      'A crack in the casting, as long as my thumb. It holds for years if nobody asks for a hard burn every week.\n\nMirela Castellan wrote this casting up on the slips four years ago, and they signed it out all the same. The Godwit flew on one like it. One hard burn off Vesta, and her crew came home without her. That odd plate on our starboard wall is hers. Castellan fitted it. I held the lamp.',
    quiet:
      'Hold the pipe again, Captain. Nothing. I can reach all the way round it now, and she pulls better too.\n\nForty-one Magpies fly on that casting, and nobody has told them. I have pictures, with the dates and the signatures. They can go to every owner tonight. Or the slips will pay for them and change the casting, and not say why. It goes out under your name, so you choose.',
    open:
      'Letters, Captain. Thirty-eight of the forty-one. Nineteen of them had the crack, and the Lapwing had it right through, a week before a hard burn.\n\nThey put some money together, for the engineer who wrote it down. That was Castellan, so I’ve written to her. She says to spend it on the ship, and to let me reach the good cupboard.',
    sold:
      'The slips have changed the casting. New ships get a good one, and the notice says improved. It doesn’t say from what.\n\nThe Lapwing found her crack by herself. Her crew brought her in on one bell, and it took them five weeks. It was your name and your decision, Captain. There’s plenty left here that I can reach.',
  },
  pip: {
    heard:
      'There’s a hum, Captain. It comes from the port coupling, it’s very nearly an A, and it wasn’t there when we cast off.\n\nThe manual says a coupling doesn’t hum. Nobody stands at Engineering to tell us more, so I suggest page 212 and the large wrench. I read, you turn. We can fly on one bell meanwhile.',
    crack:
      'It’s a crack in the casting, as long as your thumb. I’ve looked up the number.\n\nSomebody called M. Castellan reported this casting at the slips four years ago, and they signed it out. The Godwit flew on one like it. One hard burn off Vesta, and her crew came home without her. The odd plate on our starboard wall is off that ship. I had always wondered.',
    quiet:
      'Listen, Captain. Nothing. I played the old note back to compare, and I’m sorry about that.\n\nForty-one Magpies fly on that casting, and nobody has told them. We have pictures, dates and signatures. I can send them to every owner tonight. Or the slips will pay for them and change the casting, and not say why. It goes out under your name, so this one isn’t mine to choose.',
    open:
      'Thirty-eight letters out of forty-one, Captain. I’ve sorted them. Nineteen had the crack, and the Lapwing had it right through, a week before a hard burn.\n\nThey put some money together, for the engineer who wrote it down. I’ve told M. Castellan. The answer was to spend it on the ship and to hire somebody who can hold a wrench.',
    sold:
      'The slips have changed the casting. New ships get a good one, and the notice says improved. It doesn’t say from what.\n\nThe Lapwing found her crack by herself. Her crew brought her in on one bell, and it took them five weeks. I’ve filed it under decisions, Captain. I don’t have a better drawer.',
  },
};
/** Every line of it, for a read-through. */
export const humLines = tale;

const teller = (game: Game): Teller => {
  const id = engineer(game)?.id;
  return id === 'mirela-castellan' ? 'mirela' : id === 'ingrid-mwangi' ? 'ingrid' : 'pip';
};
/** The part of the tale that asks something now, read or not. */
export function humCard(game: Game): HumCard | undefined {
  const hum = game.engineering?.hum;
  if (!hum) return;
  const told: Told | undefined = hum.part === 'answer' ? (hum.way === 'sold' ? 'sold' : 'open') : hum.part === 'heard' || hum.part === 'crack' || hum.part === 'quiet' ? hum.part : undefined;
  // With the collar on the bench there is nothing more to ask.
  if (!told || (told === 'crack' && game.engineering?.job?.of === 'collar')) return;
  const voice = teller(game), mate = engineer(game), later: HumAsk = { id: 'later', label: 'Later' };
  const asks: Record<Told, HumAsk[]> = {
    heard: [{ id: 'open', label: 'Open the coupling', small: span(COUPLING_HOURS * jobPace(game) * HOUR), hold: game.engineering?.job && 'A job is in hand already.' }, later],
    crack: [{ id: 'collar', label: 'Make a collar for it', small: works.collar.metal + ' kg of metal, ' + left(workHours(game, 'collar') * HOUR), hold: workHold(game, 'collar') }, { ...later, label: 'Put it on the list' }],
    quiet: [{ id: 'letter', label: 'Send it to every owner' }, { id: 'sell', label: 'Sell it to the slips', small: cr(SALE) }],
    open: [{ id: 'close', label: 'Well earned', small: '+' + cr(THANKS) }],
    sold: [{ id: 'close', label: 'Carry on' }],
  };
  return { part: hum.part, title: titles[told], text: tale[voice][told], who: voice === 'pip' ? undefined : mate, asks: asks[told] };
}
/** Something new to hear: the card opens by itself, once. */
export const humNews = (game: Game) => (game.engineering?.hum?.read ? undefined : humCard(game));
/** One line for what the tale waits for, or nothing when there is nothing to do. */
export function humState(game: Game): string | undefined {
  const hum = game.engineering?.hum;
  if (hum?.part === 'sent') {
    const left = Math.max(1, Math.ceil(ANSWER_AFTER - (game.at - hum.at) / 86_400));
    return hum.way === 'sold' ? 'The pictures are at the slips. They say a notice takes ' + daysOf(left) + '.' : 'The report is on its way to ' + SISTERS + ' ships. The far ones need ' + daysOf(left) + ' to answer.';
  }
}

const turn = (game: Game, hum: NonNullable<ReturnType<typeof engineOf>['hum']>): Game => ({ ...game, engineering: { ...engineOf(game), hum } });
/** The captain heard it. What it asks waits in Engineering. */
export const heardHum = (game: Game): Game => (humNews(game) ? turn(game, { ...game.engineering!.hum!, read: true }) : game);
/** The captain answers. */
export function answerHum(game: Game, choice: HumChoice): Did {
  const hum = game.engineering?.hum, card = humCard(game);
  if (!hum || !card?.asks.some((ask) => ask.id === choice)) return no('Nothing waits for an answer.');
  const read = turn(game, { ...hum, read: true });
  if (choice === 'later') return did(read);
  if (choice === 'open') return openCoupling(read);
  if (choice === 'collar') return build(read, 'collar');
  if (choice === 'letter')
    return did(note(turn(game, { part: 'sent', at: game.at, way: 'open', read: true }), 'The report on the coupling went out to ' + SISTERS + ' Magpies, under your name.'), 'Sent. Now we wait for the slow ones.');
  if (choice === 'sell')
    return did(note(turn(book(game, 'Papers', say.booking('castingSold'), SALE), { part: 'sent', at: game.at, way: 'sold', read: true }), 'The slips have the pictures of the coupling, and asked for no copies.'), cr(SALE) + ' from the slips.');
  const told = turn(game, { ...hum, part: 'told', read: true });
  return did(hum.way === 'sold' ? told : book(told, 'Papers', say.booking('castingThanks'), THANKS), hum.way === 'sold' ? undefined : cr(THANKS) + ' from the other owners.');
}
