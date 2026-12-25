import type { Body } from './body';

// Every people that has been sculpted. A body loads when somebody asks for it.
export const bodies = {
  'tns-human': () => import('../new-species/people/human').then((m) => m.human),
  'tns-gont': () => import('../new-species/people/gont').then((m) => m.gont),
  'tns-alumari': () => import('../new-species/people/alumari').then((m) => m.alumari),
  'tns-knuknu': () => import('../new-species/people/knuknu').then((m) => m.knuknu),
  'tns-uluna': () => import('../new-species/people/uluna').then((m) => m.uluna),
  'tns-urakari': () => import('../new-species/people/urakari').then((m) => m.urakari),
  'tns-iselin': () => import('../new-species/people/iselin').then((m) => m.iselin),
  'tns-junor': () => import('../new-species/people/junor').then((m) => m.junor),
  'tns-duii': () => import('../new-species/people/duii').then((m) => m.duii),
  'tns-malto-varaka': () => import('../new-species/people/malto-varaka').then((m) => m.maltoVaraka),
  'tns-mdkpnz': () => import('../new-species/people/mdkpnz').then((m) => m.mdkpnz),
  'tns-kinran': () => import('../new-species/people/kinran').then((m) => m.kinran),
  'tns-oan': () => import('../new-species/people/oan').then((m) => m.oan),
  'tns-dorin': () => import('../new-species/people/dorin').then((m) => m.dorin),
} satisfies Record<string, () => Promise<Body>>;
export type BodyId = keyof typeof bodies;
export const isSculpted = (id: string): id is BodyId => Object.hasOwn(bodies, id);
