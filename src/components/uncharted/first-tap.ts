// "Take command", pressed on the opening card before the deck stands. The page
// keeps it in an attribute, because the script that hears it runs before ours.

export const HEARD = 'document.documentElement.dataset.command=1';
const page = () => document.documentElement.dataset;

export const press = () => void (page().command = '1');
/** Whether it was pressed. It is told once. */
export function pressed() {
  const early = page().command !== undefined;
  delete page().command;
  return early;
}
