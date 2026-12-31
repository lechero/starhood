import { Title } from '@solidjs/meta';
import { UnchartedDeck } from '~/components/uncharted/UnchartedDeck';
import { magpie } from '~/lib/uncharted/ship';

export default function UnchartedPage() {
  return (
    <>
      <Title>{`Uncharted · ${magpie.name} · Void Mogul`}</Title>
      <UnchartedDeck />
    </>
  );
}
