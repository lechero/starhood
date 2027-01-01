import { Title } from '@solidjs/meta';
import type { RouteDefinition } from '@solidjs/router';
import { httpStatus } from '@solidjs/web';

import { paths } from '../router';

// The catch-all route. httpStatus() sets the response status during SSR.
export const route = {
  preload: () => httpStatus(404),
} satisfies RouteDefinition;

export default function NotFound() {
  return (
    <main class="sh-lost grid min-h-dvh place-items-center px-6">
      <Title>Not found · Void Mogul</Title>
      <div class="text-center">
        <p class="tabular text-xs tracking-widest text-subtle uppercase">404</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight">Nothing at these coordinates</h1>
        <a href={paths()} class="mt-6 inline-block text-accent hover:underline">
          Back to Void Mogul
        </a>
      </div>
    </main>
  );
}
