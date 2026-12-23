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
  const stands = [-1, 1].flatMap((side) =>
    standRows.flatMap((y) =>
      Array.from({ length: columns }, (_, i) => ({
        x: at(i), y: side * y, flying: y === fighterY && active.includes(i),
      })),
    ),
  );
  return {
    pitch,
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
