import {
  Color,
  Mesh,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Flights } from '../sortie';
import { thrustPorts } from '../fittings';
import { illuminate } from '../power-lights';
import { metresPerUnit, section } from '../shell';
import { roomSystem, seatSystem } from '../systems';
import type { SystemId } from '../../../lib/flight/aurora/manifest';
import { subdivideStops, ZoomGesture, zoomHint, type ZoomHint } from '../../ship-zoom';
import { modelNear, OrbitInput } from '../../camera';
import { shipOrbit } from '../../ship-transit';
import { makeGlowTexture } from '../../textures';
import { createSky } from '../../sky';
import { bridgeModel, cabinLift } from './bridge';
import { cutaway } from './cutaway';
import { cores, engineHall, hall } from './engineering';
import { decks, stations, engineSpaces, hangar, isHighBay, roomFloor, well } from './layout';
import { cabinMaterial, crownDeck, deckPlan, deckSlice } from './rooms';
import {
  bridgeIndex,
  closer,
  engineering,
  engineeringSpace,
  findRoom,
  landmarks,
  parentOf,
  type InteriorFocus,
} from './navigation';
import type { Instruments } from './telemetry';

/** Draws for the deck, and says whether the next frame will differ. `ambient` may come at the pace of a small device. */
export type InteriorFrame = (renderer: WebGLRenderer, dt: number, reduced: boolean) => boolean | 'ambient';
interface Tag {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
type State = {
  focus: InteriorFocus;
  labels: boolean;
  open: boolean;
  flights: Flights;
  data: Instruments;
  highlight?: number;
};

// A deck plan shows the hull from its own level down, so frame the run of
// keel that lies below it. Only the lowest decks are shorter than the ship.
const reach = decks.map((d) => {
  const frames = Array.from({ length: 237 }, (_, n) => n - 118).filter((x) => section(x).bottom < d.z);
  return { aft: frames[0], fore: frames.at(-1)! };
});
// The plant from the thrust ports to the forward end of the reactor hall,
// and the height of a core from G deck to its dome.
const plantMid = (Math.min(...thrustPorts.map((port) => port.x)) + hall.fore) / 2,
  wellMid = (well.aft + well.fore) / 2,
  hallFloor = decks[engineSpaces[0].deck].z;
const crownOf = (name: string) => cores.find((core) => core.room.name === name)?.crown ?? 0;
// Abaft the crown deck the main hangar lies open under an A deck plan.
const hangarWell = { aft: hangar.aft, fore: Math.min(hangar.fore, crownDeck.aft), half: hangar.half };
const hangarMid = (hangarWell.aft + hangarWell.fore) / 2,
  hangarRoom = findRoom('Main hangar');

const seated = (f: InteriorFocus) => f.level === 'station' || f.level === 'bridge';
const berth = (f: InteriorFocus) => (f.level === 'room' ? decks[f.deck].rooms[f.room] : undefined);
const inBay = (f: InteriorFocus) => {
  const room = berth(f);
  return !!room && (isHighBay(room) || room.fitting === 'fighter' || room.fitting === 'catapult');
};

export function interiorView(
  canvas: HTMLCanvasElement,
  read: () => State,
  go: (next?: InteriorFocus) => void,
  activate: () => void,
  wake: () => void,
  reportHint: (hint?: ZoomHint) => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.019, 2000);
  const ctx = canvas.getContext('2d')!,
    skin = cabinMaterial();
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.group.scale.setScalar(10);
  sky.setOpacity(0.83);
  const vessel = cutaway(dot),
    plant = engineHall(dot),
    bridge = bridgeModel(wake);
  bridge.root.rotation.z = -Math.PI / 2;
  // The bridge is modelled in metres and stands at true size on the floor
  // of its citadel.
  bridge.root.position.set(decks[0].rooms[bridgeIndex].x, 0, decks[0].z + cabinLift);
  bridge.root.scale.setScalar(1 / metresPerUnit);
  bridge.root.updateMatrixWorld();
  scene.add(sky.group, vessel.root, plant.root, bridge.root);
  const picker = new Raycaster(),
    cursor = new Vector2(),
    point = new Vector3(),
    floor = new Plane(new Vector3(0, 0, 1), 0),
    flightLevel = new Plane(new Vector3(0, 0, 1), -decks[1].z);
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  const gesture = new ZoomGesture();
  let stops: number[] = [];
  function requestZoom(delta: number, fresh: boolean, discrete: boolean) {
    if (!focus) return;
    const distance = gesture.request(stops, input.requestedDistance, delta, fresh, discrete);
    const next = delta > 0 ? parentOf(focus) : target(focus, hover);
    const destination = next ? locationName(next) : delta > 0 ? 'Ship' : undefined;
    reportHint(zoomHint(stops, distance, delta, destination));
    input.zoomTo(distance);
  }
  input.onZoom = requestZoom;
  function locationName(f: InteriorFocus) {
    switch (f.level) {
      case 'stack':
        return 'Decks';
      case 'deck':
        return 'Deck ' + decks[f.deck].id;
      case 'bridge':
        return 'Bridge';
      case 'station':
        return stations[f.station].name;
      case 'room':
        return decks[f.deck].rooms[f.room].name;
    }
  }
  let focus: InteriorFocus | undefined, hover: number | undefined;
  let plan: Mesh | undefined, plate: Mesh | undefined;
  let previousSection: number | undefined;
  let tags: Tag[] = [];
  const resize = new ResizeObserver(wake);
  resize.observe(canvas);
  const start = new Vector3(),
    prior = new Quaternion(),
    pivot = new Vector3();
  let startNear = camera.near,
    travel = 1,
    entering = false;
  function clearPlans() {
    for (const mesh of [plan, plate])
      if (mesh) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    plan = plate = undefined;
  }
  function switchLevel(next: InteriorFocus, reduced: boolean) {
    const from = focus;
    focus = next;
    hover = undefined;
    tags = [];
    canvas.style.cursor = '';
    const seat = next.level === 'station',
      room = berth(next);
    const machinery = engineeringSpace(next);
    let azimuth = -0.46,
      polar = 0.83;
    entering =
      !!from &&
      (from.level === 'stack' || from.level === 'deck') &&
      (seat || next.level === 'room' || next.level === 'bridge');
    travel = !reduced && from && !(from.level === 'station' && next.level === 'station') ? 0 : 1;
    previousSection = entering && from?.level === 'deck' && travel === 0 ? from.deck : undefined;
    if (previousSection === undefined) clearPlans();
    startNear = camera.near;
    start.copy(camera.position);
    prior.copy(camera.quaternion);
    if (next.level === 'stack') {
      azimuth = -0.47;
      polar = 0.89;
    } else if (next.level === 'deck') {
      azimuth = -0.095;
      polar = 0.42;
      const deck = decks[next.deck];
      plan = new Mesh(deckPlan(deck), skin);
      plate = new Mesh(deckSlice(next.deck), skin);
      plan.position.z = plate.position.z = deck.z;
      scene.add(plan, plate);
      floor.constant = -deck.z;
    } else if (next.level === 'bridge' || seat) {
      azimuth = seat ? stations[next.station].angle : 0;
      polar = seat ? (next.station === 0 ? 1.52 : 1.24) : 0.98;
    } else if (machinery) {
      const angle = machinery.room.fitting === 'plant' ? -0.64 : -0.37;
      const overview = machinery.room.name === 'Main engineering';
      azimuth = overview ? -0.57 : machinery.room.y > 0 ? Math.PI - angle : angle;
      polar = overview ? 0.88 : machinery.room.fitting === 'plant' ? 0.67 : 0.81;
    } else if (inBay(next)) {
      azimuth = room?.fitting === 'catapult' ? 0.62 : -0.69;
      polar = 0.76;
    } else if (room) {
      // Keep the previous deck in place until the camera reaches the room.
      if (previousSection === undefined) showRoom(decks[next.deck], room);
    }
    input.minDistance = seat ? 0.58 : room ? 0.36 : 0.61;
    input.maxDistance = 1.54;
    gesture.reset();
    stops = subdivideStops([input.minDistance, 1, input.maxDistance], 1.13);
    reportHint();
    input.setAngles(azimuth, polar);
    input.setDistance(reduced || travel === 0 ? 1 : 1.14);
    input.zoomTo(1);
  }

  function showRoom(d: (typeof decks)[number], room: (typeof d.rooms)[number]) {
    plan = new Mesh(deckPlan(d, room), skin);
    plan.position.set(room.x, room.y, roomFloor(d, room));
    scene.add(plan);
  }

  function target(f: InteriorFocus, i?: number): InteriorFocus | undefined {
    if (f.level === 'stack' && i !== undefined) return landmarks[i]?.target;
    if (engineeringSpace(f)) {
      if (i === undefined) return;
      const part = engineSpaces[i];
      return part ? { level: 'room', deck: part.deck, room: part.index } : undefined;
    }
    if (f.level === 'deck' && i !== undefined && i < 0) return i === -1 ? engineering : hangarRoom;
    return closer(f, i);
  }
  function pick(e: MouseEvent) {
    if (!focus || travel < 0.94) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const tag = tags.find((t) => Math.abs(t.x - x) <= t.w / 2 && Math.abs(t.y - y) <= t.h / 2);
    if (tag) return tag.index;
    cursor.set((2 * x) / rect.width - 1, 1 - (2 * y) / rect.height);
    picker.setFromCamera(cursor, camera);
    if (focus.level === 'stack') {
      const hit = picker.intersectObjects([vessel.hull, plant.root, bridge.root], true)[0];
      if (!hit) return;
      const p = hit.point;
      let index = 0,
        dist = Infinity;
      landmarks.forEach((v, i) => {
        const d = Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z);
        if (d < dist) {
          dist = d;
          index = i;
        }
      });
      return index;
    }
    if (focus.level === 'deck' && picker.ray.intersectPlane(floor, point)) {
      const d = decks[focus.deck];
      const i = d.rooms.findIndex((r) => Math.abs(point.x - r.x) < r.w / 2 && Math.abs(point.y - r.y) < r.h / 2);
      if (i >= 0) return i;
      if (focus.deck < 7 && point.x >= well.aft && point.x <= well.fore && Math.abs(point.y) < well.half) return -1;
      // The hangar floor is a deck below an A deck plan, so find it there.
      if (
        focus.deck === 0 &&
        picker.ray.intersectPlane(flightLevel, point) &&
        point.x > hangarWell.aft &&
        point.x < hangarWell.fore &&
        Math.abs(point.y) < hangarWell.half
      )
        return -2;
    }
    if (engineeringSpace(focus)) {
      const hit = picker
        .intersectObject(plant.root, true)
        .find(({ object }) => object.visible && object instanceof Mesh);
      if (!hit) return;
      const p = hit.point;
      const i = engineSpaces.findIndex(
        ({ room: r }) => Math.abs(p.x - r.x) < r.w * 0.56 && Math.abs(p.y - r.y) < r.h * 0.56,
      );
      return i < 0 ? undefined : i;
    }
    if (seated(focus)) {
      const hit = picker.intersectObjects(bridge.consoles, true)[0];
      if (hit) {
        const index = bridge.consoles.findIndex((c) => c === hit.object || c === hit.object.parent);
        if (focus.level === 'station' && focus.station === index && hit.object === bridge.consoles[index]) return;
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
    } else {
      const next = target(focus, i);
      if (next) go(next);
    }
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
    if (focus !== f) switchLevel(f, reduced);
    const crossing = gesture.take(input.distance, input.requestedDistance);
    if (crossing === 'near') {
      const deeper = target(f, hover);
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
    const selected = hover ?? (f.level === 'stack' || engineeringSpace(f) ? undefined : state.highlight);
    const { azimuth } = input;
    const distance = gesture.display(input.distance, dt, reduced);
    const seat = f.level === 'station',
      aspect = w / h,
      room = berth(f);
    const engine = engineeringSpace(f),
      gallery = inBay(f);
    const full = f.level === 'stack';
    const deck = f.level === 'deck' ? f.deck : undefined;
    const polar = seat ? Math.min(2, Math.max(0.35, input.polar)) : Math.min(full ? 1.52 : 1.37, input.polar);
    const seatFov = Math.max(66, (Math.atan(1.05 / aspect) * 360) / Math.PI);
    camera.fov = seat ? Math.min(112, seatFov * distance) : 38;
    camera.aspect = aspect;
    shipOrbit(azimuth, polar, camera.quaternion);
    let near = 0.019;
    if (seat) {
      const st = stations[f.station],
        back = f.station === 0 ? 0.19 : 0.36;
      camera.position.set(
        st.x + back * Math.sin(st.angle),
        st.y - back * Math.cos(st.angle),
        f.station === 0 ? 2.16 : 1.56,
      );
    } else {
      pivot.set(0, 0, 0);
      let span: number;
      if (full || deck !== undefined) {
        const { aft, fore } = deck === undefined ? { aft: -118, fore: 118 } : reach[deck];
        const keel = (fore - aft) * 1.09;
        if (full) pivot.x = -9;
        if (deck !== undefined) pivot.set((aft + fore) / 2, 0, decks[deck].z);
        const turn = Math.abs(Math.sin(azimuth));
        span = Math.max((full ? 133 : 100) + turn * turn * 115, (keel * 1.1) / aspect);
      } else if (f.level === 'bridge') {
        pivot.set(0, 0.1, 1.22);
        span = Math.max(13.9, 14.4 / aspect);
      } else if (engine) {
        const { x, y, name, fitting } = engine.room;
        const overview = name === 'Main engineering';
        const core = fitting === 'reactor' ? (hallFloor + crownOf(name)) / 2 : 0;
        pivot.set(overview ? plantMid : x, overview ? 0 : y, overview ? 2 : core);
        span = overview ? Math.max(82, 110 / aspect) : Math.max(43, 45 / aspect);
      } else if (gallery && room) {
        // A bay stands on B deck, or on the apron plate outside the locks.
        const high = isHighBay(room);
        pivot.set(room.x, room.y, roomFloor(decks[f.deck], room) + (high ? 0.6 : 1.1));
        span = Math.max(room.h + room.w * 0.5 + 8, (room.w + room.h * 0.6 + 8) / aspect);
      } else if (room) {
        pivot.set(room.x, room.y, decks[f.deck].z + 0.87);
        span = Math.max(room.h + room.w * 0.61 + 5, (room.w + room.h * 0.72 + 4) / aspect);
      } else span = 100;
      const radius = (span * distance) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      near = Math.max(near, modelNear(seated(f) ? radius / metresPerUnit : radius));
      camera.position
        .set(0, 0, radius)
        .applyQuaternion(camera.quaternion)
        .add(pivot);
    }
    if (seated(f)) {
      camera.position.applyMatrix4(bridge.root.matrixWorld);
      camera.quaternion.premultiply(bridge.root.quaternion);
    }
    travel = Math.min(1, travel + dt / (seat ? 0.67 : 0.91));
    if (travel < 1) {
      const ease = 1 - (1 - travel) ** 3;
      camera.position.lerp(start, 1 - ease);
      camera.quaternion.slerp(prior, 1 - ease);
      near = startNear + (near - startNear) * ease;
    }
    camera.near = near;
    camera.far = Math.max(2000, camera.position.length() + 150);
    camera.updateProjectionMatrix();
    const enteringHull = entering && travel < 0.51;
    if (previousSection !== undefined && !enteringHull) {
      previousSection = undefined;
      clearPlans();
      if (f.level === 'room' && room && !engine && !gallery) showRoom(decks[f.deck], room);
    }
    const open = (full && state.open) || (enteringHull && previousSection === undefined);
    vessel.root.visible = full || deck !== undefined || gallery || enteringHull;
    if (vessel.root.visible) {
      if (state.data.grid) illuminate(vessel.hull.material, state.data.grid);
      vessel.show(deck ?? previousSection, open, gallery && !enteringHull);
      const { eagles, stands } = state.flights;
      vessel.equip(state.data.grid?.wing ?? 'eagle', eagles.wing?.aboard ?? stands, !eagles.wing);
      vessel.craft.update(state.flights, 0, state.data.grid?.wing);
    }
    plant.root.visible = open || (!!engine && previousSection === undefined);
    if (plant.root.visible) {
      const close = engine && engine.room.name !== 'Main engineering';
      // Outside a maintenance gallery, lift that wall out of the way.
      const cutSide = close && Math.abs(camera.position.y) > hall.half - 0.8 ? Math.sign(camera.position.y) : 0;
      plant.update(dt, state.data.drive, reduced, cutSide, state.data.grid);
    }
    bridge.root.visible = open || seated(f) || deck === 0;
    bridge.ceiling.visible = seat && travel > 0.8;
    const pending = bridge.root.visible && bridge.refresh(state.data);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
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
      if ((!state.labels && !active) || travel < 0.8) return;
      point.set(x, y, z);
      if (f.level === 'bridge') point.applyMatrix4(bridge.root.matrixWorld);
      point.project(camera);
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

    function condition(id: SystemId, normal: number) {
      const r = state.data.grid?.rows[id];
      return !r || r.status === 'Online' ? normal : r.online ? 0xffab5b : 0xff8279;
    }
    if (full) {
      for (const [i, p] of landmarks.entries()) {
        if (compact && i > 2) continue;
        label(i, p.x, p.y, p.z, p.name, p.color, (i === 4 || i === 2 || i === 5 ? 1 : -1) * (compact ? 39 : 73), true);
      }
    } else if (engine) {
      for (const [i, { room: r }] of engineSpaces.entries()) {
        const core = r.fitting === 'reactor';
        if (r.name === 'Main engineering') continue;
        if (engine.room.name !== 'Main engineering' && r !== engine.room) continue;
        if (compact && !core && engine.room.name === 'Main engineering' && i !== 0) continue;
        label(
          i,
          r.x,
          r.y,
          core ? crownOf(r.name) + 0.4 : 4.5,
          compact ? r.name.replace('Reactor ', 'R').replace('Drive ', 'D') : r.name,
          condition(roomSystem.get(r.name)!, core ? 0x74e9ff : 0xffbc66),
          core ? (r.y > 0 ? -36 : 25) : 26,
          true,
        );
      }
    } else if (f.level === 'deck') {
      const d = decks[f.deck],
        main = f.deck === 0 ? bridgeIndex : f.deck === hangarRoom.deck ? hangarRoom.room : -1;
      // A fighter bay carries its tag over the outer row of stands, clear of
      // the hangar between the two.
      const tag = (r: (typeof d.rooms)[number], i: number) =>
        label(
          i,
          r.x,
          r.fitting === 'fighter' ? r.y + (Math.sign(r.y) * r.h) / 4 : r.y,
          roomFloor(d, r) + 1.55,
          r.name,
          condition(roomSystem.get(r.name)!, d.color),
          0,
          i === main || i === selected,
        );
      // The room in hand and the principal room of the deck keep their tags
      // ahead of the wells that open below it.
      const first = [selected, main].filter((i, n, list) => i !== undefined && i >= 0 && list.indexOf(i) === n) as number[];
      for (const i of first) tag(d.rooms[i], i);
      if (f.deck < 6) label(-1, wellMid, 0, d.z + 1, 'Reactor wells', 0x66e8ff, 0, true);
      if (f.deck === 0) label(-2, hangarMid, 0, decks[1].z + 1, 'Hangar • B deck', 0xffbe61, 34, true);
      const rooms = d.rooms.map((r, i) => ({ r, i })).sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h);
      for (const { r, i } of rooms) if (!first.includes(i)) tag(r, i);
    } else if (f.level === 'bridge') {
      const list = stations
        .map((st, i) => ({ i, st }))
        .sort((a, b) => Number(b.i === selected) - Number(a.i === selected));
      for (const { st, i } of list)
        label(
          i,
          st.x,
          st.y,
          1.42,
          compact || i > 7 ? st.code : st.name,
          condition(seatSystem[st.code], st.color),
          -29,
          i === 0 || i === selected,
        );
    }
    return moving || gesture.moving || !!pending || travel < 1 || (!!engine && !reduced);
  };
  return {
    render,
    zoom: (direction: 'in' | 'out', repeat = false) => requestZoom(direction === 'in' ? -1 : 1, !repeat, true),
    reset() {
      gesture.reset();
      focus = undefined;
      wake();
    },
    top() {
      gesture.reset();
      reportHint();
      input.turnTo(0, 0);
      input.zoomTo(1);
    },
    dispose() {
      resize.disconnect();
      input.dispose();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', move);
      canvas.removeEventListener('click', click);
      clearPlans();
      vessel.dispose();
      plant.dispose();
      bridge.dispose();
      skin.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
