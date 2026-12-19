/** A labelled on/off switch. On touch screens the row and switch grow to finger size. */
export function Toggle(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked ? 'true' : 'false'}
      class="group flex w-full items-center justify-between gap-3 rounded-sm py-1 text-left text-xs text-muted hover:text-fg pointer-coarse:min-h-11 pointer-coarse:text-sm"
      onClick={() => props.onChange(!props.checked)}
    >
      <span>{props.label}</span>
      <span
        class={[
          'relative h-3.5 w-6 flex-none rounded-full transition-colors pointer-coarse:h-6 pointer-coarse:w-10',
          { 'bg-fg': props.checked, 'bg-line-strong': !props.checked },
        ]}
      >
        <span
          class={[
            'absolute top-0.5 left-0.5 h-2.5 w-2.5 rounded-full transition-transform pointer-coarse:top-[3px] pointer-coarse:left-[3px] pointer-coarse:size-[18px]',
            {
              'translate-x-2.5 bg-bg pointer-coarse:translate-x-4': props.checked,
              'bg-muted': !props.checked,
            },
          ]}
        />
      </span>
    </button>
  );
}
