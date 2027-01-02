import { officers, people, stationNames } from './crew';
import { keepers, type KeeperId } from './towns';

// The portraits of /uncharted: one row for everybody who has a face. The
// pictures are files in `public/uncharted/people`, painted to
// match the standing figures. The 3D studies remain a separate reference.
// This file is words only, so the page can read it without loading any of that.
//
// Everybody here is our own: no row is drawn after a real person or after
// anybody from another work.

/** The ship’s advisor has a transparent bust, separate from the human crew. */
export const pipPortrait = '/uncharted/pip.webp';

/** Somebody aboard without the ground behind them, to stand in front of a room: 512 × 640, and 240 × 300 for the ring. */
export const cutOut = (id: string, small = false) => id === 'pip' ? pipPortrait : '/uncharted/crew/' + id + (small ? '-small' : '') + '.webp';

export interface Face {
  /** The large picture, 512 × 640. */
  file: string;
  /** Large enough for a card on a phone, 400 × 500. The officers have one: they are the first thing a new captain sees. */
  card?: string;
  /** The small round one, 96 × 96, clear outside the circle. */
  round: string;
  /** Names the person and the role, and says what the picture shows. */
  alt: string;
  /** One line for whoever draws them again: age, build, hair, what they wear, one thing they carry. */
  brief: string;
}

/** The keepers ashore and the two clerks, by the ids of `keepers`. */
const ashore: Record<KeeperId, string> = {
  'odile-brandt': 'Late fifties, slight. Silver hair pinned up. Harbour blue with gold piping and shoulder boards. A pier headset.',
  'tin-aguiar': 'Early forties, stocky. Black curls and a heavy moustache. White shirt under a blue apron. A bar towel over one shoulder.',
  'halvard-nkemelu': 'Late forties, broad. Shaved head and a short grizzled beard. Yard coverall with an orange yoke. Ear defenders round the neck.',
  'petra-ilves': 'Mid forties, sturdy. Blonde bob with a fringe. Selene silver tunic with a charcoal collar. A tally counter on a cord.',
  'babajide-stroud': 'Early fifties, heavy. Cropped grey hair and a goatee. Cook’s whites and cap under a charcoal apron. A tasting spoon in the pocket.',
  'iris-kowalczyk': 'Late thirties, wiry. Short auburn hair. Charcoal coverall with a silver yoke. Welding goggles pushed up on the forehead.',
  'lucan-mbeki': 'Mid sixties, lean. Cropped white hair and a white moustache. Rust harbour coat with a bar of ribbons. A chronometer on a chain.',
  'rosalind-achterberg': 'Mid forties, solid. Dark wavy hair. Waistcoat over a cream shirt, a green neckerchief and hoop earrings. A pencil behind the ear.',
  'emeka-solheim': 'Mid thirties, big shoulders. Locs tied back and a short black beard. Rust coverall. A respirator hanging at the chest.',
  'yusra-halloran': 'Late thirties, medium build. A coral headscarf. Teal jacket with the yellow line down the front. The cage key on a cord.',
  'old-benedikt': 'Mid seventies, small. A long white beard under a yellow knit cap. Roll-neck jumper and a dark teal apron. A ladle.',
  'anselm-rao': 'Mid fifties, slight. A greying side parting. Dark registrar’s coat with teal lapels. Half-moon glasses on a cord and the office seal on a ribbon.',
  'zdenka-aurelio': 'About fifty, lean and weathered. Short pale hair under a peaked cap. Saffron jacket. A red neckerchief.',
  'coralie-nwosu': 'Early thirties, medium build. A round afro and hoop earrings. Terracotta top under an undyed apron. A tasting spoon in the pocket.',
  'tavish-oduya': 'Late fifties, solid. Bald crown, grey at the sides and a full white beard. Brown coat over an undyed shirt. A ledger in the pocket.',
  'ragna-whitlow': 'Late forties, slight and very pale. A black bob. Slate coat with a high collar and orange shoulder boards. A headset.',
  'cormac-adeyemi': 'Mid forties, broad. Black quiff and stubble. Slate shirt with an orange yoke under a leather apron. Dark goggles pushed up.',
  'philippa-renko': 'About sixty, stout. Grey hair in a bun. Pale shirt under an orange apron, half-moon glasses on a cord. A towel over one shoulder.',
  'ottoline-greaves': 'Early forties, medium build. Black hair pinned up. Ochre company jacket with dark boards and glasses. A badge on a lanyard.',
  'dragan-moyo': 'Late forties, very big. Cropped hair, a full black beard and an ochre headband. Cook’s whites with two rows of buttons. A ladle.',
  'leopold-asante': 'Early fifties, slim. White curls and a white goatee. Dark brown coat with ochre lapels and round glasses. The registry seal on a ribbon.',
  'bronagh-idowu': 'Mid forties, sturdy. Long auburn locs. Steel-grey jacket with ochre piping and boards. A tally counter on a cord.',
  'hesper-vallance': 'Early sixties, thin. White hair under a grey watch cap. Padded dark coat with a high collar and half-moon glasses. A loupe on a cord.',
  'little-anatol': 'Late thirties, two metres tall and wide to match. Ginger mop and a short beard. Grey roll-neck under an ochre apron. A towel over one shoulder.',
  'ysolde-ferreira': 'Early forties, tough. Cropped silver hair and hoop earrings. Black leather jacket with a red collar. The berth key on a cord.',
  'quillon-mbatha': 'Mid thirties, slim. Shaved head and gold earrings. Plum coat with two rows of gold buttons over a pale shirt. A watch on a chain.',
  'nan-kettleby': 'Mid fifties, stout. Red hair pinned up and hoop earrings. Dark green top under a black apron. A towel over one shoulder.',
  'ephraim-dunmore': 'Late sixties, gaunt. Thin grey hair tied back and a grey goatee. Worn dark coat and an olive scarf. A seal on a red ribbon.',
  'solveig-marchbank': 'Early fifties, upright. Copper hair going grey, pinned up. Dark red League tunic with gold piping and shoulder boards. A headset.',
  'ansgar-quaye': 'Late fifties, broad. Shaved head and a white beard. Ice-blue coverall. Ear defenders round the neck.',
  'bettina-osei': 'Late forties, stout. Brown hair in a bun. Pale shirt under a dark red apron, half-moon glasses on a cord. A towel over one shoulder.',
  'ebbe-haugland': 'About sixty, tall and thin. Grey hair tied back and a grey goatee. Worn yellow oilskin coat and an olive scarf. A ferry medal.',
  'marisol-ekwueme': 'Late thirties, medium build. Dark red curls and hoop earrings. Amber waistcoat over a cream shirt, a red neckerchief. A pencil behind the ear.',
  'fenwick-sorley': 'Early seventies, weathered. A long white beard under a blue knit cap. Blue jumper under an oilcloth apron. A ladle.',
  'ulrike-penhallow': 'Mid fifties, slim. A steel-grey bob with a fringe. Teal Longline tunic with a dark collar. A counter on a cord.',
  'domingo-stensrud': 'Mid forties, round. Cropped hair, a black beard and a teal headband. Cook’s whites with two rows of buttons. A ladle.',
  'kazimir-oduwole': 'Late sixties, straight as a mast. White hair and a white moustache. Dark blue captain’s coat with faded gold. A pocket watch.',
  'inga-batbayar': 'Early thirties, wiry. Chestnut hair in a knot, and glasses. Blue jacket with too many pockets. A badge on a lanyard.',
  'celestine-mwale': 'About forty, tall. A round copper afro and hoop earrings. Violet top under an undyed apron. A long spoon in the pocket.',
  'hedda-torvik': 'Early sixties, slight. White hair under a dark red knit cap. Undyed padded coat and half-moon glasses. A small lens on a cord.',
  'barnaby-adisa': 'Late forties, large and mild. Brown hair and a short brown beard. Brown roll-neck under a green apron. A towel over one shoulder.',
  broker: 'Mid thirties, neat. A dark side parting. Exchange grey jacket over a white shirt, glasses and three pens. A green eyeshade.',
  agent: 'Late twenties, slight. A long black braid over one shoulder. Shipping-office blue blazer over a white shirt. A badge on a lanyard.',
};

/** The four officers and the people looking for a berth, by the ids of `people`. */
const aboard: Record<string, string> = {
  'junia-vale': 'Early thirties, slim. Brown hair in a ponytail. An old brown flight jacket with the collar up. Shades pushed up on the head.',
  'dov-marchetti': 'Mid forties, thickset. Stubble under a grey watch cap. Padded gunner’s vest over an olive shirt. Ear plugs on an orange cord.',
  'sefa-lindqvist': 'Early forties, broad. Black hair in a top knot. Green waistcoat with gold edging over a cream shirt. A stylus behind the ear.',
  'mirela-castellan': 'Mid thirties, compact. Black curls under a red bandana. Grey coverall. A tool strap across the chest with a wrench.',
  'caspian-oyelaran': 'Mid twenties, tall and slim. A high-top fade. Crisp navy academy jacket with white piping. A red manual in the breast pocket.',
  'marguerite-zeller': 'Late forties, medium build. Chestnut hair pinned up. Cream liner jacket with gold buttons and a gold pin. A plum scarf.',
  'tobias-renkema': 'Early fifties, lean. Cropped grey hair and grey side whiskers. An old navy coat with the collar up. A bar of ribbons.',
  'ingrid-mwangi': 'About forty, strong. Cropped black hair. Hi-vis vest over a grey coverall. Blue ear defenders round the neck.',
  'pavo-lindahl': 'Late twenties, lanky. Sandy mop and stubble. Pale flight suit with a blue patch. A metal neck ring for a helmet.',
  'noor-aldaine': 'Early twenties, slight. Long straight black hair. Mustard knitted top and round glasses. A stylus behind the ear.',
  'greta-okonkwo': 'About thirty, athletic. Cornrows. Rust navy jacket with dark boards. Dog tags on a chain.',
  'silas-varga': 'Late fifties, heavy. Grey hair. Quilted green vest over a tan shirt. A flat cap.',
  'amara-dufresne': 'Mid thirties, full-figured. A bright orange head wrap. Plum smock with a gold neckline. Gold hoop earrings.',
  'jorun-keita': 'Early thirties, wiry. Short locs. Padded blue jacket with the collar up. A headlamp on a yellow band.',
  'tamsin-bell': 'Mid forties, medium build. Wavy ginger hair going grey. Olive surveyor’s jacket and a chart tube on the back. A loupe on a cord.',
  'ezekiel-moto': 'About sixty, small. A grey goatee under a soft leather flight cap. Grey shirt. A red scarf.',
};

const folder = '/uncharted/people/';
const row = (id: string, name: string, role: string, brief: string): [string, Face] => [
  id,
  {
    file: folder + id + '.webp',
    round: folder + id + '-small.webp',
    ...(officers.some((o) => o.id === id) && { card: folder + id + '-card.webp' }),
    // "The broker" already says the role.
    alt: (name.toLowerCase().includes(role.toLowerCase()) ? name : name + ', ' + role.toLowerCase()) + '. ' + brief,
    brief,
  },
];

/** Everybody with a portrait, by the id the game uses for them. */
export const faces: Record<string, Face> = Object.fromEntries([
  ...Object.values(keepers).map((k) => row(k.id, k.name, k.role, ashore[k.id])),
  ...Object.values(people)
    .filter((p) => aboard[p.id] !== undefined)
    .map((p) => row(p.id, p.name, stationNames[p.station], aboard[p.id])),
]);
