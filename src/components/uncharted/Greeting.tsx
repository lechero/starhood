import { BrandLockup } from '~/components/ui/brand';
import { magpie } from '~/lib/uncharted/ship';
import './brand.css';
import './boarding.css';

export const pipPicture = '/uncharted/pip.webp';

/** The name of the game, Pip in a ring of light, and one line of welcome: aboard for a new captain, back for one with a saved game. */
export function Greeting(props: {
  /** Nobody sees it yet: the pictures that are on the screen go first. */
  later?: boolean;
}) {
  return (
    <>
      <BrandLockup />
      <span class="uc-boot-pip">
        <img
          src={pipPicture}
          alt=""
          width="96"
          height="96"
          fetchpriority={props.later ? 'low' : 'high'}
          loading={props.later ? 'lazy' : undefined}
        />
      </span>
      <strong>
        Welcome <span class="uc-boot-new">aboard</span>
        <span class="uc-boot-back">back</span>, Captain.
      </strong>
      <span class="uc-boot-news">{magpie.name}’s lights are coming on.</span>
    </>
  );
}
