import { pageAbout, type CompanyPageId } from '~/lib/uncharted/company-views';
import type { Game } from '~/lib/uncharted/types';
import type { Ui } from './play';

/** Open a page of the company's desk from anywhere else, at the ship or the base that is meant. */
export function openAt(ui: Pick<Ui, 'setBoard' | 'setAim'>, page: CompanyPageId, about?: string) {
  ui.setBoard(page);
  ui.setAim(about);
}
/** Open what an alert or a line of news is about, on its own page. The page reads the aim, opens that card and goes to it. */
export function openAbout(ui: Pick<Ui, 'turnPage' | 'setAim'>, game: Pick<Game, 'oldShips' | 'deeds'>, about?: string) {
  ui.turnPage(pageAbout(game, about));
  ui.setAim(about);
}
