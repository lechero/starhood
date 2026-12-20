// Inspection scenes. These places never acquire a rendezvous slot or a rig.
export const sites = [
  {
    id: 'tranquility',
    world: 'moon',
    name: 'Tranquility Gardens',
    type: 'Lunar habitat',
    color: 0x76ebc3,
    story:
      'A pressurized tram connects the landing field to three glass gardens. The high dish follows traffic above the ridge.',
  },
  {
    id: 'shackleton',
    world: 'moon',
    name: 'Shackleton Landing',
    type: 'Polar moonbase',
    color: 0x93d7ff,
    story: 'Tankers collect water from the polar camp. Twin drills work beside the insulated storage towers.',
  },
  {
    id: 'gateway',
    world: 'earth',
    name: 'Meridian Gateway',
    type: 'Passenger port',
    color: 0x64ddff,
    story: 'Two passenger rings turn around a fixed transfer spine. Ferries use the outer approach lanes.',
  },
  {
    id: 'selene',
    world: 'moon',
    name: 'Selene Exchange',
    type: 'Cargo port',
    color: 0xffbd66,
    story: 'A container bridge serves two open freight piers. Watch the spreader lower a load into the receiving bay.',
  },
  {
    id: 'ares',
    world: 'mars',
    name: 'Ares Anchorage',
    type: 'Fuel port',
    color: 0xff8a66,
    story: 'Tank farms feed the outboard service docks. Small tankers use the clear lane above the pipe racks.',
  },
  {
    id: 'quarry',
    world: 'vesta',
    name: 'Rheasilvia Cut',
    type: 'Basalt quarry',
    color: 0xffad62,
    story: 'A bucket wheel cuts the stepped pit. A belt carries broken basalt up to the sorting tower.',
  },
  {
    id: 'ice',
    world: 'ceres',
    name: 'Occator Springs',
    type: 'Ice works',
    color: 0x79eaff,
    story: 'A well field feeds banks of cold storage tanks. Watch the drill heads cycle and the transfer truck pass.',
  },
  {
    id: 'water',
    world: 'pallas',
    name: 'Freehold Wash',
    type: 'Ore processing',
    color: 0x74edbb,
    story:
      'Rotating drums separate hydrated material. An enclosed pipe gallery routes the recovered water into storage.',
  },
  {
    id: 'driver',
    world: 'psyche',
    name: 'Ferrum Line',
    type: 'Metal export',
    color: 0xffce73,
    story:
      'A magnetic launch rail accelerates sealed iron–nickel canisters. Follow a load as the coils energize in sequence.',
  },
] as const;
export type Site = (typeof sites)[number];
export const atWorld = (world: string) => sites.find((site) => site.world === world);
export const inOrbit = (site: Site) => site.id === 'gateway' || site.id === 'selene' || site.id === 'ares';
export const cycle = 36;
export const wrap = (t: number, duration = cycle) => ((t % duration) + duration) % duration;
export function ramp(x: number, a: number, b: number) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
