import { BufferAttribute, CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, type Vector3 } from 'three';
import { writer } from './fresh-buffer';

// Names beside things in the scene, all in one draw. They keep their size on
// the screen, and nothing stands in front of them: a ship behind a station is
// still somewhere.

const ROW = 44, WIDE = 512, TALL = 22;
/** The names it has room for. */
export const MOST_TAGS = 24;

export function nameTags(accent = '#3fd0bd') {
  const canvas = typeof document === 'undefined' ? undefined : document.createElement('canvas'), pen = canvas?.getContext('2d') ?? undefined;
  if (canvas) [canvas.width, canvas.height] = [WIDE, ROW * MOST_TAGS];
  const map = canvas && new CanvasTexture(canvas);
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new InstancedBufferAttribute(new Float32Array(MOST_TAGS * 3), 3).setUsage(DynamicDrawUsage);
  const tag = new InstancedBufferAttribute(new Float32Array(MOST_TAGS * 3), 3).setUsage(DynamicDrawUsage);
  shape.setAttribute('at', at);
  shape.setAttribute('tag', tag);
  shape.instanceCount = 0;
  const places = writer(at), kinds = writer(tag);
  const material = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { map: { value: map }, view: { value: new Vector2(1, 1) } },
    vertexShader: `
      attribute vec3 at, tag;
      uniform vec2 view;
      varying vec2 spot;
      varying float ink;
      void main(){
        // tag: which row of the sheet, how wide in pixels, how strong.
        spot=vec2(position.x*tag.y/${(WIDE / 2).toFixed(1)},1.-(tag.x+1.-position.y)/${MOST_TAGS.toFixed(1)});
        ink=tag.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
        gl_Position.xy+=(vec2(position.x*tag.y-tag.y*.5,position.y*${TALL.toFixed(1)}+9.))*2./view*gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 spot;
      varying float ink;
      void main(){ vec4 c=texture2D(map,spot); gl_FragColor=vec4(c.rgb,c.a*ink); if(gl_FragColor.a<.01)discard; }`,
  });
  const mesh = new Mesh(shape, material);
  mesh.name = 'Name tags';
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  mesh.onBeforeRender = (renderer) => { renderer.getSize(material.uniforms.view.value); };
  const rows = new Map<string, { row: number; wide: number }>();
  function rowOf(name: string) {
    let found = rows.get(name);
    if (found || !pen) return found ?? { row: 0, wide: 60 };
    // A full sheet begins again: whoever is still here is written anew.
    if (rows.size >= MOST_TAGS) {
      rows.clear();
      pen.clearRect(0, 0, WIDE, ROW * MOST_TAGS);
    }
    const row = rows.size, y = row * ROW;
    pen.font = '600 24px Geist, system-ui, sans-serif';
    const wide = Math.min(WIDE, Math.ceil(pen.measureText(name).width) + 38);
    pen.clearRect(0, y, WIDE, ROW);
    pen.fillStyle = 'rgba(8,13,20,.78)';
    pen.beginPath();
    pen.roundRect(1, y + 3, wide - 2, ROW - 6, 9);
    pen.fill();
    pen.fillStyle = accent;
    pen.fillRect(10, y + 12, 5, ROW - 24);
    pen.fillStyle = '#f2efe6';
    pen.textBaseline = 'middle';
    pen.fillText(name, 24, y + ROW / 2 + 1, WIDE - 36);
    map!.needsUpdate = true;
    rows.set(name, (found = { row, wide: wide / 2 }));
    return found;
  }
  return {
    mesh,
    /** How wide the tag of a name is on the screen, in pixels, and how tall. */
    size: (name: string) => [rowOf(name).wide, TALL] as const,
    /** Puts the tags over these places, in the frame the mesh is in. */
    show(list: readonly { name: string; at: Vector3; ink?: number }[]) {
      const n = Math.min(MOST_TAGS, list.length);
      for (let i = 0; i < n; i++) {
        const { name, at: p, ink = 1 } = list[i], { row, wide } = rowOf(name);
        places.put(i, p.x, p.y, p.z);
        kinds.put(i, row, wide, ink);
      }
      shape.instanceCount = n;
      mesh.visible = n > 0;
      places.send(n);
      kinds.send(n);
    },
    dispose() {
      shape.dispose();
      material.dispose();
      map?.dispose();
    },
  };
}
