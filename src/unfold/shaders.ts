/** Carved stone, open doors, stained glass and water: one tile of a wall, whatever it is made of. */
export const TILE_VERTEX = /* glsl */ `
  attribute vec4 aKind;  // what it is, its colour, its shape, how near a strike is (1 far … 0 now)
  attribute vec4 aLit;   // my shadow on it, how solid, a flash, how near
  varying vec4 vKind;
  varying vec4 vLit;
  varying vec2 vUv2;
  varying vec3 vN;
  varying float vFar;
  void main() {
    vKind = aKind;
    vLit = aLit;
    vN = normal;
    vUv2 = uv * 2.0 - 1.0;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vFar = aLit.w;
    gl_Position = projectionMatrix * mv;
  }
`;
export const TILE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uHue[3];
  uniform vec3 uGold;
  uniform vec3 uDeep;
  uniform vec3 uMine;
  uniform float uTime;
  uniform float uBeat;
  uniform float uFlat;
  varying vec4 vKind;
  varying vec4 vLit;
  varying vec2 vUv2;
  varying vec3 vN;
  varying float vFar;

  float line(float d, float w) { float a = fwidth(d) * 1.2; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
  float glyph(vec2 p, float s) {
    if (s < 0.5) return length(p) - 0.46;
    if (s < 1.5) { vec2 q = abs(p) - 0.4; return max(q.x, q.y); }
    p.y += 0.12;
    return max(abs(p.x) * 0.866 + p.y * 0.5, -p.y) - 0.34;
  }
  void main() {
    vec2 p = vUv2;
    float kind = vKind.x, edge = max(abs(p.x), abs(p.y)), r = length(p), a = atan(p.y, p.x);
    bool face = abs(vN.z) > 0.5;
    vec3 hue = uHue[int(vKind.y + 0.5)];
    vec3 c; float o;
    if (!face) {
      // the sides of a slab: what a flat world sees of it
      c = mix(uGold, uDeep * 2.6, 0.45 * (1.0 - uFlat));
      o = 0.96;
      if (kind > 0.5 && kind < 2.5) { o = 0.0; }
      if (kind > 2.5) c = vec3(0.45, 0.85, 1.0);
    } else if (kind < 0.5) {
      float petals = r - (0.5 + 0.1 * abs(cos(a * 4.0)));
      float carve = line(petals, 0.012) * 0.5 + line(r - 0.25, 0.01) * 0.4 + line(abs(p.x) + abs(p.y) - 1.1, 0.01) * 0.3;
      c = uDeep * (0.85 + 0.5 * (1.0 - r * 0.7));
      c += uGold * (carve * 0.36 + line(edge - 0.93, 0.022) * 0.85);
      c += uGold * 0.05 * uBeat;
      o = 0.9;
    } else if (kind < 1.5) {
      // an open door: a bright sill and nothing in it
      float rim = smoothstep(0.62, 1.0, edge);
      c = uGold * (1.25 * line(edge - 0.94, 0.045) + 0.5 * rim * rim) * (1.0 + 0.5 * uBeat);
      o = max(line(edge - 0.94, 0.045), rim * rim * 0.34);
    } else if (kind < 2.5) {
      // stained glass: light of its own colour goes through
      float lead = max(line(fract(a * 1.2732 + 0.5) - 0.5, 0.02) * step(0.62, r), line(r - 0.64, 0.016));
      float pane = 0.5 + 0.1 * sin(a * 8.0 + uTime) * step(0.64, r) + 0.06 * uBeat;
      c = hue * (pane + 0.35 * smoothstep(0.5, 1.0, edge));
      o = 0.6;
      c += hue * lead * 0.45;
      float sill = line(edge - 0.93, 0.05);
      c += mix(hue, vec3(1.0), 0.35) * sill * 1.25; o = max(o, sill);
      // one, two or three studs say which colour it is, for whoever cannot tell them apart
      for (int i = 0; i < 3; i++) {
        float on = step(float(i), vKind.y + 0.1), at = (float(i) - vKind.y * 0.5) * 0.2;
        float stud = 1.0 - smoothstep(0.045, 0.065, length(p - vec2(at, -0.79)));
        c += vec3(1.0) * stud * on; o = max(o, stud * on);
      }
      if (vKind.z > -0.5) {
        float g = glyph(p, vKind.z), ring = line(g, 0.055), inside = 1.0 - smoothstep(-0.02, 0.02, g);
        c = mix(c, c * 0.35, inside * 0.8);
        c += vec3(1.0, 0.98, 0.92) * ring * 1.3; o = max(o, ring);
      }
    } else {
      // stone that turns to water when it is struck on the beat
      float wave = sin(r * 26.0 - uTime * 6.0) * 0.5 + 0.5;
      c = mix(uDeep * 1.15, vec3(0.1, 0.34, 0.5), 0.45 + 0.25 * wave * (1.0 - vKind.w));
      c += vec3(0.5, 0.9, 1.0) * line(edge - 0.93, 0.02) * 0.6;
      o = 0.93;
    }
    // my shadow falls on the next wall: corners in my own colour
    if (face && vLit.x > 0.01) {
      vec2 q = abs(p);
      float corner = step(0.56, min(q.x, q.y)) * line(edge - 0.8, 0.045) + step(0.8, edge) * 0.0;
      c += uMine * (corner * 1.4 + 0.1) * vLit.x;
      o = max(o, corner * vLit.x);
      if (kind < 0.5) { c += vec3(0.5, 0.06, 0.04) * vLit.x * (0.35 + 0.3 * uBeat); }
    }
    c += vec3(1.0, 0.9, 0.7) * vLit.z * (0.4 + 0.6 * smoothstep(0.4, 1.0, edge));
    c = mix(c, uDeep * 0.7, vFar * 0.75);
    o *= vLit.y * (1.0 - vFar * 0.55);
    if (o < 0.004) discard;
    gl_FragColor = vec4(c, o);
    #include <colorspace_fragment>
  }
`;

/** The far end of everything: night, the gold ring of the title, and a flower with as many petals as there are directions. */
export const SKY_VERTEX = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;
export const SKY_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime, uBeat, uDim, uAspect, uDepth, uCalm, uFall, uRich;
  uniform vec2 uEye;
  uniform vec3 uNight, uGlow, uGold;
  varying vec2 vP;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
  float line(float d, float w) { float a = fwidth(d) * 1.3; return 1.0 - smoothstep(w, w + a, abs(d)); }
  void main() {
    vec2 p = vP * vec2(uAspect, 1.0) / min(uAspect, 1.0);
    vec2 q = p - uEye;
    float r = length(q), a = atan(q.y, q.x), t = uTime * (1.0 - 0.8 * uCalm);
    vec3 c = mix(uNight * 1.3, uNight * 0.45, smoothstep(0.0, 1.7, r));
    if (uRich > 0.5) {
      float cloud = fbm(q / (0.35 + r) * 2.1 + vec2(0.0, -t * 0.05) + floor(uDim) * 3.0) * fbm(p * 1.3 + 9.0 - t * 0.02);
      c += uGlow * cloud * cloud * 1.15 * smoothstep(0.15, 1.1, r);
    }
    c += uGlow * exp(-r * 3.6) * (0.42 + 0.14 * uBeat) * uDepth;
    // stars, in two sheets
    for (int i = 0; i < 2; i++) {
      vec2 g = p * (16.0 + 15.0 * float(i)), id = floor(g);
      float h = hash(id + float(i) * 17.0);
      float s = smoothstep(0.09, 0.0, length(fract(g) - 0.5 - 0.3 * (vec2(hash(id + 3.0), hash(id + 7.0)) - 0.5)));
      c += vec3(0.8, 0.88, 1.0) * s * step(0.86, h) * (0.35 + 0.35 * sin(t * 2.0 + h * 90.0));
    }
    // the ring, and its flower
    float R = 0.3 + 0.012 * uBeat, n = max(uDim, 1.0);
    float ring = line(r - R, 0.004) + 0.5 * line(r - R * 1.12, 0.0012) + 0.35 * line(r - R * 1.75, 0.001);
    float turn = a + t * 0.07;
    float flower = line(r - R * (1.12 + 0.3 * pow(abs(cos(turn * n * 0.5)), 0.7)), 0.0014) + 0.6 * line(r - R * (0.5 + 0.34 * abs(cos(turn * n * 0.5 + 0.7))), 0.0012);
    c += uGold * (ring * 0.8 + flower * 0.45) * uDepth * (0.75 + 0.35 * uBeat);
    c += uGold * exp(-abs(r - R) * 26.0) * 0.28 * uDepth;
    c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.5, 0.32, 0.42), uFall * 0.7);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A being of light: bright at its rim, in its own colour. */
export const CORE_VERTEX = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }
`;
export const CORE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uHue; uniform float uPulse; uniform float uShow;
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN), v = normalize(vV);
    float f = 1.0 - abs(dot(n, v)), l = 0.5 + 0.5 * dot(n, normalize(vec3(0.3, 0.9, 0.5)));
    vec3 c = uHue * (0.35 + 0.6 * l) + vec3(1.0, 0.96, 0.88) * (pow(f, 3.0) * 0.6 + 0.07 * uPulse);
    gl_FragColor = vec4(c, uShow);
    #include <colorspace_fragment>
  }
`;
export const SPARK_VERTEX = /* glsl */ `
  attribute vec4 aHue; attribute float aSize; varying vec4 vHue; uniform float uPixels;
  void main() { vHue = aHue; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uPixels * projectionMatrix[1][1] / -mv.z, 0.0, 90.0); gl_Position = projectionMatrix * mv; }
`;
export const SPARK_FRAGMENT = /* glsl */ `
  precision mediump float; varying vec4 vHue;
  void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float o = pow(max(0.0, 1.0 - d), 1.8) * vHue.a; if (o < 0.01) discard; gl_FragColor = vec4(vHue.rgb * o, o); 
    #include <colorspace_fragment>
  }
`;
