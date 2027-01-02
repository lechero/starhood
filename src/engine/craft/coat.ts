import type { Coat } from '../finish/finish';

/**
 * A small craft is a smooth, clean shell without lamps or open armor. Her marks
 * and panels are drawn on the hull, and plates on top of them look like scratches.
 */
export const craftCoat = { lamps: 0, open: 0, worn: 0, loose: true } satisfies Coat;
/**
 * On the stage of the encyclopedia and of Tactical. It shows her at a few
 * hundred-thousandths of her size, and a seam gets deeper by as much: at its
 * full relief every plate would catch another part of the sky.
 */
export const stageCoat = { ...craftCoat, relief: 0.0001 } satisfies Coat;
