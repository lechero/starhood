import type { CacDesk } from './desk';

/** What the controller says: the last thing that happened, in one line. */
export function CallLine(props: { desk: CacDesk }) {
  const controls = () => props.desk.controls();
  return (
    <p class="cac-call" role="status">
      {controls().notice() || controls().hud().message}
    </p>
  );
}
