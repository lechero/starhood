import type { Wing } from '../../lib/flight/aurora/grid';
import { drawn, spec, units } from './canon';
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
// Where a fighter may put down on the apron: a fore spot on each painted
// stand and an aft spot behind it, in line with a lock. The side lanes are
// the Petrels' own stands. A folded Eagle is 17 m against a Petrel's 42 m,
// so two fit nose to tail in a lane the shuttle fills alone. The lanes and
// the door widths are the sheet's. The spots and their spacing are ours.
export const apronRows = { fore: apronX, aft: 27.9 };
export const apronSpots = locks.flatMap((lock, lane) =>
  (['fore', 'aft'] as const).map((row) => ({ lane, row, x: apronRows[row], y: lock.y, door: lock })),
);
export type ApronSpot = (typeof apronSpots)[number];
// A folded Eagle fits twelve to a row. The longer, fixed-wing interceptors
// still need the wider ten-place spacing. All four rows share one pitch.
export const bay = { aft: 40.8, fore: 80, inner: 6.5, outer: 16.3 };
export const standRows = [9.35, 13.8];
export const fighterY = standRows[0];
function arrangeWing(columns: number) {
  // Leave the low aft corner under the sloping crown clear.
  const start = bay.aft + 0.9;
  const pitch = (bay.fore - start) / columns;
  // The model origin sits just aft of the airframe midpoint.
  const at = (i: number) => start + (i + 0.5) * pitch - 0.18;
  const escorts = [columns - 2, columns / 2];
  const spares = [columns / 2 - 3, 0];
  const active = [...escorts, ...spares];
  // One stand per airframe: side, then row, then column from aft to fore.
  const stands = [-1, 1].flatMap((side) =>
    standRows.flatMap((y, row) =>
      Array.from({ length: columns }, (_, column) => ({
        x: at(column),
        y: side * y,
        side,
        row,
        column,
        flying: y === fighterY && active.includes(column),
      })),
    ),
  );
  return {
    pitch,
    columns,
    stands,
    parked: stands.filter((s) => !s.flying),
    fighterX: (lead: boolean) => at(escorts[lead ? 0 : 1]),
    reserveX: (lead: boolean) => at(spares[lead ? 0 : 1]),
  };
}
const standard = arrangeWing(spec.fighters / 4);
const wide = arrangeWing(10);
export const parking = (wing: Wing) => wing === 'eagle' ? standard : wide;
// One recovery lift a side, a 25 m square set into the foredeck.
export const lift = { x: 66.2, y: 5.7, half: 2 };
export const liftTop = surface(lift.x + lift.half, lift.y + lift.half);
// The two folded Takaran wings need 2.36 units each. Keep the outer
// jamb inside the crown band (12.049 at the lip) and the centre of the
// pair within 3 m of the drawing. The bore heights follow the camber.
export const slot = { aft: 86.76, fore: 96.18, inner: 7, outer: 12.04 };
export const laneHalf = (slot.outer - slot.inner) / 4;
export const breech = slot.aft - 2.4;
export const launchTubes = [1, 3].map((lane) => {
  const y = slot.inner + lane * laneHalf;
  // A level shot must clear the highest corner of its own exit, even
  // with the belly of a Takaran 0.36 units below the firing axis.
  const rail = surface(slot.fore, y - laneHalf);
  return { x: 91.5, y, rail, z: rail + 0.56, floor: surface(slot.fore, slot.outer) };
});

// The decks the gear stands on: the plating of B deck inside, and the
// plate laid over the cambered waist outside the locks.
export const fighterDeck = 0.06;
export const apronDeck = 0.06;
export const fighterPadZ = (type: Wing) => fighterDeck + fighterFeet * deckScale(type);
export const liftPadZ = (type: Wing) => liftTop + fighterFeet * deckScale(type);
export const shuttlePadZ = apronDeck + petrelFeet * deckScale('petrel');
export const apronPadZ = (type: Wing) => apronDeck + fighterFeet * deckScale(type);
