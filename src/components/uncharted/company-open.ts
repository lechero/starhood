import { pageAbout, type CompanyPageId } from '~/lib/uncharted/company-views';
import { cometMarks } from '~/lib/uncharted/far-ground';
import type { Game } from '~/lib/uncharted/types';
import type { Ui } from './play';

/** Open a page of the company's desk from anywhere else, at the ship or the base that is meant. */
export function openAt(ui: Pick<Ui, 'setBoard' | 'setAim'>, page: CompanyPageId, about?: string) {
  ui.setBoard(page);
  ui.setAim(about);
}
/** A comet has no page at the desk. It is in the Belt view, as long as anybody can see it. */
export const isFalling = (game: Game, about: string) => cometMarks(game).some((c) => c.id === about);
/** A drill that wants a word has a desk of its own. */
const drillOn = (about?: string) => (about?.startsWith('drill/') ? about.slice('drill/'.length) : undefined);
/** Whether there is anything to open for a line of news. */
export const leads = (game: Game, about: string) => !!drillOn(about) || isFalling(game, about) || pageAbout(game, about) !== 'company';
/** Open what Pip means: the page he names, or the comet whose gang calls. */
export const openStep = (ui: Parameters<typeof openAbout>[0], game: Game, { page, about }: { page: CompanyPageId; about?: string }) => (about && isFalling(game, about) ? openAbout(ui, game, about) : openAt(ui, page, about));
/** Open what an alert or a line of news is about, on its own page. The page reads the aim, opens that card and goes to it. */
export function openAbout(ui: Pick<Ui, 'turnPage' | 'setAim' | 'setBoard' | 'showBelt' | 'setDrill'>, game: Game, about?: string) {
  if (drillOn(about)) return void ui.setDrill(drillOn(about));
  if (about && isFalling(game, about)) {
    ui.setBoard(undefined);
    ui.showBelt(about);
    return;
  }
  ui.turnPage(pageAbout(game, about));
  ui.setAim(about);
}
