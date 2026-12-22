import { Title } from '@solidjs/meta';
import { ShipDeck } from '~/components/ship/ShipDeck';

export default function VesselPage() {
  return (
    <>
      <Title>Vessel · UES Aurora · Starhood</Title>
      <ShipDeck unified />
    </>
  );
}
