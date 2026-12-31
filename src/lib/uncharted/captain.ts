// Who is about to come aboard. The page says it in an attribute, so that the
// styles can greet a new captain and one who has sailed before without a script.

/** Where her game is kept. A small file of its own, for the pages that ask before the game is here. */
export const UNCHARTED_KEY = 'starhood:uncharted';
/** A saved game whose opening card was never put away. Its captain is still new. */
export const NEW = /"read":0[,}]/;

export function meetCaptain() {
  const page = document.documentElement.dataset;
  if (page.captain) return;
  try {
    const save = localStorage.getItem(UNCHARTED_KEY);
    page.captain = !save || NEW.test(save) ? 'new' : 'back';
  } catch {
    // A browser that keeps nothing has a new captain every time.
    page.captain = 'new';
  }
}
