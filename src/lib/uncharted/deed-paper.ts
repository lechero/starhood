import { siteOf, type Site } from './claims';
import { circle, line, path, shape, text, type Drawing, type Part } from './drawing';
import { goodsNames } from './goods';
import { magpie } from './ship';
import { nearName, regions, rockOf } from './rocks';
import { whereWords } from './moon-look';
import { moonSite } from './moon-sites';
import { moons } from './moons';
import { keepers, townOn, type KeeperId } from './towns';
import { cr, type Deed, type Game } from './types';
import { datedAt, inDay } from './readings';

// A deed of claim as a card, 640 by 400: one drawing for every site, filled
// from the deed in the save. Three looks: held, empty (a stamp set aslant in the head) and
// handed back (a corner cut off and punched). Every figure on it is the figure
// in the save. The true reserve is not on it: nobody knows that but the ground.

export const DEED_WIDTH = 640;
export const DEED_HEIGHT = 400;
export type DeedLook = 'held' | 'empty' | 'back';
/** A deed that was handed back: what the office paid for it and when. The save keeps no such deed. */
export interface HandedBack {
  deed: Deed;
  paid: number;
  at: number;
}
/** What is written on a deed, as the save has it. */
export interface DeedFacts {
  look: DeedLook;
  site: Site;
  where: string;
  ore: string;
  listed: [number, number];
  assay?: [number, number];
  price: number;
  /** The date it was bought, with its year. */
  bought: string;
  taken: number;
  holder: string;
  back?: { paid: number; date: string };
}
type DeedGame = Pick<Game, 'name' | 'assays' | 'epoch' | 'at'>;

const degrees = (v: number, plus: string, minus: string) => Math.abs(v).toFixed(1) + '° ' + (v < 0 ? minus : plus);
/** Where a site lies, in the words of its ring. */
export function whereOf(s: Site): string {
  // A rock she found lies in a region with a name.
  const rock = rockOf(s.id);
  if (rock && regions[rock.region].sign) return regions[rock.region].name + ' · by ' + nearName(s.near);
  if (rock) return regions[rock.region].name + ' · ' + regions[rock.region].far.toLocaleString('en-US') + ' km out';
  const moon = moonSite(s.id);
  if (moon) return moons[moon.moon].name + ' · ' + whereWords(moon);
  if (s.ring === 'ground') return 'Ceres ground · ' + degrees(s.at[0], 'N', 'S') + ' ' + s.at[1].toFixed(1) + '° E';
  if (s.ring === 'drift') return 'Ceres drift · ' + Math.round(s.at[1] * 1000) + ' km out';
  return 'Deep belt · beside ' + nearName(s.near);
}
/** The harbour master who keeps the cabinet of a moon signs with a letter and a name. */
const signed = (id: KeeperId) => keepers[id].name.replace(/^(\w)\w* /, '$1. ');
const pods = ([low, high]: [number, number]) => low + ' to ' + high + ' pods';
// The stamp is set a little aslant, as a hand sets it.
const TILT = -7;
function aslant(cx: number, cy: number, w: number, h: number, k: string) {
  const a = (TILT * Math.PI) / 180;
  const corner = (x: number, y: number): [number, number] => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  return shape([corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)], k);
}

export function deedFacts(game: DeedGame, deed: Deed, back?: Omit<HandedBack, 'deed'>): DeedFacts {
  const site = siteOf(deed.site)!;
  const assay = game.assays[deed.site];
  return {
    look: back ? 'back' : deed.state === 'empty' ? 'empty' : 'held',
    site,
    where: whereOf(site),
    ore: goodsNames[site.ore],
    listed: site.reserve,
    assay: assay ? [assay.low, assay.high] : undefined,
    price: deed.price,
    bought: datedAt(game, deed.at ?? inDay(deed.day, game.at)),
    taken: deed.taken,
    holder: game.name,
    back: back ? { paid: back.paid, date: datedAt(game, back.at) } : undefined,
  };
}

/** The deed in words, for a screen reader. */
export const deedWords = (f: DeedFacts) =>
  f.where + '. ' + f.ore + ', grade ' + f.site.grade + '. Reserve ' + (rockOf(f.site.id) ? 'by its size ' : 'as listed ') + pods(f.listed) + '. ' +
  (f.assay ? 'Assay ' + pods(f.assay) + '. ' : 'No assay made. ') +
  'Paid ' + cr(f.price) + ' on ' + f.bought + '. ' + f.taken + ' pods taken out. ' +
  (f.back ? 'Handed back on ' + f.back.date + ' for ' + cr(f.back.paid) + '.' : 'Held by ' + f.holder + '.');

export function deedPaper(game: DeedGame, deed: Deed, back?: Omit<HandedBack, 'deed'>): Drawing {
  const f = deedFacts(game, deed, back);
  // The sheet: whole, or with its top right corner cut off and a hole punched beside the cut.
  const sheet =
    f.look === 'back'
      ? 'M14 4H556L636 84V386a10 10 0 0 1-10 10H14a10 10 0 0 1-10-10V14a10 10 0 0 1 10-10ZM531 42a11 11 0 1 0-22 0a11 11 0 1 0 22 0Z'
      : 'M14 4H626a10 10 0 0 1 10 10V386a10 10 0 0 1-10 10H14a10 10 0 0 1-10-10V14a10 10 0 0 1 10-10Z';
  const field = (x: number, y: number, label: string, value: string) => [text(x, y, label, 'label'), text(x, y + 27, value, 'value')];
  const paper: Part = {
    id: 'deed-' + f.site.id,
    k: 'deed-sheet',
    state: f.look,
    name: 'Deed of claim: ' + f.site.name,
    line: deedWords(f),
    marks: [
      path(sheet, 'sheet'),
      text(28, 48, 'DEED OF CLAIM', 'head'),
      text(28, 74, moonSite(f.site.id) ? townOn(f.site.near)!.name + ' · Ground office' : 'Occator Exchange · Claims office', 'office'),
      line(28, 88, f.look === 'back' ? 600 : 612, 88, 'rule'),
      text(28, 128, f.site.name, 'site'),
      text(28, 156, f.where, 'office'),
      // The grade, as the office seals it.
      circle(576, 138, 34, 'seal'),
      circle(576, 138, 28, 'seal thin'),
      text(576, 153, f.site.grade, 'grade', 'middle'),
      ...field(28, 190, 'Ore · grade ' + f.site.grade, f.ore),
      ...field(336, 190, rockOf(f.site.id) ? 'Reserve, by its size' : 'Reserve as listed', pods(f.listed)),
      ...field(28, 252, 'Paid', cr(f.price)),
      ...field(336, 252, 'Assay', f.assay ? pods(f.assay) : 'None made'),
      ...field(28, 314, 'Bought', f.bought),
      ...field(336, 314, 'Taken out', f.taken + (f.taken === 1 ? ' pod' : ' pods')),
      line(28, 356, 612, 356, 'rule thin'),
      text(28, 381, f.back ? 'Handed back on ' + f.back.date + ' for ' + cr(f.back.paid) : 'Held by ' + f.holder + ' · ' + magpie.registry, 'foot'),
      text(612, 381, moonSite(f.site.id) ? signed(townOn(f.site.near)!.keepers.claims!) + ', Harbour' : 'A. Rao, Registrar', 'foot', 'end'),
    ],
  };
  const parts = [paper];
  if (f.look === 'empty')
    parts.push({
      id: 'deed-' + f.site.id + '-stamp',
      k: 'deed-stamp',
      name: 'Stamp: worked out',
      line: 'Nothing is left in the ground. Handing the deed back is free.',
      marks: [aslant(487, 48, 250, 56, 'stamp'), aslant(487, 48, 238, 44, 'stamp thin'), text(487, 60, 'WORKED OUT', 'stamped', 'middle', TILT)],
    });
  if (f.look === 'back')
    parts.push({
      id: 'deed-' + f.site.id + '-punch',
      k: 'deed-punch',
      name: 'Punched corner: handed back',
      line: 'The office took the deed back and cut its corner. It gives no right to the site any more.',
      marks: [line(556, 4, 636, 84, 'cut'), circle(520, 42, 11, 'cut')],
    });
  return {
    k: 'pp-deed',
    w: DEED_WIDTH,
    h: DEED_HEIGHT,
    name: 'Deed of claim: ' + f.site.name + (f.look === 'empty' ? ', worked out' : f.look === 'back' ? ', handed back' : ''),
    parts,
  };
}
