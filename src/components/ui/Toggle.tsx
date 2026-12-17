/** A labelled on/off switch. */
export function Toggle(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked ? 'true' : 'false'}
      class="group flex w-full items-center justify-between gap-3 rounded-sm py-1 text-xs text-muted hover:text-fg"
      onClick={() => props.onChange(!props.checked)}
    >
      <span>{props.label}</span>
      <span
        class={[
          'relative h-3.5 w-6 rounded-full transition-colors',
          { 'bg-fg': props.checked, 'bg-line-strong': !props.checked },
        ]}
      >
        <span
          class={[
            'absolute top-0.5 left-0.5 h-2.5 w-2.5 rounded-full transition-transform',
            { 'translate-x-2.5 bg-bg': props.checked, 'bg-muted': !props.checked },
          ]}
        />
      </span>
    </button>
  );
}
