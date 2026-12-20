import { Group, Mesh, type Texture } from 'three';
import { makeDrill } from './drill';
import { registryPaint } from './paint';
import { makeFlightDeck } from './flight-deck';
import { explorerGeometry, explorerSymbol } from './fittings';
import { auroraMaterial } from './mesh';
import { driveOffsets } from './shell';

export function makeAurora(dot: Texture) {
  const registry = registryPaint();
  const ship = new Group();
  const hull = new Mesh(explorerGeometry(true), auroraMaterial(registry));
  const drill = makeDrill(dot, hull.material);
  const symbol = new Mesh(explorerSymbol(), hull.material);
  symbol.visible = false;
  hull.name = 'UES Aurora · CV-01';
  const craft = makeFlightDeck(hull.material, dot);
  ship.add(hull, symbol, craft.root, drill.battery);
  return {
    ship,
    hull,
    chart(small: boolean) {
      hull.visible = craft.root.visible = drill.battery.visible = !small;
      symbol.visible = small;
    },
    engines: driveOffsets,
    craft,
    drill,
    dispose() {
      registry.dispose();
      drill.dispose();
      craft.dispose();
    },
  };
}
