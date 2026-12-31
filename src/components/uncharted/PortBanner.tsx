import { Glyph } from '~/components/ui/icons';
import { portPictures } from '~/lib/uncharted/pictures';
import { towns } from '~/lib/uncharted/towns';
import type { TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { Purse } from './Purse';
import './port-desk.css';

/** Both desks serve the whole station, including on the street and on the decks. */
export function PortBanner(props: {
  town: TownId;
  title: string;
  when: string;
  credits: number;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <header class="uc-port-banner">
      <img src={portPictures[props.town].small} alt="" />
      <div>
        <small><i class="uc-emblem" />{towns[props.town].name} · {props.when}</small>
        <h2>{props.title}</h2>
      </div>
      <b class="uc-banner-purse" title="Purse"><Icon name="purse" /> <Purse credits={props.credits} /></b>
      <button aria-label={props.closeLabel} onClick={() => props.onClose()}><Glyph name="close" size={20} /></button>
    </header>
  );
}
