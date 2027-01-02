import { expect, it } from 'vitest';
import { partById } from '../../lib/fitting/components';
import { jamsOf, loaded, moduleOf, rearm, rearmSeconds, restock, type Armed } from './stores';

const modules = ['rack', 'rotary', 'swarm', 'torpedo', 'railpod', 'lance', 'decoy', 'recon'].map((id) => 'bay-' + id);
const craft = (model: string): Armed => {
  const unit: Armed = { model };
  rearm(unit);
  return unit;
};

it('knows all eight modules of the catalog', () => {
  const works = modules.map((id) => moduleOf(id)?.work);
  expect(works).toEqual(['missile', 'missile', 'dart', 'torpedo', 'rail', 'lance', 'decoy', 'sensor']);
  expect(moduleOf('bay-nothing')).toBeUndefined();
});
it('sends craft of both sides out with something to fight with', () => {
  for (const model of ['eagle', 'takaran', 'falcon', 'jung', 'jung-bomber']) {
    const unit = craft(model);
    expect(unit.stores!.length, model).toBeGreaterThan(0);
    expect(loaded(unit), model).toBe(1);
    expect(rearmSeconds(unit), model).toBe(0);
  }
  // Nobody fights with a hull that has no bays and hangs nothing outside.
  expect(craft('pluto').stores).toEqual([]);
});
it('fills what was fired, in the time of the bay with the most to do', () => {
  const unit = craft('jung');
  unit.stores![0].left = 0;
  unit.stores![0].opened = 40;
  expect(loaded(unit)).toBeLessThan(1);
  const one = rearmSeconds(unit);
  expect(one).toBeGreaterThan(0);
  // The other bay has a crew of its own.
  unit.stores![1].left = 1;
  expect(rearmSeconds(unit)).toBe(one);
  rearm(unit);
  expect(loaded(unit)).toBe(1);
  expect(unit.stores![0].opened).toBeUndefined();
  expect(rearmSeconds(unit)).toBe(0);
});
it('keeps what a save says and puts right what it cannot mean', () => {
  const unit: Armed = {
    model: 'eagle',
    stores: [
      { bay: 'a', module: 'bay-rack', left: 1, ready: 12, opened: 9 },
      { bay: 'b', module: 'bay-swarm', left: 999, ready: NaN },
      { bay: 'c', module: 'bay-gone', left: 3, ready: 0 },
    ],
  };
  restock(unit);
  expect(unit.stores).toEqual([
    { bay: 'a', module: 'bay-rack', left: 1, ready: 12, opened: 9, fired: undefined },
    {
      bay: 'b',
      module: 'bay-swarm',
      left: moduleOf('bay-swarm')!.holds,
      ready: 0,
      opened: undefined,
      fired: undefined,
    },
  ]);
});
it('has a craft from an older save full', () => {
  const unit: Armed = { model: 'eagle' };
  restock(unit);
  expect(loaded(unit)).toBe(1);
});
it('tunes her for a sensor pod or a jammer that is aboard', () => {
  const pod = partById('bay-recon')!.effect;
  const unit: Armed = { model: 'eagle', stores: [{ bay: 'a', module: 'bay-recon', left: 1, ready: 0 }] };
  restock(unit);
  expect(unit.keen).toBe(pod.kind === 'sensor' ? pod.gain : 0);
  expect(jamsOf(unit)).toBe(0);
  expect(jamsOf(craft('jung-bomber'))).toBeGreaterThan(0);
});
