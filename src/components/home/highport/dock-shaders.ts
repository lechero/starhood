// The shaders of the dock scene. Colours stay as the painting has them, in
// sRGB from end to end, so a pixel that nothing touches is the painting's own.

const NOISE = /* glsl */ `
  float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise1(float x) { float i = floor(x), f = fract(x); return mix(hash1(i), hash1(i + 1.), f * f * (3. - 2. * f)); }`;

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
  uniform float time, bloom;
  uniform vec4 torches[3];
  ${NOISE}
  vec3 paint(vec2 p) { return texture(plate, (p - held.xy) / held.zw).rgb; }
  float solid(vec2 p) { return texture(built, p / size).r; }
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
    float rays = noise1(turn * 11. + time * .11) * noise1(turn * 23. - time * .17 + 40.) + .35 * noise1(turn * 47. + time * .23 + 9.);
    float breath = .82 + .18 * sin(time * .55);
    float over = smoothstep(4., -6., drop);
    c += vec3(1., .5, .14) * rays * exp(-r / 185.) * over * bloom * .95;
    c += vec3(1., .42, .12) * exp(-r / 74.) * breath * bloom * .3;
    c += c * vec3(1., .5, .16) * exp(-r / 330.) * (1. - over) * bloom * breath * .42;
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
