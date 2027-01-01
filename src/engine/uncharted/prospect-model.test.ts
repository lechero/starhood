import { Mesh, Texture, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { groundUnder, rockForm } from '~/lib/uncharted/rock-form';
import { groundOf } from '~/lib/uncharted/rock-veins';
import { regions, rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { echoUniforms, groundUp, LANDERS, makeLanders } from './landers';
import { bestSide } from './prospect-view';
import { makeVein, veinLine } from './vein-model';

const rocks = [7, 11].flatMap((seed) => (Object.keys(regions) as (keyof typeof regions)[]).flatMap((region) => rocksIn({ seed }, region))).map((id) => rockOf(id)!);
const ship = new Vector3(0, -1, 0);
const deckOf = (form: ReturnType<typeof rockForm>, p: Vector3) => groundUnder(form, p.x, p.y, p.z);

describe('the prospector drones on a rock', () => {
  it('stand on the ground at every sign, feet down', () => {
    expect(rocks.length).toBeGreaterThan(20);
    for (const rock of rocks) {
      const form = rockForm(rock), ways = groundOf(rock).signs.map((s) => s.way), landers = makeLanders(form, ways, new Texture());
      for (let n = 0; n < ways.length; n += LANDERS) {
        const spots = ways.slice(n, n + LANDERS).map((_, i) => n + i);
        landers.stand(spots, 100, ship, false, true);
        landers.stand(spots, 130, ship, false, true);
        landers.root.children.slice(0, spots.length).forEach((body, i) => {
          expect(body.visible, rock.id).toBe(true);
          expect(body.position.distanceTo(new Vector3(...form.at(...ways[spots[i]]))), rock.id).toBeLessThan(1e-6);
          // Its mast points away from the rock, and no lump makes it lie on its side.
          const up = new Vector3(0, 0, 1).applyQuaternion(body.quaternion);
          expect(up.dot(body.position.clone().normalize()), rock.id).toBeGreaterThan(0.5);
          expect(up.distanceTo(groundUp(form, ways[spots[i]]))).toBeLessThan(1e-6);
        });
      }
      landers.dispose();
    }
  });
  it('come down from above, strike once they stand, and lift off when they are done', () => {
    const form = rockForm(rocks[0]), ways = groundOf(rocks[0]).signs.map((s) => s.way), landers = makeLanders(form, ways, new Texture());
    const [first] = landers.root.children, high = () => first.position.length() - deckOf(form, first.position);
    landers.stand([0, 1, 2], 0, ship, false);
    landers.stand([0, 1, 2], 0.5, ship, false);
    const start = high();
    expect(start).toBeGreaterThan(30);
    expect(landers.echo.postOn.value).toEqual([0, 0, 0]);
    landers.stand([0, 1, 2], 2, ship, false);
    expect(high()).toBeLessThan(start);
    landers.stand([0, 1, 2], 9, ship, false);
    expect(Math.abs(high())).toBeLessThan(0.5);
    expect(landers.echo.postOn.value).toEqual([1, 1, 1]);
    // They take turns with the hammer.
    expect(new Set(landers.echo.postBlow.value.map((b) => b.toFixed(3))).size).toBe(LANDERS);
    landers.stand(undefined, 10, ship, false);
    expect(landers.stand(undefined, 11, ship, false)).toBe(true);
    expect(high()).toBeGreaterThan(1);
    landers.stand(undefined, 15, ship, false);
    expect(landers.stand(undefined, 15.1, ship, false)).toBe(false);
    expect(landers.echo.postOn.value).toEqual([0, 0, 0]);
    landers.dispose();
  });
  it('are simply there for whoever wants no movement', () => {
    const form = rockForm(rocks[0]), ways = groundOf(rocks[0]).signs.map((s) => s.way), landers = makeLanders(form, ways, new Texture());
    landers.stand([0], 0, ship, true);
    const [first] = landers.root.children, at = first.position.clone(), blow = [...landers.echo.postBlow.value];
    expect(first.visible).toBe(true);
    landers.stand([0], 7, ship, true);
    expect(first.position).toEqual(at);
    expect(landers.echo.postBlow.value).toEqual(blow);
    expect(landers.facing(ship)!.at.distanceTo(at)).toBeCloseTo(0, 5);
    landers.dispose();
  });
});

describe('the veins on the map', () => {
  it('lie in the rock from end to end, with nothing sticking out', () => {
    for (const rock of rocks) {
      const form = rockForm(rock);
      for (const vein of groundOf(rock).veins) {
        const line = veinLine(form, vein);
        for (let i = 0; i <= 40; i++) {
          const p = line.getPointAt(i / 40);
          expect(p.length(), rock.id).toBeLessThan(deckOf(form, p));
        }
        const model = makeVein(form, vein, echoUniforms()), { position } = ((model.root.children[0] as Mesh).geometry as BufferGeometry).attributes;
        const p = new Vector3();
        let most = 0;
        for (let i = 0; i < position.count; i++) most = Math.max(most, p.fromBufferAttribute(position, i).length() / deckOf(form, p));
        expect(most, rock.id).toBeLessThan(0.98);
        model.dispose();
      }
    }
  });
});

describe('the side the desk opens on', () => {
  const seen = (side: { azimuth: number; polar: number }, way: readonly number[]) =>
    way[0] * Math.sin(side.azimuth) * Math.sin(side.polar) - way[1] * Math.cos(side.azimuth) * Math.sin(side.polar) + way[2] * Math.cos(side.polar);
  it('shows the strongest sign of every rock, and a place by itself squarely enough', () => {
    for (const rock of rocks) {
      const { signs } = groundOf(rock), side = bestSide(signs.map((s) => ({ way: s.way, weight: s.strength })));
      expect(signs.filter((s) => seen(side, s.way) > 0.14).length, rock.id).toBeGreaterThanOrEqual(2);
    }
    expect(seen(bestSide([{ way: [1, 0, 0], weight: 1 }]), [1, 0, 0])).toBeGreaterThan(0.5);
  });
});
