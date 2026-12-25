import { Group, Mesh, type Texture } from 'three';
import { combatGlow } from './range-effects';
import { hullDamage } from './damage-effects';
import { makeShields } from './shields';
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
  const glow = combatGlow();
  const drill = makeDrill(glow, hull.material);
  const shields = makeShields(hull, glow);
  const symbol = new Mesh(explorerSymbol(), hull.material);
  symbol.visible = false;
  hull.name = 'UES Aurora · CV-01';
  const craft = makeFlightDeck(hull.material, dot);
  const damage = hullDamage(hull, dot, glow);
  ship.add(hull, symbol, craft.root, drill.battery, shields.root, damage.root);
  return {
    ship,
    hull,
    chart(small: boolean, magnification = 1, keepHull = false) {
      craft.root.visible = drill.battery.visible = !small;
      symbol.visible = small && !keepHull;
      hull.visible = !symbol.visible;
      hull.scale.setScalar(magnification);
      return symbol.visible ? symbol : hull;
    },
    engines: driveOffsets,
    craft,
    drill,
    shields,
    damage,
    dispose() {
      damage.dispose();
      registry.dispose();
      glow.dispose();
      drill.dispose();
      shields.dispose();
      craft.dispose();
    },
  };
}
