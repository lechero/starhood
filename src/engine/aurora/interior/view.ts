import {
  CanvasTexture,
  Color,
  Mesh,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { eagleParts, makeEagle } from '../eagles';
import { makePetrel } from '../petrel';
import type { DeckLoad } from '../sortie';
import { ZoomGesture } from '../../ship-zoom';
import { OrbitInput } from '../../camera';
import { shipOrbit } from '../../ship-transit';
import { bridgeModel } from './bridge';
import { decks, stations } from './layout';
import { cabinMaterial, deckPlan, deckSlice, levelZ, parkingSpots } from './rooms';
import { bridgeIndex, closer, parentOf, type InteriorFocus } from './navigation';
import type { Instruments } from './telemetry';

export type InteriorFrame = (renderer: WebGLRenderer, dt: number, reduced: boolean) => boolean;

function blueprint() {
  const page = document.createElement('canvas');
  page.width = 1600;
  page.height = 1024;
  const c = page.getContext('2d')!;
  const wash = c.createRadialGradient(700, 490, 30, 700, 490, 920);
  wash.addColorStop(0, '#132f46');
  wash.addColorStop(0.63, '#071623');
  wash.addColorStop(1, '#020712');
  c.fillStyle = wash;
  c.fillRect(0, 0, page.width, page.height);
  c.fillStyle = '#78bded10';
  for (let i = 0; i < page.width; i += 50) c.fillRect(i, 0, 1, page.height);
  for (let j = 0; j < page.height; j += 50) c.fillRect(0, j, page.width, 1);
  c.fillStyle = '#84bfe84a';
  for (let x = 0; x < page.width; x += 200)
    for (let y = 0; y < page.height; y += 200) {
      c.fillRect(x - 3, y, 7, 1);
      c.fillRect(x, y - 3, 1, 7);
    }
  const map = new CanvasTexture(page);
  map.colorSpace = SRGBColorSpace;
  return map;
}

interface Tag {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
export function interiorView(
  canvas: HTMLCanvasElement,
  read: () => { focus: InteriorFocus; labels: boolean; load: DeckLoad; data: Instruments; highlight?: number },
  go: (next?: InteriorFocus) => void,
  activate: () => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(45, 1, 0.032, 2000);
  camera.up.set(0, 0, 1);
  const bg = blueprint(),
    skin = cabinMaterial(),
    ctx = canvas.getContext('2d')!;
  scene.background = bg;
  const picker = new Raycaster(),
    cursor = new Vector2(),
    point = new Vector3(),
    floor = new Plane(new Vector3(0, 0, 1), 0);
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  const gesture = new ZoomGesture();
  input.onZoom = (delta, fresh, discrete) => {
    const min = input.minDistance, max = input.maxDistance;
    const stops = discrete ? [min, 0.8, 1, 1.22, max] : undefined;
    input.zoomTo(gesture.request({ min, max }, input.requestedDistance, delta, fresh, 0.78, stops));
  };
  let focus: InteriorFocus | undefined, hover: number | undefined;
  let stack: Mesh[] | undefined, plan: Mesh | undefined, bridge: ReturnType<typeof bridgeModel> | undefined;
  let tags: Tag[] = [];
  let eagles: ReturnType<typeof eagleParts> | undefined;
  const petrels: ReturnType<typeof makePetrel>[] = [];
  let occupancy: DeckLoad | undefined;
  const resize = new ResizeObserver(wake);
  resize.observe(canvas);

  function switchLevel(next: InteriorFocus, reduced: boolean, load: DeckLoad) {
    const from = focus;
    focus = next;
    hover = undefined;
    tags = [];
    canvas.style.cursor = '';
    if (plan) {
      scene.remove(plan);
      plan.geometry.dispose();
      plan = undefined;
    }
    if (stack) for (const m of stack) m.visible = false;
    if (bridge) bridge.root.visible = false;
    let azimuth = -0.13,
      polar = 0.49;
    const seated = next.level === 'station';
    if (next.level === 'stack') {
      stack ??= decks.map((_, i) => {
        const m = new Mesh(deckSlice(i), skin);
        m.position.z = levelZ(i);
        scene.add(m);
        return m;
      });
      for (const m of stack) m.visible = true;
      azimuth = -0.36;
      polar = 1.26;
    } else if (next.level === 'bridge' || seated) {
      if (!bridge) {
        bridge = bridgeModel(wake);
        scene.add(bridge.root);
      }
      bridge.root.visible = true;
      bridge.ceiling.visible = seated;
      azimuth = seated ? stations[next.station].angle : 0;
      polar = seated ? (next.station === 0 ? 1.52 : 1.24) : 0.75;
    } else {
      const d = decks[next.deck];
      const only = next.level === 'room' ? d.rooms[next.room] : undefined;
      plan = new Mesh(deckPlan(d, only), skin);
      updateBays(plan, next, load);
      scene.add(plan);
      if (next.level === 'room') {
        azimuth = -0.42;
        polar = 0.82;
      }
    }
    input.minDistance = seated ? 0.58 : next.level === 'room' ? 0.44 : 0.64;
    input.maxDistance = 1.48;
    input.setAngles(azimuth, polar);
    input.setDistance(reduced ? 1 : from && parentOf(from)?.level === next.level ? 0.82 : 1.29);
    input.zoomTo(1);
  }

  function updateBays(mesh: Mesh, f: Extract<InteriorFocus, { level: 'deck' | 'room' }>, load: DeckLoad) {
    occupancy = load;
    mesh.clear();
    const deck = decks[f.deck],
      only = f.level === 'room' ? deck.rooms[f.room] : undefined;
    for (const berth of parkingSpots(deck, load, only)) {
      const eagle = makeEagle((eagles ??= eagleParts()), skin);
      eagle.rig(1, 0);
      eagle.root.position.set(berth.x, berth.y, berth.scale * 1.575 + 0.42);
      eagle.root.scale.setScalar(berth.scale);
      mesh.add(eagle.root);
    }
    const apron = (only ? [only] : deck.rooms).find((r) => r.fitting === 'apron');
    if (!apron) return;
    for (let i = 0; i < load.petrels; i++) {
      const ship = (petrels[i] ??= makePetrel(skin));
      const scale = apron.w * 0.059;
      ship.rig(1, 0);
      ship.root.scale.setScalar(scale);
      ship.root.position.set(
        only ? 0 : apron.x,
        (only ? 0 : apron.y) + (i === 0 && load.leadPetrel ? -1 : 1) * 0.3 * apron.h,
        scale * 1.868 + 0.33,
      );
      mesh.add(ship.root);
    }
  }

  function pick(e: MouseEvent) {
    if (!focus || focus.level === 'room') return;
    const box = canvas.getBoundingClientRect();
    const x = e.clientX - box.left,
      y = e.clientY - box.top;
    const tag = tags.find((t) => Math.abs(t.x - x) <= t.w / 2 && Math.abs(t.y - y) <= t.h / 2);
    if (tag) return tag.index;
    const { clientWidth: w, clientHeight: h } = canvas;
    cursor.set((2 * x) / w - 1, 1 - (2 * y) / h);
    picker.setFromCamera(cursor, camera);
    if (focus.level === 'stack' && stack) {
      const hit = picker.intersectObjects(stack, false)[0];
      if (hit) return stack.findIndex((m) => m === hit.object);
    }
    if (focus.level === 'deck' && picker.ray.intersectPlane(floor, point)) {
      const index = decks[focus.deck].rooms.findIndex(
        (r) => Math.abs(point.x - r.x) < r.w / 2 && Math.abs(point.y - r.y) < r.h / 2,
      );
      if (index >= 0) return index;
    }
    if ((focus.level === 'bridge' || focus.level === 'station') && bridge) {
      const hit = picker.intersectObjects(bridge.consoles, true)[0];
      if (hit) {
        const index = bridge.consoles.findIndex((c) => c === hit.object || c === hit.object.parent);
        // From a seat only a direct hit on its display operates that station.
        if (focus.level === 'station' && index === focus.station && hit.object === bridge.consoles[index]) return;
        if (index !== -1) return index;
      }
    }
  }
  function move(e: PointerEvent) {
    const next = e.buttons || e.type === 'pointerleave' ? undefined : pick(e);
    if (next === hover) return;
    hover = next;
    canvas.style.cursor = hover === undefined ? '' : 'pointer';
    wake();
  }
  function click(e: MouseEvent) {
    const i = pick(e);
    if (i === undefined || !focus) return;
    if (focus.level === 'station') {
      if (focus.station === i) activate();
      else go({ level: 'station', station: i });
    } else go(closer(focus, i));
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', move);
  canvas.addEventListener('click', click);

  const render: InteriorFrame = (renderer, dt, reduced) => {
    const state = read(),
      f = state.focus;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return false;
    if (focus !== f) switchLevel(f, reduced, state.load);
    else if (plan && occupancy !== state.load && (f.level === 'deck' || f.level === 'room'))
      updateBays(plan, f, state.load);
    const crossing = gesture.take(input.distance, input.requestedDistance);
    if (crossing === 'near') {
      const deeper = closer(f, hover);
      if (deeper) {
        go(deeper);
        return true;
      }
    }
    if (crossing === 'far') {
      go(parentOf(f));
      return true;
    }
    const moving = input.update(reduced ? 10 : dt);
    const selected = hover ?? state.highlight;
    const { azimuth, distance } = input;
    const seat = f.level === 'station';
    const polar = seat
      ? Math.min(2, Math.max(0.35, input.polar))
      : Math.min(f.level === 'stack' ? 1.5 : 1.35, input.polar);
    const aspect = w / h;
    // Fit the whole console even on a portrait screen.
    const seatFov = Math.max(66, (Math.atan(1.05 / aspect) * 360) / Math.PI);
    camera.fov = seat ? Math.min(112, seatFov * distance) : f.level === 'stack' ? 20 : 45;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    shipOrbit(azimuth, polar, camera.quaternion);
    if (seat) {
      const st = stations[f.station];
      const back = f.station === 0 ? 0.19 : 0.36;
      camera.position.set(
        st.x + back * Math.sin(st.angle),
        st.y - back * Math.cos(st.angle),
        f.station === 0 ? 2.16 : 1.56,
      );
    } else {
      const size = f.level === 'room' ? decks[f.deck].rooms[f.room] : null;
      const span =
        f.level === 'stack'
          ? Math.max(240, 302 / aspect)
          : f.level === 'deck'
            ? Math.max(93, 153 / aspect)
            : size
              ? Math.max(size.h + size.w * 0.61 + 5, (size.w + size.h * 0.72 + 4) / aspect)
              : Math.max(h < 400 ? 18 : 16, 16 / aspect);
      camera.position
        .set(0, 0, (span * distance) / (2 * Math.tan((camera.fov * Math.PI) / 360)))
        .applyQuaternion(camera.quaternion);
      if (f.level === 'bridge') camera.position.z += 0.95;
      if (f.level === 'room') camera.position.z += 0.75;
    }
    camera.updateMatrixWorld();
    const pending = bridge?.root.visible && bridge.refresh(state.data);
    const gap = Math.min(1.72, Math.max(1, 1.16 / aspect));
    if (f.level === 'stack' && stack)
      for (const [i, m] of stack.entries()) m.position.set(i === selected ? 6 : 0, 0, levelZ(i) * gap);
    const surface = renderer.domElement,
      rect = canvas.getBoundingClientRect(),
      base = surface.getBoundingClientRect();
    const ratio = renderer.getPixelRatio();
    renderer.setViewport(rect.left - base.left, base.bottom - rect.bottom, w, h);
    renderer.render(scene, camera);
    renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    tags = [];
    const compact = w < 620;
    function label(
      index: number,
      x: number,
      y: number,
      z: number,
      name: string,
      accent: number,
      offset: number,
      priority: boolean,
    ) {
      const active = selected === index;
      if (!state.labels && !active) return;
      point.set(x, y, z).project(camera);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) return;
      const px = ((point.x + 1) * w) / 2,
        py = ((1 - point.y) * h) / 2;
      ctx.font = '550 ' + (compact ? 10.5 : 12) + 'px "Geist Variable",sans-serif';
      const width = ctx.measureText(name).width + 18,
        height = compact ? 21 : 24;
      const cx = Math.max(width / 2 + 5, Math.min(w - width / 2 - 5, px)),
        cy = Math.max(16, Math.min(h - 16, py + offset));
      if (
        tags.some(
          (tag) => Math.abs(cx - tag.x) < (width + tag.w) / 2 + 4 && Math.abs(cy - tag.y) < (height + tag.h) / 2 + 3,
        )
      )
        return;
      tags.push({ index, x: cx, y: cy, w: width, h: height });
      const tint = '#' + new Color(accent).getHexString();
      if (offset) {
        ctx.strokeStyle = tint;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = tint;
        ctx.fill();
      }
      ctx.fillStyle = active ? tint : '#03101eee';
      ctx.strokeStyle = tint + (priority || active ? 'df' : '73');
      ctx.beginPath();
      ctx.roundRect(cx - width / 2, cy - height / 2, width, height, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#03101e' : priority ? tint : '#ecf7ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, cx, cy + 0.2);
    }
    if (f.level === 'stack') {
      // Keep all eight deck markers legible even in a short viewport.
      decks.forEach((d, i) =>
        label(i, -98, -15, levelZ(i) * gap, compact ? d.id : d.id + '   ' + d.name, d.color, 0, true),
      );
    } else if (f.level === 'deck') {
      const d = decks[f.deck],
        main = f.deck === 0 ? bridgeIndex : -1;
      const rooms = d.rooms
        .map((r, i) => ({ r, i, rank: i === selected ? 1e6 : i === main ? 1e5 : r.w * r.h }))
        .sort((a, b) => b.rank - a.rank);
      for (const { r, i } of rooms) label(i, r.x, r.y, 1.65, r.name, d.color, 0, i === main || i === selected);
    } else if (f.level === 'bridge') {
      const list = stations
        .map((st, i) => ({ i, st }))
        .sort((a, b) => Number(b.i === selected) - Number(a.i === selected));
      for (const { st, i } of list)
        label(i, st.x, st.y, 1.42, compact || i > 7 ? st.code : st.name, st.color, -29, i === 0 || i === selected);
    }
    return moving || !!pending;
  };
  return {
    render,
    zoom: (factor: number) => input.zoomBy(factor),
    reset() {
      focus = undefined;
      wake();
    },
    top() {
      input.turnTo(0, 0);
      input.zoomTo(1);
    },
    dispose() {
      resize.disconnect();
      input.dispose();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', move);
      canvas.removeEventListener('click', click);
      plan?.geometry.dispose();
      eagles?.body.dispose();
      eagles?.struts.dispose();
      eagles?.wings.forEach((g) => g.dispose());
      petrels.forEach((ship) =>
        ship.root.traverse((m) => {
          if (m instanceof Mesh) m.geometry.dispose();
        }),
      );
      stack?.forEach((m) => m.geometry.dispose());
      bridge?.dispose();
      skin.dispose();
      bg.dispose();
    },
  };
}
