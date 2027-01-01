import { pageAbout } from '~/lib/uncharted/company-views';
import type { Game } from '~/lib/uncharted/types';
import type { Ui } from './play';

/** Open what an alert or a line of news is about, on its own page. The page reads the aim, opens that card and goes to it. */
export function openAbout(ui: Pick<Ui, 'turnPage' | 'setAim'>, game: Pick<Game, 'oldShips' | 'deeds'>, about?: string) {
  ui.turnPage(pageAbout(game, about));
  ui.setAim(about);
}
