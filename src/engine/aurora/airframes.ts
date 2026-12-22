import type { Wing } from '../../lib/flight/aurora/grid';
import { drawn, units } from './canon';
import { metresPerUnit, surface } from './profile';

// Nose to tail, excluding exhaust. The fleet inspector and the carrier
// use the same lengths, even with the wings folded and the gear down.
export const lengthM = { eagle: 17, corinari: 21, takaran: 23, petrel: 42 };
const meshLength = { eagle: 14.4, corinari: 14.315, takaran: 14.475, petrel: 12.03 };
export const petrelMetres = lengthM.petrel / meshLength.petrel;
export const deckScale = (type: Wing | 'petrel') => lengthM[type] / meshLength[type] / metresPerUnit;

// Local distances from the airframe origin to the extended landing shoes.
export const fighterFeet = 1.575;
export const petrelFeet = 1.868;

// Flight deck fixtures in the keel frame, from the dorsal sheet and the B
// deck plan: see canon.ts. B deck lies on the drive centreline.
// The apron is a notch in the forward ramp, open aft over the waist.
export const apron = { aft: 25.6, fore: 40.45, half: 5.9 };
export const apronX = 33;
export const apronY = 3.6;
// The three spacecraft locks between the apron and the main hangar,
// starboard to port: 14, 20 and 14 m wide on the B deck sheet. The side
// pair stand at the apron stands. Door heights are ours.
export const locks = [-apronY, 0, apronY].map((y, n) => ({
  y,
  w: units(drawn.bDeck.airlocks[n]),
  h: n === 1 ? 2.7 : 2.1,
}));
// The fighter bays are closed. Eight Eagles stand on the inner row.
export const bay = { aft: 40.8, fore: 80, inner: 6.5, outer: 16.3 };
// Each bay has twenty stands in two rows of ten, forty in all. The eight
// Eagles that fly stand on the inner row, well apart.
export const standPitch = 3.96;
export const standRows = [8.9, 13.9];
const standX = (i: number) => bay.aft + 1.8 + standPitch * i;
export const fighterX = (lead: boolean) => standX(lead ? 8 : 4);
export const reserveX = (lead: boolean) => standX(lead ? 2 : 0);
export const fighterY = standRows[0];
export const stands = [-1, 1].flatMap((side) =>
  standRows.flatMap((y) =>
    Array.from({ length: 10 }, (_, i) => ({ x: standX(i), y: side * y, flying: y === fighterY && [0, 2, 4, 8].includes(i) })),
  ),
);
// One recovery lift a side, a 25 m square set into the foredeck.
export const lift = { x: 66.2, y: 5.7, half: 2 };
export const liftTop = surface(lift.x + lift.half, lift.y + lift.half);
// Each side has two launch lanes in one slot through the bow plating. A
// lane is level, so its door is as long as the deck takes to fall away.
// The slot stays on the crown plating, which is 12 units wide at its fore end.
export const slot = { aft: 86.76, fore: 96.18, inner: 7.3, outer: 11.9 };
const laneFloor = surface(slot.fore, slot.outer);
export const launchTubes = [8.45, 10.75].map((y) => ({ x: 91.5, y, z: laneFloor + 0.6, floor: laneFloor }));

// The decks the gear stands on: the plating of B deck inside, and the
// plate laid over the cambered waist outside the locks.
export const fighterDeck = 0.06;
export const apronDeck = 0.06;
export const fighterPadZ = (type: Wing) => fighterDeck + fighterFeet * deckScale(type);
export const liftPadZ = (type: Wing) => liftTop + fighterFeet * deckScale(type);
export const shuttlePadZ = apronDeck + petrelFeet * deckScale('petrel');
