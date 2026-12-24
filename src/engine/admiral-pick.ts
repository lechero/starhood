import { mapHit, type MapHit } from './ship-rendezvous';
import { Mesh, Raycaster, Vector2, type Object3D, type PerspectiveCamera } from 'three';

// Ships on their true places can cover each other, and several can share one
// mark at the edge of the view. Another click on the ship picked there goes on
// to the next one under the pointer.
export function pickShip(hits: MapHit[], x: number, y: number, picked?: string) {
  const top = mapHit(hits, x, y);
  if (!picked || !top?.id.startsWith('fleet/')) return top;
  const under = hits.filter(
    (hit) => hit.id.startsWith('fleet/') && Math.abs(x - hit.x) <= hit.w / 2 && Math.abs(y - hit.y) <= hit.h / 2,
  );
  const ids = [...new Set([top.id, ...under.map((hit) => hit.id)])];
  const next = ids[(ids.indexOf(picked) + 1) % ids.length];
  return ids.includes(picked) ? { ...top, id: next } : top;
}

// The first click recentres the scene. The next click in a double-click
// can land on empty space or a different callsign, so keep the original ID.
export function admiralPicker() {
  let first: { id: string; x: number; y: number; time: number } | undefined;
  return (
    event: Pick<MouseEvent, 'detail' | 'clientX' | 'clientY' | 'timeStamp'> & { pointerType?: string },
    id?: string,
  ) => {
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const touch = event.pointerType === 'touch';
    if (
      first &&
      (event.detail === 2 || (touch && time - first.time < 350 && Math.hypot(x - first.x, y - first.y) < 22))
    ) {
      const pick = { id: first.id, close: true };
      first = undefined;
      return pick;
    }
    const contact =
      id &&
      (id === 'aurora' ||
        id === 'flagship' ||
        id.startsWith('fleet/') ||
        id.startsWith('battle/') ||
        id.startsWith('craft/'));
    first = contact ? { id, x, y, time } : undefined;
    return id ? { id, close: false } : undefined;
  };
}

// Resolve the visible surface only on click. Sprites and hidden geometry
// (including a stowed wing) must not intercept a pick on the hull behind them.
export function pickSurface(
  roots: Iterable<Object3D>,
  camera: PerspectiveCamera,
  x: number,
  y: number,
  solidOnly = false,
) {
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(x, y), camera);
  ray.near = camera.near;
  ray.far = camera.far;
  const meshes: Mesh[] = [];
  for (const root of roots)
    root.traverseVisible((node) => {
      if (!(node instanceof Mesh)) return;
      // The shield and exhaust draw over the hull without writing depth.
      if (solidOnly && !Array.isArray(node.material) && !node.material.depthWrite) return;
      meshes.push(node);
    });
  return ray.intersectObjects(meshes, false)[0];
}

export function pickModel(models: Map<Object3D, string>, camera: PerspectiveCamera, x: number, y: number) {
  let node: Object3D | null = pickSurface(models.keys(), camera, x, y)?.object;
  while (node && !models.has(node)) node = node.parent;
  return node ? models.get(node) : undefined;
}
