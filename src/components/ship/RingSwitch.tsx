import { createMemo, createSignal } from 'solid-js';

/** The curved divider between the two rings of a fan. It lies behind the
 * controls, so only the space around them changes focus and every control
 * still answers the first tap. The sheet that draws the fan reads the state
 * from `aria-pressed`. */
export function RingSwitch(props: { open: boolean; inner: string; outer: string; controls: string }) {
  // Opening or closing the fan starts over on the outer ring.
  const open = createMemo(() => props.open);
  const [enlarged, setEnlarged] = createSignal<boolean>(() => open() && false);
  return (
    <div class="uc-rings" data-open={props.open} inert={!props.open}>
      <button class="uc-ring-toggle" aria-pressed={enlarged() ? 'true' : 'false'}
        aria-label={'Enlarge ' + props.inner} aria-controls={props.controls}
        title={'Enlarge ' + (enlarged() ? props.outer : props.inner)}
        onClick={() => setEnlarged(value => !value)} />
    </div>
  );
}
