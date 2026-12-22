import { Title } from '@solidjs/meta';
import { ShipDeck } from '~/components/ship/ShipDeck';
import '~/components/ship/admiral.css';

export default function AdmiralPage() {
  return (
    <>
      <Title>Admiral · UES Aurora · Starhood</Title>
      <ShipDeck unified admiral />
    </>
  );
}
