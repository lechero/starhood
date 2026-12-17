import { Title } from '@solidjs/meta';

import { SystemViewer } from '~/components/viewer/SystemViewer';
import { sol, solView } from '~/data/sol';

// Sol is bundled, so the home view starts without waiting on a request.
export default function Home() {
  return (
    <>
      <Title>Sol · Starhood</Title>
      <SystemViewer system={sol} frameAu={solView.frameAu} presets={solView.presets} />
    </>
  );
}
