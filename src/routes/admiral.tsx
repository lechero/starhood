import { Title } from '@solidjs/meta';
import { FlightRoute } from '~/components/ship/FlightRoute';

export default function AdmiralPage() {
  return (
    <>
      <Title>Admiral · UES Aurora · Void Mogul</Title>
      <FlightRoute admiral />
    </>
  );
}
