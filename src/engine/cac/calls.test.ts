import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { castOf, exerciseById } from '../battle-scenarios';
import { practice } from '../battle-trials';
import { adrift, courseOf, spell, Watchkeeper, type Report } from './calls';
import type { Deed } from './ledger';
import { airPicture } from './picture';
import { Radio } from './radio';
import { flight, group, km, picture, track } from './staged';
import type { AirFlight, AirPicture, AirTrack } from './types';

const format = { distance: (m: number) => Math.round(m / 1000) + ' km' };
const words = (reports: Report[], air: AirPicture) =>
  reports.map((r) => r.say(air, format)).flatMap((w) => (w ? [w.from + ': ' + w.text] : []));
/** What a controller has to say to these pictures, one list for each. */
function told(...pictures: AirPicture[]) {
  const keeper = new Watchkeeper();
  return pictures.map((air) => words(keeper.look(air), air));
}
const deed = (serial: number, over: Partial<Deed>): Deed => ({
  serial,
  time: serial,
  kind: 'kill',
  id: 0,
  name: 'Jung bomber 1',
  what: 'Fighter',
  friendly: false,
  ...over,
});
const raid = (n: number, at: Vec3, velocity: Vec3, model: AirTrack['model'] = 'unknown') =>
  Array.from({ length: n }, () => track({ at, velocity, model }));

describe('what Park says about hostiles', () => {
  it('tells where a new group is and where it goes', () => {
    const lead = group('C1', 'Lead group', raid(6, [0, -600 * km, 300 * km], [0, 1000, -500], 'jung-bomber'));
    const far = group('C2', 'Second group', raid(2, [800 * km, 0, 0], [0, 1200, 0]));
    const start = picture({ groups: [lead] });
    expect(told(start)).toEqual([['Park: Lead group, 6 bombers, bearing 090°, high, 671 km. Heading for Aurora.']]);
    expect(told(start, picture({ time: 1, groups: [lead, far] }))[1]).toEqual([
      'Park: New group. Second group, 2 contacts, bearing 000°, 800 km. Passing wide.',
    ]);
  });
  it('does not name the class of a contact our sensors cannot tell', () => {
    const [[call]] = told(picture({ groups: [group('C1', 'Lead group', raid(3, [500 * km, 0, 0], [-900, 0, 0]))] }));
    expect(call).toContain('3 contacts');
    expect(call).not.toMatch(/bomber|fighter/i);
  });
  it('calls a split by height or by bearing', () => {
    const all = raid(4, [600 * km, 0, 0], [-1000, 0, 0]);
    const [a, b, c, d] = all;
    const whole = picture({ groups: [group('C1', 'Lead group', all)] });
    const part = (at: Vec3) =>
      picture({
        time: 1,
        groups: [
          group('C1', 'Lead group', [a, b]),
          group(
            'C2',
            'Second group',
            [c, d].map((t) => ({ ...t, at })),
          ),
        ],
      });
    expect(told(whole, part([600 * km, 0, 90 * km]))[1]).toEqual([
      'Park: Lead group splits. Second group goes high, Lead group low.',
    ]);
    expect(told(whole, part([580 * km, -150 * km, 0]))[1]).toEqual([
      'Park: Lead group splits. Second group goes to bearing 015°.',
    ]);
  });
  it('calls a turn once it has held, and never a wobble', () => {
    const at: Vec3 = [700 * km, 0, 0];
    const crew = raid(4, at, [0, 1200, 0]);
    const going = (time: number, velocity: Vec3) =>
      picture({
        time,
        groups: [
          group(
            'C1',
            'Lead group',
            crew.map((t) => track({ ...t, velocity })),
          ),
        ],
      });
    const wide: Vec3 = [0, 1200, 0],
      hard: Vec3 = [-1000, 0, 0];
    expect(told(going(0, wide), going(2, hard), going(4, wide), going(12, wide)).slice(1)).toEqual([[], [], []]);
    expect(told(going(0, wide), going(2, hard), going(5, hard), going(9, hard), going(20, hard)).slice(1)).toEqual([
      [],
      [],
      ['Park: Lead group turns in. Heading for Aurora, 7 minutes out.'],
      [],
    ]);
    expect(told(going(0, hard), going(2, [900, 0, 0]), going(9, [900, 0, 0]))[2]).toEqual([
      'Park: Lead group turns back.',
    ]);
  });
  it('says which ship they come for, the nearer one first', () => {
    const lantern = track({ id: 7, name: 'Lantern', kind: 'Ship', friendly: true, at: [300 * km, 0, 0] });
    const air = picture({ tracks: [lantern] });
    const from = { at: [1000 * km, 0, 0] as Vec3, velocity: [-1000, 0, 0] as Vec3 };
    expect(courseOf(from, air)).toMatchObject({ way: 'In', ship: { name: 'Lantern' }, seconds: 400 });
    expect(courseOf({ ...from, velocity: [0, 1000, 0] }, air).way).toBe('Wide');
    expect(courseOf({ ...from, velocity: [1000, 0, 0] }, air).way).toBe('Away');
  });
  it('counts what is inbound on whom, and says so again only for more or for the last seconds', () => {
    const shot = (due: number) => track({ kind: 'Missile', at: [90 * km, 0, 0], target: 1, due });
    const at = (time: number, ...dues: number[]) => picture({ time, tracks: dues.map(shot) });
    expect(
      told(at(0), at(1, 38), at(2, 37, 38), at(3, 36, 36, 37, 38), at(20, 19, 20), at(31, 8, 9), at(33, 6)).slice(1),
    ).toEqual([
      ['Park: One missile inbound on Aurora. 40 seconds.'],
      [],
      ['Park: Four missiles inbound on Aurora. 35 seconds.'],
      [],
      ['Park: Two missiles inbound on Aurora. 8 seconds.'],
      [],
    ]);
    expect(told(at(0, 30, 31), at(1))[1]).toEqual(['Park: Every round fired at Aurora was stopped.']);
  });
});

describe('ships', () => {
  const ship = (id: number, name: string, at: Vec3) => track({ id, name, kind: 'Ship', at });
  const watchful = ship(90, 'Watchful', [0, 80_000 * km, 0]);
  const oath = ship(70, 'Iron Oath', [0, 86_000 * km, 0]);
  const seen = (time: number, ...ships: AirTrack[]) =>
    picture({
      time,
      groups: ships.length ? [{ ...group('V' + ships[0].id, ships[0].name, ships), kind: 'Ships' }] : [],
      fighting: true,
    });
  it('calls each once, also one that joins a formation', () => {
    const calls = told(seen(0), seen(1, watchful), seen(2, oath, watchful), seen(3, watchful, oath));
    expect(calls.slice(1).map((c) => c.map((text) => text.split(',')[0]))).toEqual([
      ['Park: Hostile ship. Watchful'],
      ['Park: Hostile ship. Iron Oath'],
      [],
    ]);
    expect(told(seen(0), seen(1, oath, watchful))[1][0]).toContain('Hostile ships. Watchful and Iron Oath, bearing');
  });
  it('do not leave a clear picture while one is only out of sight', () => {
    const hidden = { ...watchful, lost: true };
    expect(told(seen(0, watchful), seen(1, hidden), seen(9, hidden)).slice(1).flat()).toEqual([]);
    expect(told(seen(0, watchful), seen(1), seen(9)).slice(1).flat()).toEqual([
      'Park: Picture clear. Nothing hostile on the plot.',
    ]);
  });
});

describe('what happens in the fight', () => {
  const crew = raid(4, [200 * km, 0, 0], [-900, 0, 0]);
  const alpha = flight();
  const before = picture({ groups: [group('C1', 'Lead group', crew)], flights: [alpha] });
  const after = (left: AirTrack[], deeds: Deed[], flights = [alpha]) =>
    picture({ time: 1, groups: left.length ? [group('C1', 'Lead group', left)] : [], flights, deeds });
  const kill = (serial: number, n: number, by = alpha.members[0].id) => deed(serial, { id: crew[n].id, by });

  it('lets the flight that made a kill say so, with who is left', () => {
    expect(told(before, after(crew.slice(1), [kill(1, 0)]))[1]).toEqual([
      'Alpha 1: Splash one. Three left in lead group.',
    ]);
    expect(
      told(
        before,
        after(
          [],
          [0, 1, 2, 3].map((n) => kill(n + 1, n)),
        ),
      )[1],
    ).toEqual(['Alpha 1: Splash four. Lead group is gone.']);
    // Nor does a flight that is lost before her turn comes.
    expect(told(before, after(crew.slice(1), [kill(1, 0)], []))[1]).toContain(
      'Park: Splash one. Three left in lead group.',
    );
    // A ship's guns do not talk, so Park tells it.
    expect(told(before, after(crew.slice(1), [kill(1, 0, 1)]))[1]).toEqual([
      'Park: Splash one. Three left in lead group.',
    ]);
  });
  it('tells what it cost us', () => {
    const [down, ...others] = alpha.members;
    const loss = deed(1, { id: down.id, name: 'Eagle 1', friendly: true });
    expect(told(before, after(crew, [loss], [{ ...alpha, members: others, lead: others[0] }]))[1]).toEqual([
      'Park: Alpha 1 has lost one. Three left.',
    ]);
    expect(told(before, after(crew, [loss], []))[1]).toEqual(['Park: Alpha 1 is lost.']);
  });
  it('says nothing twice', () => {
    const air = after(crew.slice(1), [kill(1, 0)]);
    expect(told(before, air, { ...air, time: 2 })[2]).toEqual([]);
  });
  it('tells of a ship that is hit, and not of every scratch', () => {
    const hull = (time: number, percent: number) => picture({ time, carrier: { ...before.carrier, hull: percent } });
    expect(told(hull(0, 100), hull(1, 97), hull(2, 91), hull(3, 90)).slice(1)).toEqual([
      [],
      ['Park: Aurora is hit. Hull at 91 percent.'],
      [],
    ]);
  });
  it('does not boast of rounds that missed a ship whose hull the guns took', () => {
    const shots = [20, 21].map((due) => track({ kind: 'Missile', at: [90 * km, 0, 0], target: 1, due }));
    const at = (time: number, hull: number, tracks: AirTrack[]) =>
      picture({ time, tracks, carrier: { ...before.carrier, hull } });
    expect(told(at(0, 100, shots), at(1, 80, shots), at(2, 80, []))[2]).toEqual([]);
    expect(told(at(0, 100, shots), at(1, 100, shots), at(2, 100, []))[2]).toEqual([
      'Park: Every round fired at Aurora was stopped.',
    ]);
  });
  it('answers an order once, by the name of the group', () => {
    const order = { kind: 'Attack', target: crew[2].id } as const;
    const sent = { ...alpha, order, status: 'Ordered' } as AirFlight;
    const air = picture({ time: 1, groups: before.groups, flights: [sent] });
    const calls = told(before, air, { ...air, time: 2 });
    expect(calls[1]).toContain('Alpha 1: Copy. Going after lead group.');
    expect(calls[2]).toEqual([]);
  });
  it('has the flight speak up when it runs low, before it is too late', () => {
    const fuel = (time: number, spare: number, status: AirFlight['status'] = 'Free') =>
      picture({ time, flights: [{ ...alpha, spare, status }] });
    expect(told(fuel(0, 900), fuel(1, 400), fuel(2, 300), fuel(3, 20), fuel(4, 0, 'Returning')).slice(1)).toEqual([
      ['Alpha 1: Low on fuel. We have to turn back soon.'],
      [],
      [],
      ['Alpha 1: Fuel for the way home and no more. Coming back.'],
    ]);
  });
  it('knows a flight that cannot get home', () => {
    const away = (fuel: number, berth = true, spare = 500) =>
      flight({ fuel, berth, spare }, [400 * km, 0, 0], [900, 0, 0]);
    expect(adrift(away(0.5))).toBe(false);
    expect(adrift(away(0.1))).toBe(true);
    // A picket has no deck to land on. Once her reserve is gone she only drifts.
    expect(adrift(away(0.35, false, 0))).toBe(true);
    expect(adrift({ ...away(0.1), lead: track({ at: [400 * km, 0, 0], velocity: [-400, 0, 0] }) })).toBe(false);
  });
});

it('reads a time as people say it', () => {
  expect([1, 7.4, 38, 72, 130, 1500].map(spell)).toEqual([
    '1 second',
    '7 seconds',
    '40 seconds',
    '70 seconds',
    '2 minutes',
    '25 minutes',
  ]);
});

describe('the radio', () => {
  const busy = () => {
    const crew = raid(4, [500 * km, 0, 0], [-900, 0, 0]);
    return { crew, air: picture({ groups: [group('C1', 'Lead group', crew)] }) };
  };
  /** Everything said between two times on the wall, with when it began. */
  const listen = (radio: Radio, air: AirPicture, from: number, to: number) => {
    const said: [number, string][] = [];
    for (let wall = from; wall < to; wall += 0.1) {
      const call = radio.hear(air, wall, format).said;
      if (call) said.push([Math.round(wall * 10) / 10, call.text]);
    }
    return said;
  };
  it('lets one call end before the next begins', () => {
    const radio = new Radio();
    const { crew, air } = busy();
    const second = group('C2', 'Second group', raid(2, [0, 700 * km, 0], [0, -900, 0]));
    const said = listen(
      radio,
      { ...air, groups: [...air.groups, second], tracks: [...air.tracks, ...second.members] },
      0,
      20,
    );
    expect(said.map(([, text]) => text.split(/[,.]/)[0])).toEqual([
      'Two groups on the plot',
      'Lead group',
      'Second group',
    ]);
    said.slice(1).forEach(([at], i) => expect(at - said[i][0]).toBeGreaterThan(1.8));
    expect(crew).toHaveLength(4);
  });
  it('lets danger cut a routine call short', () => {
    const radio = new Radio();
    const { air } = busy();
    expect(listen(radio, air, 0, 0.5)).toHaveLength(1);
    const shot = track({ kind: 'Missile', at: [90 * km, 0, 0], target: 1, due: 20 });
    const [[at, text]] = listen(radio, { ...air, time: 1, tracks: [...air.tracks, shot] }, 0.5, 3);
    expect(at).toBe(0.5);
    expect(text).toBe('One missile inbound on Aurora. 20 seconds.');
  });
  it('speaks of what is true when its turn comes', () => {
    const radio = new Radio();
    const { air } = busy();
    listen(radio, air, 0, 0.2);
    const late = { ...air, time: 300, groups: [], tracks: [] };
    // The raid is over by the time anybody could have told of its turn.
    expect(listen(radio, late, 0.2, 9).map(([, text]) => text)).toEqual([]);
  });
  it('starts afresh when the clock goes back', () => {
    const radio = new Radio();
    const { air } = busy();
    listen(radio, { ...air, time: 50 }, 0, 6);
    expect(radio.log).toHaveLength(1);
    expect(listen(radio, { ...air, time: 0 }, 6, 7)).toHaveLength(1);
    expect(radio.log).toHaveLength(1);
  });
});

it('names nobody in a real fight who is not on the plot', () => {
  const exercise = exerciseById('carrier-strike')!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  const radio = new Radio();
  for (let wall = 0; wall < 30; wall += 0.5) {
    game.advance(10);
    radio.hear(airPicture(game), wall, format);
  }
  const unseen = game.hostiles.filter((u) => !game.tracks.known(u)).map((u) => u.name);
  expect(unseen.length).toBeGreaterThan(0);
  for (const { text } of radio.log) for (const name of unseen) expect(text).not.toContain(name);
});
