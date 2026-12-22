import { Mesh, Raycaster, Vector2, type Object3D, type PerspectiveCamera } from 'three';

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
export function pickModel(models: Map<Object3D, string>, camera: PerspectiveCamera, x: number, y: number) {
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(x, y), camera);
  ray.near = camera.near;
  ray.far = camera.far;
  const meshes: Mesh[] = [];
  for (const root of models.keys())
    root.traverseVisible((node) => {
      if (node instanceof Mesh) meshes.push(node);
    });
  let node: Object3D | null = ray.intersectObjects(meshes, false)[0]?.object;
  while (node && !models.has(node)) node = node.parent;
  return node ? models.get(node) : undefined;
}
