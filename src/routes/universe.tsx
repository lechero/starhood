import { Title } from '@solidjs/meta';

import { SystemViewer } from '~/components/viewer/SystemViewer';
import { sol, solView } from '~/data/sol';

// Sol is bundled, so Explorer starts without waiting on a request.
export default function Universe() {
  return (
    <>
      <Title>Sol · Void Mogul</Title>
      <SystemViewer system={sol} frameAu={solView.frameAu} presets={solView.presets} />
    </>
  );
}
