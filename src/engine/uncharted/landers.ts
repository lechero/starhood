import { AdditiveBlending, Group, Matrix4, Sprite, SpriteMaterial, Vector3, type Texture } from 'three';
import { TAU } from '~/lib/astro/constants';
import type { RockForm, V3 } from '~/lib/uncharted/rock-form';
import { disposeModel, Parts } from '../outposts/parts';

// Her three prospector drones, in metres. Each comes down on a sign, sets three
// feet on the rock and drives a hammer into it. Every blow runs out through the
// ground as a ring, and what comes back early was a vein.

export const LANDERS = 3;
/** Seconds to come down, and to lift off again. */
const DOWN = 3.4,
  UP = 1.7,
  /** Seconds from one blow to the next. The three of them take turns. */
  BLOW = 2.7;
const ease = (t: number) => t * t * (3 - 2 * t);

/** The way out of the ground at a direction, over the lumps rather than off a single one. */
export function groundUp(form: Pick<RockForm, 'at'>, way: V3, out = new Vector3()) {
  const d = new Vector3(...way).normalize(), a = new Vector3(), b = new Vector3();
  a.crossVectors(d, Math.abs(d.z) > 0.8 ? b.set(1, 0, 0) : b.set(0, 0, 1)).normalize();
  b.crossVectors(d, a);
  const at = (x: number, y: number) => new Vector3(...form.at(d.x + x * a.x + y * b.x, d.y + x * a.y + y * b.y, d.z + x * a.z + y * b.z));
  const across = at(0.07, 0).sub(at(-0.07, 0)), up = at(0, 0.07).sub(at(0, -0.07));
  out.crossVectors(across, up).normalize();
  if (out.dot(d) < 0) out.negate();
  // Leaning a little towards straight out, so none lies on its side.
  out.lerp(d, 0.35).normalize();
  // On the steepest ground it digs its feet in on one side, and stands no flatter than this.
  const away = a.set(...form.at(d.x, d.y, d.z)).normalize(), stands = out.dot(away), least = 0.56;
  if (stands < least) out.addScaledVector(away, -stands).setLength(Math.sqrt(1 - least * least)).addScaledVector(away, least);
  return out;
}

const pale = 0xe6edf4, slate = 0x33424f, steel = 0x94a9c2, amber = 0xffb347, orange = 0xe58a2c, ice = 0xbfeaff;
/** One of them: a drum on three legs, a mast, an eye, and the hammer under it. Its feet are at zero. */
export function lander() {
  const p = new Parts();
  p.disc(0, 0, 1.28, 0.62, 0.5, pale);
  p.disc(0, 0, 1.3, 0.66, 0.16, orange);
  p.disc(0, 0, 1.62, 0.44, 0.2, slate);
  p.sphere(0, 0, 1.72, 0.36, 0.36, 0.2, pale);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3, x = Math.cos(a), y = Math.sin(a);
    p.beam([x * 0.5, y * 0.5, 1.34], [x * 1.18, y * 1.18, 0.82], 0.07, steel);
    p.beam([x * 1.18, y * 1.18, 0.82], [x * 1.46, y * 1.46, 0.1], 0.06, steel);
    p.beam([x * 0.5, y * 0.5, 1.08], [x * 1.18, y * 1.18, 0.82], 0.04, slate);
    p.disc(x * 1.46, y * 1.46, 0.05, 0.26, 0.1, slate);
    // A jet between every two legs.
    const b = a + TAU / 6;
    p.disc(Math.cos(b) * 0.6, Math.sin(b) * 0.6, 1.0, 0.13, 0.24, slate);
    p.disc(Math.cos(b) * 0.6, Math.sin(b) * 0.6, 0.86, 0.1, 0.05, ice, true);
    p.radial(0, 0, 1.44, 0.63, b, 0.06, 0.34, 0.1, amber, true);
  }
  p.beam([-0.2, 0.1, 1.8], [-0.28, 0.14, 2.9], 0.03, steel);
  p.sphere(-0.28, 0.14, 2.94, 0.08, 0.08, 0.08, 0xff5140, true);
  p.disc(0.2, -0.12, 1.96, 0.2, 0.05, steel);
  return p.build('Lander');
}
/** What it strikes the ground with. */
export function hammer() {
  const p = new Parts();
  p.disc(0, 0, 0.62, 0.11, 0.9, steel);
  p.disc(0, 0, 0.16, 0.2, 0.18, orange);
  return p.build('Hammer');
}

/** What the ground has to know to show the blows: where each drone stands, whether it strikes, and how long ago. */
export const echoUniforms = () => ({
  postAt: { value: Array.from({ length: LANDERS }, () => new Vector3()) },
  /** 1 while a drone listens, 0 when nobody stands there. */
  postOn: { value: [0, 0, 0] },
  /** How far into the time between two blows each of them is, 0 to 1. */
  postBlow: { value: [0, 0, 0] },
  /** How far a ring runs before it is lost, in metres. */
  reach: { value: 100 },
  /** How fine the rings are drawn: 1 with the whole rock in sight, less for an eye close to the ground. */
  ringScale: { value: 1 },
});
export type EchoUniforms = ReturnType<typeof echoUniforms>;
/** Added to the ground’s own light. It needs the place on the rock in `vScan`, as the scouts do. */
export const echoShader = {
  head: `uniform vec3 postAt[${LANDERS}]; uniform float postOn[${LANDERS}], postBlow[${LANDERS}], reach, ringScale;
    float echoes(vec3 p, float wide){
      float seen=0.; wide*=ringScale;
      for(int i=0;i<${LANDERS};i++){
        if(postOn[i]<=0.)continue;
        float d=distance(p,postAt[i]), far=postBlow[i]*reach, fade=exp(-2.6*postBlow[i])*smoothstep(1.,.82,postBlow[i]);
        // A hard front, two softer ones close behind it, and the warm ground at the foot.
        seen+=postOn[i]*(fade*(smoothstep(wide,0.,abs(d-far))+.5*smoothstep(wide*1.5,0.,abs(d-far*.86))+.28*smoothstep(wide*2.,0.,abs(d-far*.7)))+.32*exp(-d*d/(reach*reach*.0016*ringScale*ringScale)));
      }
      return seen;
    }`,
  light: `
    totalEmissiveRadiance+=vec3(1.,.63,.2)*echoes(vScan,reach*.02);`,
};

/** The drones of one rock. `ways` are the signs, by the numbers they are sent to. `size` draws them larger than life on a model of the rock. */
export function makeLanders(form: Pick<RockForm, 'half' | 'at'>, ways: V3[], dot: Texture, size = 1) {
  const root = new Group(), echo = echoUniforms();
  root.name = 'Landers';
  echo.reach.value = 1.5 * Math.max(...form.half);
  const glow = new SpriteMaterial({ map: dot, color: 0xffc069, transparent: true, blending: AdditiveBlending, depthWrite: false }),
    jet = new SpriteMaterial({ map: dot, color: 0xa9e4ff, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const posts = Array.from({ length: LANDERS }, () => {
    const body = lander(), foot = hammer(), spark = new Sprite(glow), flare = new Sprite(jet);
    spark.position.z = 1.5;
    flare.position.z = 0.5;
    flare.scale.setScalar(3.6);
    body.add(foot, spark, flare);
    body.scale.setScalar(size);
    body.visible = false;
    root.add(body);
    return { body, foot, spark, flare, at: new Vector3(), up: new Vector3(0, 0, 1), on: undefined as number | undefined, since: 0, left: undefined as number | undefined };
  });
  const turn = new Matrix4(), x = new Vector3(), y = new Vector3();
  function settleOn(post: (typeof posts)[number], n: number) {
    post.on = n;
    post.left = undefined;
    post.at.set(...form.at(...ways[n]));
    groundUp(form, ways[n], post.up);
    x.crossVectors(Math.abs(post.up.z) > 0.9 ? y.set(0, 1, 0) : y.set(0, 0, 1), post.up).normalize();
    y.crossVectors(post.up, x);
    post.body.quaternion.setFromRotationMatrix(turn.makeBasis(x, y, post.up));
  }
  return {
    root,
    echo,
    /** The one that faces this way most: where it stands, and which way is up there. */
    facing(way: Vector3) {
      return posts.filter((post) => post.on !== undefined).sort((a, b) => b.up.dot(way) - a.up.dot(way))[0];
    },
    /**
     * Put them where they are at a moment of the view. `spots` are the signs they were sent to, or nothing. They come down when we
     * see them sent, unless they were `down` already, and lift off when they are done. She lies the way `from` points.
     */
    stand(spots: number[] | undefined, clock: number, from: Vector3, still: boolean, down = false) {
      let moving = false;
      posts.forEach((post, i) => {
        const n = spots?.[i];
        if (n !== undefined && ways[n] && (post.on !== n || post.left !== undefined)) {
          settleOn(post, n);
          post.since = clock - (down || still ? 99 : -0.35 * i);
        } else if (n === undefined && post.on !== undefined && post.left === undefined) post.left = clock;
        const t = clock - post.since, gone = post.left === undefined ? 0 : still ? 1 : Math.min(1, (clock - post.left) / UP);
        if (gone >= 1) post.on = undefined;
        post.body.visible = post.on !== undefined && t > 0;
        const fall = still ? 1 : Math.min(1, Math.max(0, t) / DOWN), high = (1 - ease(fall)) ** 1.5 + gone ** 2;
        const far = 0.9 * echo.reach.value;
        post.body.position.copy(post.at).addScaledVector(post.up, high * far).addScaledVector(from, high * high * far * 0.6);
        const stands = post.body.visible && fall === 1 && !gone;
        // No blow while the clock of the view is still: the ground then shows one ring half way out.
        const beat = still ? 0.4 : ((t - DOWN) / BLOW + i / LANDERS) % 1;
        echo.postAt.value[i].copy(post.at);
        echo.postOn.value[i] = stands ? (still ? 1 : Math.min(1, (t - DOWN) / 0.6)) : 0;
        echo.postBlow.value[i] = Math.max(0, beat);
        // The hammer is drawn up slowly and comes down at once.
        post.foot.position.z = stands && !still ? 0.34 * Math.max(0, beat - 0.35) : 0.1;
        post.flare.visible = post.body.visible && (fall < 1 || gone > 0);
        if (post.flare.visible) post.flare.scale.setScalar(3.2 + 0.7 * Math.sin(clock * 37 + i));
        moving ||= post.body.visible;
      });
      return moving;
    },
    /** Never less than a few pixels of light, however far off. `per` is what a pixel covers at a metre's distance. */
    shine(eye: Vector3, per: number) {
      for (const { body, spark } of posts) spark.scale.setScalar(Math.max(1.6, (body.position.distanceTo(eye) * per * 13) / size));
    },
    dispose() {
      disposeModel(root);
      glow.dispose();
      jet.dispose();
    },
  };
}
