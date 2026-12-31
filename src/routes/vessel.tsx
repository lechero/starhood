import { Title } from '@solidjs/meta';
import { ShipDeck } from '~/components/ship/ShipDeck';
import { desks } from '~/components/ship/desks';
import { FleetDesks } from '~/components/ship/later-desks';

export default function VesselPage() {
  return (
    <>
      <Title>Vessel · UES Aurora · Void Mogul</Title>
      <FleetDesks value={desks}>
        <ShipDeck unified />
      </FleetDesks>
    </>
  );
}
