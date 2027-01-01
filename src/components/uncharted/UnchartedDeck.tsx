import { onSettled } from 'solid-js';
import type { CourseReviewProps, DeckFrame } from '~/components/ship/deck-frame';
import { ShipDeck } from '~/components/ship/ShipDeck';
import { unchartedProfile } from '~/lib/uncharted/profile';
import { Boarding } from './Boarding';
import { Boards, Dock } from './Frame';
import { CoursePicker } from './CoursePicker';
import { CourseReview } from './CourseReview';
import { HelmApproach } from './HelmApproach';
import { mindPictures } from './picture-care';
import { createUi } from './play';
import './motion.css';
import './brand.css';
import './deck-fit.css';
import './chart-bar.css';
import './chart-view.css';
import './speed-fan.css';

// The Uncharted page: the Admiral deck flying another ship, with her own
// save, her own dock and boards, and a game of trade and claims on top.
export function UnchartedDeck() {
  const ui = createUi();
  onSettled(() => mindPictures());
  const frame = (props: { deck: DeckFrame }) => <Dock deck={props.deck} ui={ui} />;
  const boards = (props: { deck: DeckFrame }) => <Boards deck={props.deck} ui={ui} />;
  const review = (props: CourseReviewProps) => <CourseReview {...props} ui={ui} />;
  // Her own hull, loaded with the view that draws it.
  const hull = () => import('~/engine/uncharted/windfall').then((model) => model.windfallHull);
  return <ShipDeck unified admiral panelLayout="overlay" profile={unchartedProfile} frame={frame} review={review} picker={CoursePicker} approach={HelmApproach}
    viewDesk={{
      get menu() { return ui.prefs().menu; },
      get off() { return ui.prefs().off; },
      start: ui.chosen, more: () => ui.setBoard('settings'),
      keep: (layer, on) => ui.keep({ off: on ? ui.chosen().off.filter((key) => key !== layer) : [...ui.chosen().off, layer] }),
    }}
    boards={boards} frameBoard={ui.watching() ? undefined : ui.board()} hull={hull} opening={Boarding} />;
}
