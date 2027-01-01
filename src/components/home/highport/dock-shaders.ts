// The shaders of the dock scene. Colours stay as the painting has them, in
// sRGB from end to end, so a pixel that nothing touches is the painting's own.

const NOISE = /* glsl */ `
  float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise1(float x) { float i = floor(x), f = fract(x); return mix(hash1(i), hash1(i + 1.), f * f * (3. - 2. * f)); }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
  }
  float cloud(vec2 p) { return .54 * noise2(p) + .29 * noise2(p * 2.03 + 17.) + .17 * noise2(p * 4.1 + 5.); }`;

/** The star itself, laid over the painted one: a surface that boils, flames on its edge, and arcs that rise and fall back. */
const STAR = /* glsl */ `
  vec3 heat(float h) {
    vec3 c = mix(vec3(.78, .13, .02), vec3(1., .44, .07), smoothstep(0., .42, h));
    return mix(c, vec3(1., .94, .74), smoothstep(.38, 1., h));
  }
  vec3 burn(vec3 c, vec2 s, float sky) {
    float q = length(s), a = atan(s.x, -s.y), out1 = max(0., q - 1.);
    // The air round it is deep orange, or no flame would show.
    c = mix(c, c * vec3(1., .74, .5) + vec3(.1, .012, 0.), sky * exp(-out1 * 1.5) * .8);
    // Flames lick outwards, long ones and short ones.
    if (q > .9 && q < 2.6) {
      float bend = cloud(vec2(a * 2.6, time * .13)) * 2.4;
      float lick = cloud(vec2(a * 5.2 + bend, q * 1.9 - time * .46));
      float long1 = .55 + .75 * noise2(vec2(a * 2.1 + 9., time * .09));
      float flame = smoothstep(.4, .86, lick * 1.34 - out1 / long1 * 1.05) * smoothstep(.9, 1.02, q);
      c = mix(c, heat(.24 + flame * .5 - out1 * .5), flame * sky * .9);
    }
    // Arcs: each grows out of the edge, hangs there, and thins out.
    for (int i = 0; i < 3; i++) {
      if (q < .97 || (i < 2 && q > 2.2)) continue;
      float n = float(i), span = 11. + n * 3.7, at1 = time / span + n * .47 + .2, seed = floor(at1) + n * 31., u = fract(at1);
      float where = (hash1(seed + 1.) * 2. - 1.) * 1.25, big = .16 + .26 * hash1(seed + 2.);
      bool loose = i == 2;
      if (loose) {
        // The one that an eruption throws off.
        u = burst.x / 5.; where = burst.z; big = .34;
        if (u > 1.) continue;
      }
      float r = loose ? big * (.5 + 5.2 * u) : big * (.35 + .8 * smoothstep(0., .6, u));
      vec2 foot = vec2(sin(where), -cos(where)) * (loose ? .9 + u * 1.5 : .97), d = (s - foot) * vec2(1., loose ? 1. : .86);
      // Counted from above, so that the seam of the angle lies inside the sun.
      float turn = atan(d.x, -d.y);
      // Plasma is never a clean circle: it is drawn out and torn.
      r *= loose ? .78 + .5 * cloud(vec2(turn * 1.7 + seed, time * .22)) : .9 + .22 * noise2(vec2(turn * 2., seed));
      float ring = abs(length(d) - r);
      float wide = (loose ? .16 + .5 * u : .085) * (.55 + .9 * noise2(vec2(turn * 3. + time * .5, seed + time * .2)));
      float arc = smoothstep(wide, wide * .05, ring) * smoothstep(.97, 1.03, q);
      float glow = exp(-ring * ring / (wide * wide * 7.)) * smoothstep(.97, 1.03, q);
      float life = loose ? smoothstep(0., .06, u) * pow(1. - u, 1.15) : smoothstep(0., .18, u) * smoothstep(1., .62, u);
      float thread = noise2(vec2(turn * 5. - time * 1.1, seed + (loose ? length(d) * 5. : 0.)));
      c = mix(c, heat(loose ? .34 + 1.1 * thread * (1. - u) : .62 + .5 * thread), arc * life * sky * (loose ? .5 + .5 * thread : 1.));
      c += vec3(1., .36, .07) * glow * life * sky * .4;
    }
    if (q > 1.02) return c;
    // Its face: bright grains between cooler seams, and round at the edge.
    float ball = sqrt(max(0., 1. - q * q));
    vec2 g = s * (1.5 - .5 * ball) * 6.2;
    float stir = cloud(g * .6 + vec2(time * .07, -time * .05));
    float grain = cloud(g + 1.7 * stir + vec2(-time * .1, time * .13));
    float h = .55 + (grain - .46) * 1.7 + ball * .34;
    vec3 face = mix(vec3(1., .47, .08), vec3(1., .78, .3), smoothstep(.1, .46, h));
    face = mix(face, vec3(1., .97, .8), smoothstep(.42, .88, h));
    // A thin bright edge holds it together.
    face = mix(face, vec3(1., .97, .8), smoothstep(.88, .97, q) * .85);
    face += vec3(.16, .16, .12) * burst.y;
    return mix(c, face, smoothstep(1.02, .975, q) * sky);
  }`;

/** Covers the canvas; `at` is the place in the picture. */
export const PICTURE_VERTEX = /* glsl */ `
  uniform vec4 crop;
  out vec2 at;
  void main() {
    at = crop.xy + vec2(position.x * .5 + .5, .5 - position.y * .5) * crop.zw;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

/** The painting, with the clouds adrift, the sun at work and the lamps alive. */
export const PICTURE_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 at;
  out vec4 color;
  uniform sampler2D plate, built;
  uniform vec2 size;
  // The part of the painting that was loaded.
  uniform vec4 held;
  uniform vec3 limb;
  uniform vec2 sun;
  // The middle of the star and its radius. It climbs a little after the page has opened.
  uniform vec3 star;
  // An eruption: the seconds since, how strong it is now, where on the edge, and how strong the light is that runs out from it.
  uniform vec4 burst;
  uniform float time, bloom;
  uniform vec4 torches[3];
  ${NOISE}
  ${STAR}
  vec3 paint(vec2 p) { return texture(plate, (p - held.xy) / held.zw).rgb; }
  float solid(vec2 p) { return texture(built, p / size).r; }
  /** A painted ray, turned round the sun. A ray is the same all along, and a star is not: that leaves the stars out. */
  vec3 ray(vec2 from, float turn) {
    vec2 p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * from, step1 = normalize(from) * 5.;
    return min(paint(sun + p), min(paint(sun + p + step1), paint(sun + p - step1)));
  }
  void main() {
    vec3 c = paint(at);
    float dx = at.x - limb.x;
    float drop = at.y - (limb.y - sqrt(limb.z * limb.z - dx * dx));
    float open = 1. - solid(at);

    if (drop > 1. && open > .02) {
      // Clouds go east along the limb, faster the nearer they are.
      vec2 way = normalize(vec2(1., dx / 4760.));
      vec2 go = way * mix(.35, 4.6, smoothstep(0., 330., drop)) * open;
      const float T = 15.;
      float a = fract(time / T), b = fract(time / T + .5);
      vec2 pa = at - go * (a - .5) * T, pb = at - go * (b - .5) * T;
      vec3 ca = mix(paint(pa), c, smoothstep(.03, .3, solid(pa)));
      vec3 cb = mix(paint(pb), c, smoothstep(.03, .3, solid(pb)));
      float w = abs(2. * a - 1.);
      vec3 soft = mix(ca, cb, w);
      // Two pictures laid over each other go dull. Lean to the brighter one, as cloud does.
      c = mix(soft, max(ca, cb), .5 * (1. - abs(2. * w - 1.)));
    }

    vec2 from = at - sun;
    float r = length(from), turn = atan(from.y, from.x);
    float over = smoothstep(4., -6., drop);
    if (drop < 0. && r < 760.) {
      // The painted rays wander round the sun, each at its own pace. The ring station keeps its place, and so do the stars.
      float free = smoothstep(760., 420., r) * smoothstep(-4., -24. - r * .1, drop) * smoothstep(36., 90., r) * open;
      free *= 1. - smoothstep(210., 300., at.x) * smoothstep(425., 480., at.y);
      if (free > 0.) {
        float spin = free * (.008 + .006 * sin(turn * 3. + 1.));
        const float T = 14.;
        float a = fract(time / T + .2), b = fract(time / T + .7);
        vec3 moved = mix(ray(from, spin * (a - .5) * T), ray(from, spin * (b - .5) * T), abs(2. * a - 1.));
        float still = smoothstep(.1, .25, dot(c - .5 * (paint(at + vec2(4., 3.)) + paint(at - vec2(4., 3.))), vec3(.33)));
        c = mix(moved, c, still);
      }
    }
    float breath = .82 + .18 * sin(time * .55), lively = 1. + burst.y * .9;
    float rays = noise1(turn * 11. + time * .11) * noise1(turn * 23. - time * .17 + 40.) + .35 * noise1(turn * 47. + time * .23 + 9.);
    // Long shafts sweep over the sky, slower than the short rays.
    float shafts = pow(noise1(turn * 6.5 - time * .09 + 3.) * noise1(turn * 15. + time * .07 + 70.), 1.7);
    c += (vec3(1., .5, .14) * rays * exp(-r / 185.) * .8 + vec3(1., .4, .11) * shafts * exp(-r / 400.) * .62) * over * bloom * lively;
    c += vec3(1., .42, .12) * exp(-r / 74.) * breath * bloom * .3 * lively;
    // Its light lies on the clouds, and glitters there.
    float road = exp(-r / 330.) * (1. - over) * bloom;
    c += c * vec3(1., .5, .16) * road * breath * .42 * lively;
    c += vec3(1., .72, .36) * road * smoothstep(.45, .9, c.r) * smoothstep(.62, .9, noise2(vec2(at.x * .085 - time * .5, drop * .33 + time * .6))) * .55;
    vec2 s = (at - star.xy) / star.z;
    if (drop < 3. && dot(s, s) < (burst.x < 5. ? 44. : 12.)) c = burn(c, s, smoothstep(1.4, -.9, drop) * (1. - solid(at)));
    // The light of an eruption runs out over sky, clouds and dock.
    float front = (r - burst.x * 430.) / (70. + burst.x * 46.);
    float wash = exp(-front * front) * burst.w;
    c += (c * 1.15 + .02) * vec3(1., .6, .28) * wash;
    // A glint runs along the edge of the air.
    float edge = exp(-abs(drop + 1.) / 4.5);
    c += vec3(.35, .7, 1.) * edge * open * pow(noise1(at.x * .0052 - time * .16), 3.) * .55 * smoothstep(120., 420., r);

    if (at.y < 496. && r > 190.) {
      // A star stands out from the sky round it. The rays of the sun do not.
      vec3 sky = .5 * (paint(at + vec2(5., 3.)) + paint(at - vec2(5., 3.)));
      float bright = smoothstep(.1, .3, dot(paint(at) - sky, vec3(.33)));
      float star = hash2(floor(at / 7.));
      c *= 1. + bright * open * .75 * sin(time * (.8 + 2.6 * star) + star * 60.);
    }

    // Lit windows: a few flicker, the rest breathe.
    float lamp = smoothstep(.2, .42, c.r - c.b) * smoothstep(.46, .62, c.g) * (1. - open);
    float cell = hash2(floor(at / vec2(9., 7.)));
    float flick = .1 * sin(time * (1. + cell * 2.) + cell * 40.) - .5 * step(.93, cell) * step(.62, noise1(time * 1.7 + cell * 90.));
    c *= 1. + lamp * flick;

    for (int i = 0; i < 3; i++) {
      vec2 d = at - torches[i].xy;
      float shine = exp(-dot(d, d) / 2600.) + .35 * exp(-length(d) / 60.);
      c += (c * 1.3 + .035) * vec3(.5, .82, 1.) * shine * torches[i].w * (1. - open);
    }
    color = vec4(c, 1.);
  }`;

export const INK_VERTEX = /* glsl */ `
  out vec2 uv0;
  void main() {
    uv0 = position.xy * .5 + .5;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

/** Lays the machines over the picture with an ink line round every plate. */
export const INK_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 uv0;
  out vec4 color;
  uniform sampler2D fill, line;
  // One pixel of the picture and one of the canvas, as parts of the canvas.
  uniform vec2 dot1, step1;
  const vec3 INK = vec3(.02, .039, .078);
  vec4 one(vec2 p) {
    vec4 here = texture(line, p);
    float rim = 0., seam = 0.;
    for (int i = 0; i < 4; i++) {
      vec2 way = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.);
      vec4 near = texture(line, p + way * dot1 * (here.a < .1 ? .62 : mix(.16, .54, here.a)));
      if (here.a < .1) {
        vec4 far = texture(line, p + way * dot1 * 1.3);
        rim = max(rim, max(step(.1, near.a), step(.68, far.a)));
      }
      else if (near.a > .1) {
        float apart = step(.004, abs(near.b - here.b)) + step(.42, distance(near.rg, here.rg));
        seam = max(seam, min(1., apart) * (.36 + .5 * here.a));
      }
    }
    if (here.a < .1) return vec4(INK, 1.) * rim;
    vec4 tint = texture(fill, p);
    return vec4(mix(tint.rgb, INK, seam * (tint.a > .75 ? 1. : .6)), 1.);
  }
  void main() {
    vec4 sum = one(uv0 + step1 * vec2(-.375, -.125)) + one(uv0 + step1 * vec2(.125, -.375))
      + one(uv0 + step1 * vec2(.375, .125)) + one(uv0 + step1 * vec2(-.125, .375));
    if (sum.a == 0.) discard;
    color = sum * .25;
  }`;

/** Light added on top: sparks, lamps, beams, trails. One small quad each. */
export const GLOW_VERTEX = /* glsl */ `
  in vec4 spot;
  in vec4 tone;
  in vec2 kind;
  uniform vec4 crop;
  out vec2 on;
  out vec4 light;
  flat out float form;
  void main() {
    on = position.xy; light = tone; form = kind.y;
    vec2 p = position.xy * spot.zw;
    float c = cos(kind.x), s = sin(kind.x);
    p = spot.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    vec2 n = (p - crop.xy) / crop.zw;
    gl_Position = vec4(n.x * 2. - 1., 1. - n.y * 2., 0., 1.);
  }`;

export const GLOW_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 on;
  in vec4 light;
  flat in float form;
  out vec4 color;
  void main() {
    float a;
    if (form < .5) { float r = length(on); a = pow(max(0., 1. - r), 2.2); }
    else if (form < 1.5) { a = max(0., 1. - on.y * on.y) * smoothstep(-1., 1., on.x) * (1. - smoothstep(.86, 1., on.x)); }
    else if (form < 2.5) {
      float u = on.x * .5 + .5, wide = mix(.1, 1., u);
      a = pow(max(0., 1. - abs(on.y) / wide), 1.4) * pow(1. - u, 1.25);
    }
    else if (form > 3.5) { a = max(0., 1. - on.y * on.y); a *= a; }
    else {
      float r = length(on);
      a = pow(max(0., 1. - r), 5.) * 1.6 + .75 * exp(-abs(on.y) * 34.) * pow(max(0., 1. - abs(on.x)), 2.) + .5 * exp(-abs(on.x) * 34.) * pow(max(0., 1. - abs(on.y)), 3.);
    }
    color = vec4(light.rgb * light.a * a, 0.);
  }`;
