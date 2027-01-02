// How much a comet gives off, for every picture that draws one.

/** How busy a comet is at a distance from the Sun, in AU: water ice begins to go at about three, and by one it pours. */
export const activity = (au: number, fresh: boolean) => Math.min(1.6, (fresh ? 1 : 0.45) * (1.9 / Math.max(0.35, au)) ** 1.5 * (au < 3.2 ? 1 : Math.max(0.25, (3.2 / au) ** 2)));
/** How far its tails reach, in AU. */
export const tailAu = (au: number, fresh: boolean) => 0.5 * Math.sqrt(activity(au, fresh));
