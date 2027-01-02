// The half of scripts/uncharted-far-stations.ts that runs in the browser.
import { AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Mesh, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, SRGBColorSpace, Scene, SphereGeometry, TextureLoader, Vector3, WebGLRenderer } from 'three';
import { stationScale } from '../src/engine/docking';
import { makeStation, rimRadius } from '../src/engine/orbital-station';
import { facilitiesFor, facilityKey } from '../src/lib/flight/ship-stations';
import { farStationArt } from '../src/lib/uncharted/far-ports';
import { towns } from '../src/lib/uncharted/towns';
import { farTownIds } from '../src/lib/uncharted/types';

const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
/** The picture, and how much finer it is drawn first. */
const [wide, high, fine] = [180, 120, 4];

export async function take() {
  try {
    const canvas = document.createElement('canvas');
    const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(wide * fine, high * fine, false);
    const small = document.createElement('canvas'), pen = small.getContext('2d')!;
    [small.width, small.height] = [wide, high];
    pen.imageSmoothingQuality = 'high';
    const sun = new Vector3(-0.55, -0.5, 0.67).normalize();
    for (const id of farTownIds) {
      const world = towns[id].world, map = await new TextureLoader().loadAsync('/worlds/' + world + '.webp');
      map.colorSpace = SRGBColorSpace;
      for (const [n, port] of facilitiesFor(world).entries()) {
        const scene = new Scene(), station = makeStation({ twinArms: true }), size = rimRadius(port) * stationScale(port);
        scene.background = new Color(0x04070d);
        station.show(port);
        station.sunlight.copy(sun);
        scene.add(station.mesh);
        // Each from a side of its own, a little from above, with the world low on the right.
        const turn = 0.75 + (n % 4) * 0.35, eye = new Vector3(Math.sin(turn), -Math.cos(turn), 0.42).normalize();
        const camera = new PerspectiveCamera(36, wide / high, size / 50, size * 400);
        camera.up.set(0, 0, 1);
        station.mesh.geometry.computeBoundingSphere();
        const ball = station.mesh.geometry.boundingSphere!;
        camera.position.copy(ball.center).addScaledVector(eye, ball.radius * 3.1);
        camera.lookAt(ball.center);
        camera.updateMatrixWorld();
        const side = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        camera.setViewOffset(wide, high, wide * 0.05, high * 0.06, wide, high);
        const globe = new Mesh(new SphereGeometry(ball.radius * 12, 96, 64), new MeshStandardMaterial({ map, roughness: 1 }));
        globe.rotation.x = Math.PI / 2;
        globe.rotation.y = n * 0.8;
        globe.position.copy(ball.center).addScaledVector(eye, -ball.radius * 30).addScaledVector(side, ball.radius * 9).addScaledVector(up, -ball.radius * 14);
        const light = new DirectionalLight(0xffffff, 3.4);
        light.position.copy(sun).multiplyScalar(1000);
        scene.add(globe, light, new AmbientLight(0x8fa8d0, 0.35));
        const dots: number[] = [];
        for (let i = 0; i < 260; i++) {
          const r = (k: number) => { const v = Math.sin(i * 91.7 + k * 47.3 + n) * 43758.5; return v - Math.floor(v); };
          const at = camera.position.clone().addScaledVector(eye, -ball.radius * 90).addScaledVector(side, (r(1) - 0.5) * ball.radius * 110).addScaledVector(up, (r(2) - 0.5) * ball.radius * 80);
          dots.push(at.x, at.y, at.z);
        }
        scene.add(new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(dots, 3)), new PointsMaterial({ color: 0xbfd0e8, size: 3, sizeAttenuation: false })));
        renderer.render(scene, camera);
        // Halved twice, which keeps thin lines.
        const half = document.createElement('canvas');
        [half.width, half.height] = [wide * 2, high * 2];
        half.getContext('2d')!.drawImage(canvas, 0, 0, half.width, half.height);
        pen.drawImage(half, 0, 0, wide, high);
        const blob = await new Promise<Blob>((done) => { small.toBlob((b) => done(b!), 'image/webp', 0.84); });
        await post('name=' + farStationArt(facilityKey(port)).split('/').pop(), blob);
      }
    }
    await post('done=1', '');
  } catch (error) {
    await post('done=1', String((error as Error).stack ?? error));
  }
}
