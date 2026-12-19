import { For } from 'solid-js';

/** A two-to-four way choice, styled as one control. Behaves as a radio group. */
export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={props.label} class="flex rounded-md bg-raised p-0.5">
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            role="radio"
            aria-checked={props.value === option.value ? 'true' : 'false'}
            class={[
              'flex-1 rounded-sm px-2.5 py-1 text-xs whitespace-nowrap transition-colors pointer-coarse:min-h-10 pointer-coarse:text-[13px]',
              {
                'bg-hover text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]': props.value === option.value,
                'text-muted hover:text-fg': props.value !== option.value,
              },
            ]}
            onClick={() => props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}
