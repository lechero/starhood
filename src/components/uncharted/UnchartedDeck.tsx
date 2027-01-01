import type { CourseReviewProps, DeckFrame } from '~/components/ship/deck-frame';
import { ShipDeck } from '~/components/ship/ShipDeck';
import { unchartedProfile } from '~/lib/uncharted/profile';
import { Boarding } from './Boarding';
import { Boards, Dock } from './Frame';
import { CoursePicker } from './CoursePicker';
import { CourseReview } from './CourseReview';
import { HelmApproach } from './HelmApproach';
import { createUi } from './play';
import './brand.css';
import './deck-fit.css';
import './chart-view.css';
import './speed-fan.css';

// The Uncharted page: the Admiral deck flying another ship, with her own
// save, her own dock and boards, and a game of trade and claims on top.
export function UnchartedDeck() {
  const ui = createUi();
  const frame = (props: { deck: DeckFrame }) => <Dock deck={props.deck} ui={ui} />;
  const boards = (props: { deck: DeckFrame }) => <Boards deck={props.deck} ui={ui} />;
  const review = (props: CourseReviewProps) => <CourseReview {...props} ui={ui} />;
  // Her own hull, loaded with the view that draws it.
  const hull = () => import('~/engine/uncharted/windfall').then((model) => model.windfallHull);
  return <ShipDeck unified admiral panelLayout="overlay" profile={unchartedProfile} frame={frame} review={review} picker={CoursePicker} approach={HelmApproach}
    boards={boards} frameBoard={ui.watching() ? undefined : ui.board()} hull={hull} opening={Boarding} />;
}
