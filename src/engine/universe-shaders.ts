/** Shaders for the universe view (see universe.ts). Light only ever adds up, so none of them test depth. */

/** Cheap noise, and the picture of a galaxy seen face-on: `p` runs from the centre to 1 at its edge. */
const GALAXY_PICTURE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const vec3 OLD = vec3(1.0, 0.80, 0.56);
const vec3 YOUNG = vec3(0.56, 0.74, 1.0);
const vec3 NEBULA = vec3(1.0, 0.36, 0.50);
/** arms: how many, or 0. bulge, young: 0 to 1. detail: 0 while it is too small to show any. */
vec3 galaxy(vec2 p, float arms, float bulge, float young, float seed, float detail) {
  float r = length(p);
  float edge = 1.0 - smoothstep(0.55, 1.0, r);
  float disc = exp(-r * 3.9) * edge;
  float heart = bulge * exp(-r * 13.0) * 2.6 + 0.16 * exp(-r * 30.0);
  vec3 tone = mix(OLD, YOUNG, young * smoothstep(0.02, 0.45, r));
  float lanes = 1.0;
  float knots = 0.0;
  if (detail > 0.0) {
    float turn = atan(p.y, p.x);
    float wobble = noise(p * 5.0 + seed * 17.0) * 1.5;
    float grain = noise(p * 21.0 + seed * 31.0) * 0.6 + noise(p * 47.0 + seed * 11.0) * 0.4;
    float phase = arms * (turn - 3.3 * log(r + 0.035)) + seed * 6.28 + wobble;
    float wave = arms > 0.0 ? 0.5 + 0.5 * cos(phase) : 0.5;
    float inside = smoothstep(0.07, 0.22, r);
    float arm = mix(1.0, 0.30 + 2.1 * wave * wave * wave, inside * detail);
    // Dust gathers along the inner edge of each arm.
    float dust = arms > 0.0 ? smoothstep(0.55, 1.0, 0.5 + 0.5 * cos(phase + 0.95)) * inside : 0.0;
    lanes = arm * mix(1.0, 0.62 + 0.8 * grain, detail) * (1.0 - 0.62 * dust * detail);
    knots = smoothstep(0.70, 0.92, noise(p * 27.0 + seed * 7.0)) * wave * wave * inside * young * detail;
    tone = mix(tone, YOUNG, 0.5 * wave * inside * young * detail);
  }
  return tone * disc * lanes + OLD * heart + NEBULA * knots * disc * 1.5;
}
`;

/** Every galaxy of the surveys, at its true size once it is big enough to see. */
export const GALAXY_VERTEX = /* glsl */ `
uniform float uPxPerMpc;
uniform float uPixelRatio;
uniform float uAlpha;
uniform float uFaint;
uniform float uSpark;
uniform float uPictures;
/** Above 0, a soft glow that many CSS pixels across in place of each galaxy, so that crowds shine. */
uniform float uGlow;
/** 1 while the view holds only a few dozen galaxies, and each of them, however faint, deserves to be found. */
uniform float uFew;
/** Bytes: diameter, axis ratio, kind and brightness (lib/astro/universe-pack.ts). */
attribute vec4 aLook;
varying vec3 vTone;
varying vec4 vShape;
varying float vDetail;
varying float vLight;
varying float vSeed;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float hero = step(7.5, aLook.z);
  float kind = aLook.z - 8.0 * hero;
  float size = exp2((aLook.x - 80.0) / 24.0) * 0.00125 * uPxPerMpc / gl_Position.w;
  float mag = -12.0 - aLook.w / 16.0;
  float bright = pow(10.0, -0.16 * (mag + 24.0));
  vSeed = fract(sin(dot(position, vec3(12.99, 78.23, 37.72))) * 43758.5);
  // Seen from afar a survey shows ever more of the faint galaxies the nearer they are to us, which
  // would pile up a bright knot around home that is not there. Wide views leave the faint ones dim.
  float kept = mix(0.05, 1.0, 1.0 - smoothstep(uFaint - 0.5, uFaint + 1.1, mag));
  float ours = uFew * (1.0 - smoothstep(2.2, 4.5, gl_Position.w));
  float least = uPixelRatio * uSpark * clamp(0.65 + 0.55 * bright, 0.7, 2.1) * mix(1.0, 2.5, ours);
  gl_PointSize = clamp(size, least, 360.0);
  float small = clamp(size / least, 0.0, 1.0);
  vDetail = smoothstep(9.0, 30.0, size / uPixelRatio) * uPictures;
  // The large nearby ones have a picture of their own, which takes over as they grow.
  vLight = uAlpha * kept * min(1.0, mix(0.30 + 0.62 * bright, 1.0, smoothstep(5.0, 14.0, size / uPixelRatio)));
  vLight *= smoothstep(0.004, 0.06, gl_Position.w) * mix(1.0, 1.0 - smoothstep(7.0, 16.0, size / uPixelRatio), hero * uPictures);
  vLight *= mix(0.8, 1.0, small);
  vLight = mix(vLight, min(uAlpha, 0.62 * uAlpha + vLight) * step(0.004, vLight), ours * (1.0 - vDetail));
  // At the scale of the Local Group everything past it is only a backdrop.
  vLight *= mix(1.0, 0.34, smoothstep(5.0, 30.0, gl_Position.w));
  if (uGlow > 0.0) {
    gl_PointSize = uGlow * uPixelRatio;
    vDetail = 0.0;
    vLight = uAlpha * kept * min(1.0, 0.25 + 0.75 * bright) * smoothstep(0.1, 0.5, gl_Position.w);
  }
  // Pure enough that a crowd of old galaxies still reads as gold and one of spirals as blue.
  vec3 old = vec3(1.0, 0.66, 0.34);
  vec3 mid = vec3(1.0, 0.86, 0.70);
  vec3 blue = vec3(0.46, 0.68, 1.0);
  vTone = kind < 0.5 ? old : kind < 1.5 ? mix(old, mid, 0.35) : kind < 2.5 ? mix(mid, blue, 0.35) : kind < 3.5 ? blue
    : kind < 4.5 ? vec3(0.40, 0.74, 1.0) : mix(mid, blue, 0.2);
  float turn = vSeed * 6.2832;
  vShape = vec4(cos(turn), sin(turn), max(0.14, aLook.y / 255.0), kind);
}
`;

export const GALAXY_FRAGMENT = /* glsl */ `
varying vec3 vTone;
varying vec4 vShape;
varying float vDetail;
varying float vLight;
varying float vSeed;
${GALAXY_PICTURE}
void main() {
  if (vLight < 0.004) discard;
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  float dot_ = exp(-d * 3.6) * (1.0 - d);
  vec3 light = vTone * dot_;
  if (vDetail > 0.0) {
    vec2 p = vec2(q.x * vShape.x + q.y * vShape.y, (q.y * vShape.x - q.x * vShape.y) / vShape.z);
    float kind = vShape.w;
    vec3 picture;
    if (kind < 1.5 || kind > 4.5) {
      // An old, smooth galaxy: bright in the middle and fading a long way out.
      float r = length(p);
      picture = vTone * (0.55 / (1.0 + 90.0 * r * r) + 0.30 * exp(-5.0 * r)) * (1.0 - smoothstep(0.5, 1.0, r)) * 1.7;
    } else {
      float late = kind > 2.5 ? 1.0 : 0.0;
      picture = galaxy(p, kind > 3.5 ? 0.0 : 2.0 + floor(vSeed * 2.4), mix(0.42, 0.1, late), mix(0.5, 0.9, late), vSeed, vDetail) * 1.25;
    }
    light = mix(light, picture, vDetail);
  }
  gl_FragColor = vec4(light * vLight, 1.0);
}
`;

/** The large nearby galaxies and our own, each a disc in space with its measured tilt. */
export const PORTRAIT_VERTEX = /* glsl */ `
uniform float uPxPerMpc;
uniform float uPixelRatio;
uniform float uAlpha;
uniform float uHome;
attribute vec3 aAt;
attribute vec3 aLong;
attribute vec3 aShort;
/** Arms, bulge, young, seed (negative for the Milky Way). */
attribute vec4 aStyle;
varying vec2 vP;
varying vec4 vStyle;
varying float vLight;
varying float vDetail;
varying float vHalo;
void main() {
  vec4 centre = modelViewMatrix * vec4(aAt, 1.0);
  float radius = length(aLong);
  float px = 2.0 * radius * uPxPerMpc / max(1e-6, -centre.z) / uPixelRatio;
  float home = aStyle.w < 0.0 ? uHome : 1.0;
  vStyle = vec4(aStyle.xyz, abs(aStyle.w));
  vHalo = position.z;
  vec3 tilt = normalize(mat3(modelViewMatrix) * cross(aLong, aShort));
  float facing = abs(dot(tilt, normalize(centre.xyz)));
  vDetail = smoothstep(12.0, 40.0, px);
  // Only a few pixels across, its light gathers in them.
  vLight = uAlpha * home * smoothstep(7.0, 16.0, px) * mix(2.6, 1.0, vDetail);
  if (vHalo > 0.5) {
    // The bulge is round, so it always faces the camera. It fades as the disc's own bulge opens up.
    vec4 at = centre;
    at.xy += position.xy * radius * 0.42 * length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix * at;
    vLight *= aStyle.y * mix(1.0, 0.35, facing);
  } else {
    // Along the line of sight through a thin disc there is more of it the more it is tilted.
    vLight *= mix(2.3, 1.0, smoothstep(0.04, 0.55, facing));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt + (position.x * aLong + position.y * aShort) * 1.1, 1.0);
  }
  vP = position.xy * (vHalo > 0.5 ? 1.0 : 1.1);
}
`;

export const PORTRAIT_FRAGMENT = /* glsl */ `
varying vec2 vP;
varying vec4 vStyle;
varying float vLight;
varying float vDetail;
varying float vHalo;
${GALAXY_PICTURE}
void main() {
  if (vLight < 0.004) discard;
  float r = length(vP);
  if (r > 1.0) discard;
  vec3 light = vHalo > 0.5
    ? OLD * (0.7 / (1.0 + 26.0 * r * r) - 0.026) * (1.0 - smoothstep(0.7, 1.0, r))
    : galaxy(vP, vStyle.x, vStyle.y, vStyle.z, vStyle.w, vDetail) * 1.3;
  gl_FragColor = vec4(max(vec3(0.0), light) * vLight, 1.0);
}
`;

/** Quasars, in a colour that runs with redshift. */
export const QUASAR_VERTEX = /* glsl */ `
uniform float uPixelRatio;
uniform float uAlpha;
attribute float aRedshift;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float z = aRedshift;
  vec3 c = mix(vec3(0.50, 0.76, 1.0), vec3(0.93, 0.92, 1.0), smoothstep(0.2, 1.3, z));
  c = mix(c, vec3(1.0, 0.80, 0.48), smoothstep(1.3, 2.6, z));
  c = mix(c, vec3(1.0, 0.46, 0.26), smoothstep(2.6, 4.4, z));
  c = mix(c, vec3(1.0, 0.20, 0.22), smoothstep(4.4, 6.4, z));
  // The rare ones farthest back are drawn larger, or they would be lost.
  float rare = smoothstep(4.4, 6.2, z);
  gl_PointSize = uPixelRatio * mix(1.55, 2.6, rare);
  vColor = c * uAlpha * mix(0.5, 1.0, rare) * smoothstep(0.01, 0.12, gl_Position.w);
}
`;

export const DOT_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vColor * (1.0 - d), 1.0);
}
`;

/** Threads that follow the pull of the mapped galaxies, with light running along them the way things drift. */
export const FLOW_VERTEX = /* glsl */ `
attribute vec2 aAlong;
varying vec2 vAlong;
varying float vNear;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vAlong = aAlong;
  vNear = smoothstep(0.02, 0.3, gl_Position.w);
}
`;

export const FLOW_FRAGMENT = /* glsl */ `
uniform float uAlpha;
uniform float uTime;
varying vec2 vAlong;
varying float vNear;
void main() {
  float home = step(vAlong.y, -0.5);
  float run = fract(vAlong.x * 1.6 - uTime * 0.16 + vAlong.y * 7.13);
  float pulse = run * run * run * run;
  float body = 0.16 + 0.5 * vAlong.x;
  vec3 tone = mix(vec3(0.22, 0.48, 1.0), vec3(0.70, 0.55, 1.0), vAlong.x);
  tone = mix(tone, vec3(1.0, 0.82, 0.42), home);
  float light = uAlpha * vNear * mix(body * 0.5 + pulse * 0.75, 0.75 + pulse, home) * smoothstep(0.0, 0.08, vAlong.x + home);
  if (light < 0.004) discard;
  gl_FragColor = vec4(tone * light, 1.0);
}
`;

/** The microwave background, on the sphere its light has come from. */
export const BACKGROUND_VERTEX = /* glsl */ `
varying vec3 vOut;
varying vec3 vView;
varying vec3 vNormal;
void main() {
  vOut = normalize(position);
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(at.xyz);
  vNormal = normalize(mat3(modelViewMatrix) * position);
  gl_Position = projectionMatrix * at;
}
`;

export const BACKGROUND_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
/** 1 on the half of the sphere nearer the camera, which is only a film to see through. */
uniform float uNear;
varying vec3 vOut;
varying vec3 vView;
varying vec3 vNormal;
void main() {
  vec3 o = normalize(vOut);
  vec2 uv = vec2(atan(o.y, o.x) / 6.2831853, asin(clamp(o.z, -1.0, 1.0)) / 3.14159265 + 0.5);
  // The seam at longitude 0 would otherwise pick the smallest copy of the picture.
  float t = texture2D(uMap, vec2(fract(uv.x), uv.y)).r;
  vec3 cold = vec3(0.05, 0.13, 0.42);
  vec3 even = vec3(0.17, 0.21, 0.33);
  vec3 warm = vec3(0.92, 0.42, 0.14);
  vec3 hot = vec3(1.0, 0.86, 0.60);
  vec3 c = t < 0.5 ? mix(cold * 0.75, even, smoothstep(0.16, 0.5, t)) : mix(even, warm, smoothstep(0.5, 0.74, t));
  c = mix(c, hot, smoothstep(0.70, 0.95, t));
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float rim = pow(1.0 - facing, 2.5);
  float film = mix(0.36 + 0.3 * rim, 0.09 + 0.95 * rim, uNear);
  gl_FragColor = vec4((c * film + vec3(1.0, 0.55, 0.30) * rim * 0.18) * uAlpha, 1.0);
}
`;

/** Rings round the clusters and voids, and dots for single far-off things. */
export const PLACE_VERTEX = /* glsl */ `
uniform float uPixelRatio;
uniform float uReach;
uniform float uAlpha;
attribute vec3 aColor;
attribute vec3 aWindow;
varying vec3 vColor;
varying float vRing;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float shown = smoothstep(aWindow.x * 0.8, aWindow.x * 1.15, uReach) * (1.0 - smoothstep(aWindow.y * 0.9, aWindow.y * 1.2, uReach));
  gl_PointSize = shown > 0.0 ? uPixelRatio * (aWindow.z > 0.5 ? 13.0 : 8.0) : 0.0;
  vColor = aColor * shown * uAlpha;
  vRing = aWindow.z;
}
`;

export const PLACE_FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vRing;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float ring = smoothstep(0.62, 0.74, r) * (1.0 - smoothstep(0.84, 0.98, r));
  float core = 1.0 - smoothstep(0.25, 0.5, r);
  float halo = (1.0 - r) * 0.4;
  float a = vRing > 0.5 ? ring * 0.75 : max(core, max(halo, 0.0));
  if (a < 0.01 || r > 1.0) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`;
