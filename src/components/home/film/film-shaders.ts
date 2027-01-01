// The shaders of the voyage film. As in the dock scene, colours stay in sRGB
// from end to end. The eye is always at the origin and the world moves round
// it, so nothing trembles however far out the film gets.

const NOISE = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * noise3(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;

/** Covers the canvas. `ray` looks from the eye into the world. */
export const SKY_VERTEX = /* glsl */ `
  uniform vec3 ahead, across, over;
  out vec3 ray;
  out vec2 spot;
  void main() {
    spot = position.xy;
    ray = ahead + across * position.x + over * position.y;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

export const SKY_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec3 ray;
  in vec2 spot;
  out vec4 color;
  uniform vec3 sun;
  uniform float glare, rush;
  ${NOISE}
  void main() {
    vec3 d = normalize(ray);
    vec3 c = vec3(.0075, .033, .085);
    // A band of blue cloud lies across the sky, with dark lanes in it.
    float band = exp(-pow(dot(d, normalize(vec3(.36, .86, .22))) * 2.5, 2.));
    vec3 q = d * 2.6; q += .8 * vec3(noise3(q * 1.7), noise3(q * 1.7 + 9.), noise3(q * 1.7 + 21.));
    float mist = smoothstep(.36, .86, fbm(q, 4)), lane = smoothstep(.5, .72, fbm(q * 1.9 + 40., 3));
    c += band * mist * (1. - .75 * lane) * mix(vec3(.02, .1, .26), vec3(.1, .3, .52), mist * mist);
    float near = max(0., dot(d, sun));
    c += glare * (vec3(1., .72, .46) * pow(near, 900.) * 1.2 + vec3(.75, .5, .4) * pow(near, 60.) * .24 + vec3(.2, .34, .6) * pow(near, 7.) * .13);
    c += rush * vec3(.05, .16, .28) * exp(-dot(spot, spot) * 2.4);
    c *= 1. - .3 * smoothstep(.7, 1.9, length(spot));
    color = vec4(c + (hash3(vec3(gl_FragCoord.xy, 1.)) - .5) / 200., 1.);
  }`;

/** Clouds for the whole Earth, made once. */
export const CLOUD_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 spot;
  out vec4 color;
  ${NOISE}
  void main() {
    float lon = spot.x * 3.14159265, lat = spot.y * 1.57079633;
    vec3 p = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    vec3 q = p * vec3(3.1, 5.2, 3.1);
    vec3 w = vec3(fbm(q + 3., 4), fbm(q + 31., 4), fbm(q + 71., 4)) - .5;
    float big = fbm(q * .9 + w * 3.4, 6), fine = fbm(q * 5. + w * 7., 5);
    float belts = .1 * cos(lat * 6.) + .05 * cos(lat * 14.);
    float c = smoothstep(.45, .78, big + belts * .7 + (fine - .5) * .3);
    color = vec4(c, fine, 0., 1.);
  }`;

/** Ground full of craters that repeats without a seam: the slopes, and how high it is. */
export const CRATER_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 spot;
  out vec4 color;
  vec3 hash(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  float ground(vec2 uv) {
    float h = 0.;
    float cells = 5., size = 1.;
    for (int k = 0; k < 5; k++) {
      vec2 p = uv * cells, i = floor(p);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = i + vec2(x, y);
        vec3 r = hash(mod(c, cells) + float(k) * 37.);
        float wide = .16 + .3 * r.z * r.z, d = length(p - c - .2 - .6 * r.xy) / wide;
        float bowl = d < 1. ? d * d * 1.25 - 1. : .25 * exp(-(d - 1.) * 5.);
        h += bowl * wide * size * step(.32, fract(r.z * 7.3));
      }
      cells = floor(cells * 2.1); size *= .52;
    }
    return h;
  }
  void main() {
    vec2 uv = spot * .5 + .5; const float e = 1. / 1024.;
    float h = ground(uv);
    vec2 slope = vec2(ground(uv + vec2(e, 0.)) - h, ground(uv + vec2(0., e)) - h) / e;
    color = vec4(clamp(slope * .09 + .5, 0., 1.), clamp(h * .8 + .6, 0., 1.), 1.);
  }`;

/** One world: where the ray meets it is worked out, so its edge is always round. */
export const WORLD_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec3 ray;
  out vec4 color;
  uniform vec3 at, sun, air;
  // dawn: how red the air is where the sun only just gets to it.
  uniform float r, thick, seen, time, dawn;
  uniform mat3 turn;
  uniform sampler2D map, clouds, ground;
  vec3 pick(sampler2D s, vec2 uv, vec2 dx, vec2 dy) { return textureGrad(s, uv, dx, dy).rgb; }
  float bright(vec3 c) { return dot(c, vec3(.3, .55, .15)); }
  void main() {
    vec3 d = normalize(ray);
    float b = dot(at, d);
    // Looking up from close by, the air is nowhere thicker than round the eye itself.
    vec3 miss = max(b, 0.) * d - at;
    float h = length(miss) / r, soft = max(fwidth(h), 1e-5);
    float day = dot(normalize(miss), sun);
    // The air outside the globe.
    vec3 sky = mix(air, vec3(1.3, .6, .36), dawn * (1. - smoothstep(-.1, .2, day)));
    vec3 halo = sky * exp(min(b, 0.) / (r * thick * 2.)) * exp(-max(0., h - 1.) / thick) * smoothstep(-.35, .6, day) * (1. - smoothstep(1. + thick * 5., 1. + thick * 7., h));
    if (h > 1. + thick * 7. + soft) discard;
    float disc = 1. - smoothstep(1. - soft, 1. + soft * .5, h);
    vec3 c = vec3(0.);
    float k = min(h, .99999);
    vec3 n = (d * (b - r * sqrt(1. - k * k)) - at) / r;
    n = normalize(n);
    vec3 q = turn * n;
    vec2 uv = vec2(.5 - atan(q.z, q.x) / 6.2831853, asin(clamp(q.y, -1., 1.)) / 3.14159265 + .5);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
    if (disc > 0.) {
      vec3 up = normalize(transpose(turn) * vec3(-q.x * q.y, 1. - q.y * q.y, -q.z * q.y) + 1e-5), east = cross(up, n);
      vec2 step1 = vec2(1. / 2048., 1. / 1024.);
      vec3 base = pick(map, uv, dx, dy);
      vec3 m = n;
      float gloss = 0., cover = 0.;
#if KIND == 0
      // The Earth: deep blue water, richer land, and weather.
      float sea = smoothstep(.02, .12, base.b - max(base.r, base.g) * .9);
      base = mix(pow(base, vec3(.8)) * vec3(.86, 1., .9), vec3(.03, .17, .42) + base * .4, sea);
      vec2 drift = vec2(time * .00035, 0.);
      cover = pick(clouds, uv + drift, dx, dy).r;
      float shade = pick(clouds, uv + drift + vec2(dot(sun, east), dot(sun, up)) * .0036, dx, dy).r;
      base = mix(base * (1. - .5 * shade), vec3(.9, .96, 1.), cover * .94);
      gloss = sea * (1. - cover);
      float e = pick(clouds, uv + drift + vec2(step1.x * 2., 0.), dx, dy).r - cover, u = pick(clouds, uv + drift + vec2(0., step1.y * 2.), dx, dy).r - cover;
      m = normalize(n - (east * e + up * u) * .8);
#else
      float here = bright(base);
      float e = bright(pick(map, uv + vec2(step1.x, 0.), dx, dy)) - here, u = bright(pick(map, uv + vec2(0., step1.y), dx, dy)) - here;
      // Close by the map runs out, and craters of our own take over.
      vec2 tile = uv * vec2(28., 14.);
      vec3 pit = pick(ground, tile, dx * vec2(28., 14.), dy * vec2(28., 14.));
      vec2 dent = (pit.xy - .5) * 2.;
  #if KIND == 1
      base = pow(base, vec3(1.15)) * vec3(.94, .99, 1.1) * 1.12 * (.8 + .34 * pit.z);
      m = normalize(n - (east * e + up * u) * 2.4 - (east * dent.x + up * dent.y) * .5);
  #elif KIND == 2
      base = pow(base, vec3(1.12)) * vec3(1.06, .9, .86);
      m = normalize(n - (east * e + up * u) * 2.2 - (east * dent.x + up * dent.y) * .1);
  #else
      base = mix(vec3(.3, .36, .46), vec3(.62, .7, .82), smoothstep(.2, .75, here)) + vec3(.5, .8, 1.) * smoothstep(.78, .98, here);
      m = normalize(n - (east * e + up * u) * .7 - (east * dent.x + up * dent.y) * .16);
  #endif
#endif
      // Light in soft steps, the way the painting has it, and blue in the shadow.
      float key = dot(m, sun), full = dot(n, sun);
      float lit = smoothstep(-.06, .5, key) * smoothstep(-.16, .1, full);
      lit = mix(lit, (floor(lit * 4. + .5) + smoothstep(.3, .7, fract(lit * 4. + .5)) - .5) / 4., .35);
      vec3 dark = base * vec3(.03, .06, .14) + vec3(.002, .008, .022);
      c = mix(dark, base * 1.12, clamp(lit, 0., 1.));
      c += air * vec3(1., .75, .6) * base * exp(-pow((full - .02) * 7., 2.)) * .35;
#if KIND == 0
      c += vec3(1., .4, .16) * (.12 + cover * .5) * exp(-pow((full - .06) * 9., 2.)) * .42;
      vec3 bounce = reflect(d, n);
      c += vec3(.6, .85, 1.) * gloss * (pow(max(0., dot(bounce, sun)), 48.) * .8 + pow(max(0., dot(bounce, sun)), 8.) * .12);
#endif
      float rim = pow(k, 9.) + .2 * pow(k, 3.);
      c = mix(c, mix(air, vec3(1.3, .6, .36), dawn * (1. - smoothstep(-.1, .2, full))) * smoothstep(-.3, .55, full) * 1.05, clamp(rim * smoothstep(0., .02, thick) * .72, 0., 1.));
    }
    vec3 light = mix(halo, c, disc);
    color = vec4(light * seen, disc * seen);
  }`;

/** Everything built, and every rock: flat colour and what the ink needs. */
export const STEEL_VERTEX = /* glsl */ `
  in vec3 tint;
  in vec3 mark;
#ifdef FIELD
  in vec4 seat;
  in vec4 tumble;
  uniform float time;
#endif
  uniform float dots;
  out vec3 vTint, vNormal, vAt, vHere;
  flat out float vPart;
  out float vGlow, vLine, vFar;
  void main() {
    vTint = tint; vGlow = mark.y; vPart = mark.x; vHere = position;
    vec3 p = position, n = normal;
    float big = length(modelMatrix[0].xyz);
#ifdef FIELD
    float a = time * tumble.w + seat.w * 40., c = cos(a), s = sin(a);
    p = (p * c + cross(tumble.xyz, p) * s + tumble.xyz * dot(tumble.xyz, p) * (1. - c)) * seat.w + seat.xyz;
    n = n * c + cross(tumble.xyz, n) * s + tumble.xyz * dot(tumble.xyz, n) * (1. - c);
    vPart += fract(seat.x * 3.71) * 50.;
    vTint *= .72 + .5 * fract(seat.y * 7.13);
    big *= seat.w;
#endif
    vec4 world = modelMatrix * vec4(p, 1.);
    vAt = world.xyz; vFar = length(world.xyz);
    // How many points a piece this size takes up decides how strong its ink is.
    vLine = clamp(mark.z * big * dots / max(1., vFar), .11, 1.);
    vNormal = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const STEEL_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec3 vTint, vNormal, vAt, vHere;
  flat in float vPart;
  in float vGlow, vLine, vFar;
  // The colour of the sun's light, and the blue that comes back from the other side.
  uniform vec3 sun, warm, fill;
  uniform float dim, haze;
  // Something that burns near by: where, and how bright.
  uniform vec4 torch;
#ifdef CARVED
  // The logo, for every place on the face: how far from an edge, when a beam comes by, and its tone.
  uniform sampler2D etched;
  uniform vec2 sheet;
  uniform float face, now, power, wave;
  // The other beam, and the two worlds on their orbits: where, how bright, and whether in front of the star.
  uniform vec4 torch2, world1, world2;
  const vec3 IVORY = vec3(1., .93, .8), GOLD = vec3(1., .7, .27), PALE = vec3(.9, .95, 1.), BLUE = vec3(.42, .84, 1.);
  vec3 toned(float tone) { return tone < .5 ? IVORY : tone < 1.5 ? GOLD : tone < 2.5 ? PALE : BLUE; }
  vec3 orb(vec2 at, vec4 world, vec3 tone, float soft, float star) {
    float off = distance(at, world.xy);
    return (tone * exp(-off * 5.) * .8 + mix(tone, vec3(1.), .3) * (1. - smoothstep(-soft, soft, off - .19))) * world.z * (1. - star * (1. - world.w));
  }
#endif
  layout(location = 0) out vec4 color;
  layout(location = 1) out vec4 line;
  ${NOISE}
  void main() {
    vec3 n = normalize(vNormal), eye = normalize(-vAt), base = vTint;
    float part = vPart, glow = vGlow;
#ifdef PLATED
    // The seams between her plates, where the game has them too: staggered strakes.
    vec2 st = vec2(vHere.z + .21 * abs(vHere.x), abs(vHere.x) - vHere.y * .82) / vec2(.9, .42);
    st.x += floor(st.y) * .413;
    vec2 in1 = (.5 - abs(fract(st) - .5)) * vec2(.9, .42);
    float wide = clamp(length(fwidth(vHere)), .002, .2), near = (1. - smoothstep(.03, .1, wide)) * (1. - step(.3, glow));
    base *= 1. + near * ((fract(sin(dot(floor(st), vec2(12.99, 78.23))) * 43758.5) - .5) * .12 - .3 * (1. - smoothstep(0., .008 + wide * .7, min(in1.x, in1.y))));
#endif
#ifdef STONE
    float patch1 = noise3(vHere * GRAIN + part), patch2 = noise3(vHere * GRAIN * 3.1 + 11.);
    base *= mix(.86, 1.06, smoothstep(.36, .5, patch1 * .6 + patch2 * .4));
    base *= .95 + .1 * hash3(floor(vHere * GRAIN * 12.));
    n = normalize(n + (vec3(noise3(vHere * GRAIN * 4.), noise3(vHere * GRAIN * 4. + 31.), noise3(vHere * GRAIN * 4. + 67.)) - .5) * .34);
#endif
    vec3 light = vec3(0.);
#ifdef CARVED
    // How big a pixel is on the rock. Beside the sheet a pixel cannot tell by itself.
    float soft = max(.012, .5 * length(fwidth(vHere.xy)));
    vec2 at = vHere.xy, uv = at / sheet + .5;
    // A smooth face was cut into the stone, with a rim that is lit on the side away from the sun.
    float round = (length(at / vec2(9.15, 5.95)) - 1.) * 6. + (noise3(vec3(at * .45, 3.)) - .5) * .5;
    if (vHere.z > face - .06 && round < .16) {
      n = normalize(vNormal);
      base = vec3(.2, .27, .36) * (.93 + .14 * noise3(vHere * vec3(1.3, 14., 1.)));
      float rim = smoothstep(-soft, soft, round), side = dot(normalize(at), normalize(sun.xy));
      base = mix(base * (1. - .3 * smoothstep(-.9, 0., round) * smoothstep(-.2, .8, side)), mix(vec3(.06, .09, .15), vec3(.62, .68, .78), (1. - smoothstep(-.35, .25, side))), rim);
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
        vec4 mark = textureLod(etched, uv, 0.);
        float d = mark.x, since = now - mark.y;
        vec3 tone = toned(mark.z);
        // Which way the edge faces: towards the outside.
        vec2 out1 = vec2(textureLod(etched, uv + vec2(.03, 0.) / sheet, 0.).x, textureLod(etched, uv + vec2(0., .03) / sheet, 0.).x) - d;
        out1 /= max(length(out1), .004);
        // First a thin line where the beam goes. What it encloses burns in after it.
        float inside = (1. - smoothstep(-soft, soft, d)), deep = inside * smoothstep(.008, .06, since);
        float thin = (1. - smoothstep(-soft, soft, abs(d) - .02)) * step(0., since);
        float ink = max(deep, thin) * min(1., .1 / soft + .25);
        float heat = step(0., since) * exp(-since * 15.);
        // A groove: the wall that faces the sun is lit, the other one lies in the shade.
        float wall = deep * smoothstep(-.1, -.02, d), lip = (1. - inside) * (1. - smoothstep(.015, .055, d)) * step(0., since);
        side = dot(out1, normalize(sun.xy));
        float ring = (length(at - vec2(0., .8)) - wave) * 1.5, flash = exp(-ring * ring);
        base = mix(base * (1. + lip * side * .9), tone * .16, ink);
        light += tone * ink * (.5 + .34 * power - wall * side * .3 + flash * .55);
        light += mix(tone, vec3(1.), .6) * (ink * heat * .75 + thin * heat);
        // It shines on the stone round it, and more so while it is hot.
        light += tone * (1. - inside) * exp(-max(0., d) * 7.) * (1. - smoothstep(.1, .5, d)) * step(0., since) * (.1 + .14 * power + heat * .3 + flash * .3);
        float star = (1. - smoothstep(1.4, 1.5, mark.z)) * inside;
        light += orb(at, world1, GOLD, soft, star) + orb(at, world2, IVORY, soft, star);
      }
    }
#endif
    float key = dot(n, sun);
    float lit = step(.38, key), mid = step(-.04, key);
    vec3 c = base * mix(mix(vec3(.1, .15, .27), vec3(.42, .5, .66), mid), warm, lit);
    c += base * fill * max(0., dot(n, normalize(vec3(-sun.x, -.5, -sun.z)))) ;
    // A hard edge of light where the sun gets round it.
    float edge = 1. - max(0., dot(n, eye));
    c += (base * .6 + vec3(.12, .2, .3)) * step(.66, edge) * step(-.3, key) * .55;
    vec3 to = torch.xyz - vAt; float off = length(to);
    c += vec3(.5, .85, 1.) * (base + .1) * max(0., dot(n, to / max(off, .01))) * exp(-off / 3.4) * torch.w * 1.6;
#ifdef CARVED
    to = torch2.xyz - vAt; off = length(to);
    c += vec3(.5, .85, 1.) * (base + .1) * max(0., dot(n, to / max(off, .01))) * exp(-off / 3.4) * torch2.w * 1.6;
#endif
    c = mix(c, base * 1.12, glow) * dim + light;
    float gone = 1. - exp(-pow(vFar * haze, 2.));
    color = vec4(mix(c, vec3(.012, .045, .105), gone), glow > .5 ? .5 : 1.);
    line = vec4(n.xy * .5 + .5, fract(floor(part) * .61803 + fract(part) * .37), max(.11, vLine * (1. - gone)));
  }`;

export const INK_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 spot;
  out vec4 color;
  uniform sampler2D fill, line;
  uniform vec2 dot1, step1;
  const vec3 INK = vec3(.012, .03, .066);
  vec4 one(vec2 p) {
    vec4 here = texture(line, p);
    float rim = 0., seam = 0.;
    for (int i = 0; i < 4; i++) {
      vec2 way = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.);
      vec4 near = texture(line, p + way * dot1 * (here.a < .1 ? .8 : mix(.3, .66, here.a)));
      if (here.a < .1) rim = max(rim, step(.1, near.a) * smoothstep(.1, .3, near.a));
      else if (near.a > .1) {
        float apart = step(.004, abs(near.b - here.b)) + step(.4, distance(near.rg, here.rg));
        seam = max(seam, min(1., apart) * smoothstep(.12, .6, here.a) * .84);
      }
    }
    if (here.a < .1) return vec4(INK, 1.) * rim;
    vec4 tint = texture(fill, p);
    return vec4(mix(tint.rgb, INK, seam * (tint.a > .75 ? 1. : .5)), 1.);
  }
  void main() {
    vec2 uv0 = spot * .5 + .5;
    vec4 sum = one(uv0 + step1 * vec2(-.375, -.125)) + one(uv0 + step1 * vec2(.125, -.375))
      + one(uv0 + step1 * vec2(.375, .125)) + one(uv0 + step1 * vec2(-.125, .375));
    if (sum.a == 0.) discard;
    color = sum * .25;
  }`;

/** A line of light from one place to another, or a point where both are one. */
const STREAK = /* glsl */ `
  uniform mat4 lens;
  uniform vec2 size;
  uniform float focal;
  out vec2 on;
  out vec4 light;
  flat out float form;
  /* Returns how much of the light is left when it is too thin to be drawn at its true size. */
  float streak(vec3 a, vec3 b, float wide, float least) {
    vec4 A = lens * vec4(a, 1.), B = lens * vec4(b, 1.);
    const float N = .05;
    if (A.w < N && B.w < N) { gl_Position = vec4(2., 2., 2., 1.); on = vec2(0.); return 0.; }
    if (A.w < N) A = mix(A, B, (N - A.w) / (B.w - A.w)); else if (B.w < N) B = mix(B, A, (N - B.w) / (A.w - B.w));
    vec2 p = A.xy / A.w * size, q = B.xy / B.w * size, along = q - p;
    float run = length(along);
    along = run > .01 ? along / run : vec2(1., 0.);
    float u = position.x * .5 + .5, w = mix(A.w, B.w, u);
    float real = wide * focal / w, r = max(least, real);
    vec2 at = mix(p, q, u) + along * position.x * r + vec2(-along.y, along.x) * position.y * r;
    on = position.xy;
    gl_Position = vec4(at / size, mix(A.z / A.w, B.z / B.w, u), 1.);
    return min(1., real / least);
  }`;

export const LIGHT_VERTEX = /* glsl */ `
  in vec3 from, to;
  in vec4 tone;
  in vec3 kind;
  ${STREAK}
  void main() { light = tone; form = kind.y; light.a *= mix(1., streak(from, to, kind.x, kind.z), .8); }`;

export const LIGHT_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 on;
  in vec4 light;
  flat in float form;
  out vec4 color;
  uniform sampler2D depth;
  uniform vec2 size;
  void main() {
    if (texture(depth, gl_FragCoord.xy / size * .5).r < gl_FragCoord.z) discard;
    float a, r = length(on);
    if (form < .5) a = pow(max(0., 1. - r), 2.2);
    // A plume: hot where it begins, and drawn out thin.
    else if (form < 1.5) { float u = on.x * .5 + .5, w = mix(1., .3, u); a = pow(max(0., 1. - abs(on.y) / w), 1.3) * pow(1. - u, 1.5) * smoothstep(0., .04, u); }
    else if (form < 2.5) { a = max(0., 1. - on.y * on.y); a *= a * smoothstep(1., .8, abs(on.x)); }
    else a = pow(max(0., 1. - r), 5.) * 1.4 + .8 * exp(-abs(on.y) * 40.) * pow(max(0., 1. - abs(on.x)), 2.) + .4 * exp(-abs(on.x) * 40.) * pow(max(0., 1. - abs(on.y)), 3.);
    color = vec4(light.rgb * light.a * a, 0.);
  }`;

/** The stars. At speed they draw out from the place she is heading for. */
export const STAR_VERTEX = /* glsl */ `
  in vec3 way;
  in vec4 tone;
  uniform vec3 course;
  uniform float rush, time;
  ${STREAK}
  void main() {
    form = 0.;
    vec3 tail = normalize(way - course * rush * .16);
    float wink = .78 + .22 * sin(time * (.6 + tone.a * 3.) + way.x * 90.);
    streak(way * 2000., tail * 2000., 0., .7 + tone.a * tone.a * 1.7);
    light = vec4(tone.rgb, (.24 + tone.a * .9) * wink);
  }`;

/** Dust round the eye, in a box that repeats. It shows how fast we go. */
export const DUST_VERTEX = /* glsl */ `
  in vec3 way;
  in vec4 tone;
  uniform vec3 place, blur;
  uniform float room;
  ${STREAK}
  void main() {
    vec3 p = mod(way * room - place, room) - room * .5;
    float d = length(p);
    form = 2.;
    float left = streak(p, p + blur, .035, .6);
    light = vec4(tone.rgb, left * (.25 + .75 * tone.a) * smoothstep(room * .5, room * .3, d) * smoothstep(1.5, 9., d));
  }`;

export const STAR_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 on;
  in vec4 light;
  flat in float form;
  out vec4 color;
  void main() {
    float a = form < 1. ? smoothstep(1., .1, length(vec2(max(0., abs(on.x) - .3) * 1.4, on.y))) : pow(max(0., 1. - on.y * on.y), 2.) * smoothstep(1., .7, abs(on.x));
    color = vec4(light.rgb * light.a * a, 0.);
  }`;

/** The two orbits of the badge, drawn round its star at any size. */
export const ORBIT_FRAGMENT = /* glsl */ `
  precision highp float;
  in vec2 spot;
  out vec4 color;
  uniform vec2 size, star;
  uniform float scale, show, drawn, dots;
  const float TILT = -.383972;
  vec3 ring(vec2 p, vec2 r, float from, vec3 tone, float wide) {
    vec2 g = p / (r * r);
    float d = abs(dot(p, g) - 1.) / max(1e-6, 2. * length(g)) * scale;
    float turn = fract((atan(p.y / r.y, p.x / r.x) - from) / 6.2831853);
    float on = smoothstep(drawn + .01, drawn - .03, min(turn, 1. - turn) * 2.);
    float w = wide * dots;
    return tone * on * (smoothstep(w * .5 + .7, w * .5 - .7, d) + .22 * exp(-d / (w * 4.)) + .05 * exp(-d / (w * 22.)));
  }
  void main() {
    vec2 q = (vec2(spot.x, -spot.y) * size - star) / scale;
    float c = cos(TILT), s = sin(TILT);
    vec2 p = vec2(q.x * c + q.y * s, q.y * c - q.x * s);
    vec3 light = ring(p, vec2(121., 55.), -.68, vec3(1., .745, .36), 1.65) + ring(p, vec2(108., 47.), 2.5, vec3(.96, .914, .81), 1.) * .6;
    float far = length(q) * scale / dots;
    light += vec3(1., .74, .4) * (.5 * exp(-far / 26.) + .16 * exp(-far / 120.));
    color = vec4(light * show, 0.);
  }`;

/** The Belt between the two orbits, as grains. */
export const BELT_VERTEX = /* glsl */ `
  in vec3 way;
  in vec4 tone;
  uniform vec2 size, star;
  uniform float scale, show, time, dots;
  out vec2 on;
  out vec4 light;
  flat out float form;
  void main() {
    float a = way.x * 6.2831853 + time * .012, r = mix(106., 123., way.y) , c = cos(-.383972), s = sin(-.383972);
    vec2 p = vec2(cos(a) * r, sin(a) * r * .447 + (way.z - .5) * 1.6);
    p = star + vec2(p.x * c - p.y * s, p.x * s + p.y * c) * scale;
    float big = (.55 + tone.a * tone.a * 1.1) * dots * clamp(pow(scale / dots, .3), 1., 2.4);
    on = position.xy; form = 0.;
    light = vec4(tone.rgb, show * (.25 + .6 * tone.a));
    vec2 at = p + position.xy * big;
    gl_Position = vec4(at.x / size.x, -at.y / size.y, 0., 1.);
  }`;
