import { Group, Mesh, type Texture } from 'three';
import { makeDrill } from './drill';
import { registryPaint } from './paint';
import { makeEagles } from './eagles';
import { explorerGeometry, explorerSymbol } from './fittings';
import { auroraMaterial } from './mesh';
import { driveOffsets } from './shell';

export function makeAurora(dot: Texture) {
  const registry = registryPaint();
  const drill = makeDrill(dot);
  const ship = new Group();
  const hull = new Mesh(explorerGeometry(), auroraMaterial(registry));
  const symbol = new Mesh(explorerSymbol(), hull.material);
  symbol.visible = false;
  hull.name = 'UES Aurora · CV-01';
  const wing = makeEagles(hull.material, dot);
  ship.add(hull, symbol, wing.wing, drill.battery);
  return {
    ship,
    chart(small: boolean) {
      hull.visible = wing.wing.visible = !small;
      symbol.visible = small;
    },
    engines: driveOffsets,
    wing,
    drill,
    dispose() {
      registry.dispose();
      drill.dispose();
      wing.dispose();
    },
  };
}
