import { Title } from '@solidjs/meta';
import { type RouteDefinition, type RouteProps } from '@solidjs/router';
import { httpStatus } from '@solidjs/web';
import { Show, createMemo } from 'solid-js';

import { SystemViewer } from '~/components/viewer/SystemViewer';
import { solView } from '~/data/sol';
import { getSystem } from '~/lib/catalog';
import { paths } from '~/router';

export const route = {
  preload: ({ params }) => void getSystem(params.id!),
} satisfies RouteDefinition;

/** Any system in the database, in the same viewer Sol uses. */
export default function SystemPage(props: RouteProps<'/systems/:id'>) {
  const system = createMemo(() => getSystem(props.params.id));
  const view = () => (props.params.id === 'sol' ? solView : undefined);

  return (
    <Show when={system()} fallback={<Missing id={props.params.id} />}>
      {(found) => (
        <>
          <Title>{`${found().name} · Void Mogul`}</Title>
          <SystemViewer system={found()} frameAu={view()?.frameAu} presets={view()?.presets} />
        </>
      )}
    </Show>
  );
}

function Missing(props: { id: string }) {
  httpStatus(404);
  return (
    <main class="grid min-h-dvh place-items-center px-6">
      <Title>Not found · Void Mogul</Title>
      <div class="text-center">
        <p class="tabular text-xs tracking-widest text-subtle uppercase">404</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight">No system called “{props.id}”</h1>
        <a href={paths.systems()} class="mt-6 inline-block text-accent hover:underline">
          Browse all systems
        </a>
      </div>
    </main>
  );
}
