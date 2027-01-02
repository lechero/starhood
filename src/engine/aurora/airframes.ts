import type { Wing } from '../../lib/flight/aurora/grid';
import { drawn, spec, units } from './canon';
import { metresPerUnit, surface } from './profile';

// Nose to tail, excluding exhaust. The fleet inspector and the carrier
// use the same lengths, even with the wings folded and the gear down.
// The Corinari is short and broad. Her wings do not fold, and at 8 m long she
// is 14 m across, which the launch tubes still take.
export const lengthM = { eagle: 17, corinari: 8, takaran: 23, petrel: 42 };
const meshLength = { eagle: 14.4, corinari: 10.1608, takaran: 14.475, petrel: 12.03 };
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
// A folded Eagle fits twelve to a row. The interceptors, which do not fold,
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
// Sheet six draws four launch tubes, two a side, all on B deck's level,
// each with a launch airlock at its after end. A level tube leaves the
// falling bow plating at a slant: the door runs from where the crown comes
// down to the roof of the bore to where it comes down to the floor, so the
// outboard door lies further aft, as on the dorsal sheet.
// The two folded Takaran wings need 2.36 units each. Keep the outer jamb
// inside the crown band (12.049 at the lip) and the centre of the four
// doors within 3 m of the drawing. The widths and the level are ours.
const tubeSpan = { inner: 7, outer: 12.04 };
export const laneHalf = (tubeSpan.outer - tubeSpan.inner) / 4;
// The catapult rail, the floor it stands on and the roof over the tallest
// folded airframe: a Takaran stands 1.46 units above the rail.
const tubeRail = 1.76;
export const tubeBore = { floor: tubeRail - 0.25, roof: tubeRail + 1.72 };
// The station where the crown has fallen to a height, off the centreline.
function crownStation(y: number, z: number) {
  let high = 70,
    low = 114;
  for (let i = 0; i < 40; i++) {
    const x = (high + low) / 2;
    if (surface(x, y) > z) high = x;
    else low = x;
  }
  return (high + low) / 2;
}
// Inboard tube, then outboard. The door of each is a parallelogram: its
// after and forward edges, each at the inboard and then the outboard wall.
export const launchTubes = [1, 3].map((lane) => {
  const y = tubeSpan.inner + lane * laneHalf,
    walls = [y - laneHalf, y + laneHalf];
  const aft = walls.map((v) => crownStation(v, tubeBore.roof)),
    fore = walls.map((v) => crownStation(v, tubeBore.floor));
  return {
    x: (aft[0] + aft[1] + fore[0] + fore[1]) / 4,
    y,
    rail: tubeRail,
    z: tubeRail + 0.56,
    floor: tubeBore.floor,
    walls,
    door: { aft, fore },
  };
});
export type LaunchTube = (typeof launchTubes)[number];
// Brown numbers them from port outboard: 1 and 2 to port, 3 and 4 to
// starboard, the outboard tube of each side first.
export const tubeNumber = (side: number, lead: boolean) => (side > 0 ? 1 : 3) + Number(lead);
// The plan the four doors cover on one side.
export const slot = {
  aft: Math.min(...launchTubes.flatMap((t) => t.door.aft)),
  fore: Math.max(...launchTubes.flatMap((t) => t.door.fore)),
  ...tubeSpan,
};
// A fighter waits on the catapult in the launch airlock, between the bay
// and the tube. The longest stands 23 m and the lock is 24.
export const breech = bay.fore + 2.1;

// The decks the gear stands on: the plating of B deck inside, and the
// plate laid over the cambered waist outside the locks.
export const fighterDeck = 0.06;
export const apronDeck = 0.06;
export const fighterPadZ = (type: Wing) => fighterDeck + fighterFeet * deckScale(type);
export const liftPadZ = (type: Wing) => liftTop + fighterFeet * deckScale(type);
export const shuttlePadZ = apronDeck + petrelFeet * deckScale('petrel');
export const apronPadZ = (type: Wing) => apronDeck + fighterFeet * deckScale(type);
