import * as THREE from 'three';

/**
 * The divine Watchers in their vast cosmic forms, standing behind each world in the sky,
 * inspired by Śrī Kṛṣṇa's viśva-rūpa shown to Arjuna (Bhagavad Gītā ch. 11): "many faces and
 * eyes" (11.10), many arms bearing divine weapons, the whole universe in one body (11.13), and a
 * radiance "as if a thousand suns rose at once in the sky" (11.12). To see it, Arjuna had to be
 * given a divine eye (11.8), which is exactly what each world in this game is about: a new
 * sense for one more dimension.
 *
 * Painted procedurally in one shader on a camera-facing card placed far away in each world, so
 * the world stays in front of it. The faces are serene; the eyes blink and follow you.
 */

export type WatcherVariant =
  | 'narada'
  | 'ananta'
  | 'trivikrama'
  | 'hanuman'
  | 'krishna'
  | 'brahma'
  | 'shiva'
  | 'mahavishnu';

/** Attribute held in a hand (drawn at the end of each arm). */
const SYM = { none: 0, chakra: 1, shankha: 2, gada: 3, padma: 4, trishul: 5, damaru: 6, flute: 7, book: 8, kamandalu: 9, veena: 10 };

interface VariantStyle {
  skin: number;
  iris: number;
  /** 0 none · 1 Vaiṣṇava ūrdhva-puṇḍra · 2 sindoor · 3 tripuṇḍra + third eye · 4 red bindu */
  tilak: number;
  opening: number;
  /** 0 single face · 1 viśva-rūpa (many faces) · 2 caturmukha (4) · 3 serpent hoods */
  faces: number;
  arms: number[];
  crown?: boolean;
  feather?: boolean;
  muzzle?: boolean;
  crescent?: boolean;
  stream?: boolean;
  bubbles?: boolean;
  hoodsBehind?: boolean;
  tail?: boolean;
  /** Hanumān: the form slowly grows and shrinks (aṇimā and mahimā). */
  breathe?: boolean;
}

const S = SYM;
const STYLES: Record<WatcherVariant, VariantStyle> = {
  narada: { skin: 0xffd9a8, iris: 0x3a2516, tilak: 1, opening: 0.9, faces: 0, arms: [S.veena] },
  ananta: { skin: 0xe9f5ee, iris: 0xf2b829, tilak: 0, opening: 1, faces: 3, arms: [] },
  trivikrama: {
    skin: 0x3f6df2, iris: 0x24160e, tilak: 1, opening: 1, faces: 0, crown: true,
    arms: [S.shankha, S.chakra, S.gada, S.padma],
  },
  hanuman: {
    skin: 0xff9a3c, iris: 0x4a2a10, tilak: 2, opening: 1, faces: 0, crown: true, muzzle: true, tail: true, breathe: true,
    arms: [S.gada, S.padma],
  },
  krishna: {
    skin: 0x2f5ae8, iris: 0x1e130c, tilak: 1, opening: 1, faces: 1, crown: true, feather: true,
    arms: [S.chakra, S.shankha, S.gada, S.padma, S.flute, S.chakra, S.shankha, S.gada, S.padma, S.chakra, S.shankha, S.gada, S.padma, S.flute, S.chakra, S.gada],
  },
  brahma: { skin: 0xffbf5e, iris: 0x3a2412, tilak: 4, opening: 0.9, faces: 2, crown: true, arms: [S.book, S.kamandalu, S.padma, S.padma] },
  shiva: {
    skin: 0x9db3f0, iris: 0x1f1a2a, tilak: 3, opening: 0.42, faces: 0, crescent: true, stream: true,
    arms: [S.trishul, S.damaru, S.none, S.none],
  },
  mahavishnu: {
    skin: 0x3558ee, iris: 0x1e130c, tilak: 1, opening: 0.38, faces: 0, crown: true, bubbles: true, hoodsBehind: true,
    arms: [S.shankha, S.chakra, S.gada, S.padma],
  },
};

const ASPECT = 1.25;
const MAX_ARMS = 16;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uOpen, uTilak, uFaces, uArmCount, uFade, uGlow;
  uniform float uCrown, uFeather, uMuzzle, uCrescent, uStream, uBubbles, uHoodsBehind, uTail;
  uniform float uArms[${MAX_ARMS}];
  uniform vec3 uSkin, uIris;
  uniform vec2 uLook;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
  float lens(vec2 q, float w, float h) {
    float R = (w * w + h * h) / (2.0 * h), c = R - h;
    return max(length(q - vec2(0.0, -c)) - R, length(q - vec2(0.0, c)) - R);
  }
  float fill(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
  void over(inout vec4 dst, vec3 c, float a) { dst.rgb = mix(dst.rgb, c, a); dst.a = max(dst.a, a); }

  const vec3 GOLD = vec3(1.0, 0.78, 0.3);
  const vec3 INK = vec3(0.07, 0.04, 0.05);

  // ───────────── a serene eye, in face-local units ─────────────
  void eye(inout vec4 o, vec2 p, vec2 centre, float side, float open, float slit, vec3 irisCol, vec3 skin) {
    vec2 q = p - centre;
    q.x *= side;
    q = rot(-0.1) * q;
    if (q.x > 0.0) q.x *= 0.86;
    q.y -= 0.18 * q.x * q.x;
    float w = 0.27, h = 0.115;
    float d = lens(q, w, h);
    if (d < 0.0) {
      float lid = mix(-h * 0.15, h * 1.05, open);
      if (q.y > lid) {
        over(o, skin * 0.8, 1.0);
      } else {
        vec3 c = vec3(0.97, 0.94, 0.9) * (0.82 + 0.18 * smoothstep(0.0, -0.06, d));
        vec2 ic = uLook * vec2(w * 0.42, h * 0.35);
        float ri = h * 0.98, r = length(q - ic);
        float ang = atan(q.y - ic.y, q.x - ic.x);
        vec3 iris = irisCol * (0.75 + 0.35 * smoothstep(ri, ri * 0.35, r)) * (0.9 + 0.1 * sin(ang * 34.0));
        iris = mix(iris * 0.45, iris, smoothstep(ri, ri * 0.82, r));
        if (r < ri) c = iris;
        vec2 pq = q - ic;
        float pupil = slit > 0.5 ? length(pq * vec2(3.2, 0.75)) : length(pq);
        if (pupil < ri * 0.4) c = vec3(0.03, 0.02, 0.03);
        if (length(q - ic - vec2(-ri * 0.3, ri * 0.32)) < ri * 0.16) c = vec3(1.0);
        c *= 1.0 - 0.35 * smoothstep(lid - 0.05, lid, q.y);
        over(o, c, 1.0);
      }
    }
    float liner = (1.0 - smoothstep(0.012, 0.026, abs(d))) * step(-0.03, d);
    float flick = 1.0 - smoothstep(0.008, 0.022, seg(q, vec2(w * 0.95, 0.005), vec2(w + 0.13, 0.06)));
    over(o, INK, max(liner, flick));
    float brow = abs(length(q - vec2(0.0, -0.36)) - 0.55);
    float b = (1.0 - smoothstep(0.008, 0.024 * (1.0 - abs(q.x) * 1.8), brow)) * smoothstep(0.32, 0.0, abs(q.x)) * step(0.12, q.y);
    over(o, INK, b);
  }

  // ───────────── a face: oval, eyes, nose, smile, tilak, earrings, crown ─────────────
  void face(inout vec4 o, vec2 p, vec2 c, float s, vec3 skin, float open, float crown, float tilak, float muzzle) {
    vec2 q = (p - c) / s;
    float oval = length(q / vec2(0.8, 1.0) - vec2(0.0, 0.1)) - 1.0;
    if (oval > 0.35 && (crown < 0.5 || q.y < 0.5)) return;
    for (int k = 0; k < 2; k++) {
      float sx = k == 0 ? -1.0 : 1.0;
      float ring = abs(length(q - vec2(sx * 0.82, -0.32)) - 0.11) - 0.035;
      over(o, GOLD, fill(ring, 0.02));
    }
    vec3 sk = skin * (0.75 + 0.3 * smoothstep(0.2, -0.8, oval)) * (0.92 + 0.08 * q.y);
    over(o, sk, fill(oval, 0.03));
    if (oval < 0.05) {
      if (muzzle > 0.5) {
        float m = length((q - vec2(0.0, -0.48)) / vec2(0.5, 0.36)) - 1.0;
        over(o, mix(skin, vec3(1.0, 0.86, 0.62), 0.6), fill(m, 0.04) * 0.95);
      }
      eye(o, q, vec2(-0.42, 0.0), -1.0, open, 0.0, uIris, skin);
      eye(o, q, vec2(0.42, 0.0), 1.0, open, 0.0, uIris, skin);
      float nose = seg(q, vec2(0.0, -0.08), vec2(0.03, -0.3));
      over(o, skin * 0.55, (1.0 - smoothstep(0.012, 0.03, nose)) * 0.7);
      float lips = lens(q - vec2(0.0, -0.56), 0.2, 0.055);
      over(o, vec3(0.78, 0.22, 0.25), fill(lips, 0.012));
      float smile = abs(length(q - vec2(0.0, -0.36)) - 0.22) + step(-0.5, q.y);
      over(o, INK, (1.0 - smoothstep(0.006, 0.016, smile)) * step(abs(q.x), 0.2));
      if (tilak > 0.5 && tilak < 1.5) {
        float u = min(seg(q, vec2(-0.07, 0.3), vec2(-0.07, 0.64)), seg(q, vec2(0.07, 0.3), vec2(0.07, 0.64)));
        u = min(u, abs(length(q - vec2(0.0, 0.3)) - 0.07) + step(0.3, q.y) * 10.0);
        over(o, vec3(1.0, 0.93, 0.72), 1.0 - smoothstep(0.014, 0.026, u));
        over(o, vec3(0.88, 0.1, 0.12), 1.0 - smoothstep(0.01, 0.022, seg(q, vec2(0.0, 0.34), vec2(0.0, 0.6))));
      } else if (tilak > 1.5 && tilak < 2.5) {
        float st = seg(q, vec2(0.0, 0.26), vec2(0.0, 0.62));
        over(o, vec3(0.95, 0.25, 0.08), 1.0 - smoothstep(0.03, 0.045, st));
      } else if (tilak > 2.5 && tilak < 3.5) {
        for (int i = 0; i < 3; i++) {
          float y = 0.46 + float(i) * 0.075;
          over(o, vec3(0.97, 0.97, 0.95), 1.0 - smoothstep(0.012, 0.024, seg(q, vec2(-0.42, y), vec2(0.42, y))));
        }
        over(o, vec3(0.85, 0.1, 0.12), fill(length(q - vec2(0.0, 0.535)) - 0.03, 0.01));
        float third = abs(lens(rot(1.5708) * (q - vec2(0.0, 0.28)), 0.1, 0.035)) - 0.008;
        over(o, INK, fill(third, 0.006));
      } else if (tilak > 3.5) {
        over(o, vec3(0.88, 0.1, 0.12), fill(length(q - vec2(0.0, 0.36)) - 0.035, 0.01));
      }
    }
    if (crown > 0.5) {
      vec2 cq = q - vec2(0.0, 0.92);
      float halfW = mix(0.66, 0.16, clamp(cq.y / 0.9, 0.0, 1.0));
      float tower = max(abs(cq.x) - halfW, max(-cq.y, cq.y - 0.95));
      float tiers = 0.85 + 0.15 * step(0.5, fract(cq.y * 6.0));
      over(o, GOLD * tiers, fill(tower, 0.02));
      for (int j = 0; j < 3; j++) {
        float jy = 0.12 + float(j) * 0.3;
        over(o, j == 1 ? vec3(0.1, 0.6, 0.4) : vec3(0.9, 0.1, 0.2), fill(length(cq - vec2(0.0, jy)) - 0.07, 0.015));
      }
    }
  }

  // ───────────── things held in the hands ─────────────
  void symbol(inout vec4 o, vec2 q, float type) {
    if (type < 0.5) {
      over(o, uSkin * 1.1, fill(length(q) - 0.05, 0.01));
    } else if (type < 1.5) {
      float r = length(q), a = atan(q.y, q.x) + uTime * 2.0;
      float ring = abs(r - 0.085) - 0.016;
      over(o, GOLD, fill(ring, 0.01));
      over(o, GOLD, fill(abs(sin(a * 4.0)) * r - 0.012, 0.006) * step(r, 0.085));
      over(o, vec3(1.0, 0.55, 0.15), fill(r - 0.025, 0.01));
    } else if (type < 2.5) {
      float body = length((q - vec2(0.0, -0.01)) / vec2(0.06, 0.1)) - 1.0;
      over(o, vec3(0.98, 0.96, 0.9), fill(body, 0.05));
      float sp = abs(length(q - vec2(0.0, 0.05)) - 0.03) - 0.008;
      over(o, vec3(0.7, 0.6, 0.5), fill(sp, 0.006));
    } else if (type < 3.5) {
      over(o, GOLD * 0.85, 1.0 - smoothstep(0.012, 0.022, seg(q, vec2(0.0, -0.12), vec2(0.0, 0.05))));
      over(o, GOLD, fill(length(q - vec2(0.0, 0.1)) - 0.075, 0.01));
    } else if (type < 4.5) {
      for (int i = 0; i < 5; i++) {
        float a = -0.9 + float(i) * 0.45;
        vec2 pq = rot(a) * (q - vec2(0.0, -0.03));
        over(o, mix(vec3(1.0, 0.55, 0.7), vec3(1.0, 0.85, 0.9), clamp(pq.y * 6.0, 0.0, 1.0)), fill(lens(pq - vec2(0.0, 0.06), 0.03, 0.07), 0.01));
      }
    } else if (type < 5.5) {
      float shaft = seg(q, vec2(0.0, -0.16), vec2(0.0, 0.12));
      float prong = min(seg(q, vec2(-0.07, 0.04), vec2(-0.07, 0.14)), seg(q, vec2(0.07, 0.04), vec2(0.07, 0.14)));
      float bar = seg(q, vec2(-0.07, 0.04), vec2(0.07, 0.04));
      over(o, vec3(0.85, 0.88, 0.95), 1.0 - smoothstep(0.01, 0.02, min(shaft, min(prong, bar))));
    } else if (type < 6.5) {
      float d = max(abs(q.y) - 0.06, abs(q.x) - (0.02 + abs(q.y) * 0.9));
      over(o, vec3(0.75, 0.5, 0.3), fill(d, 0.01));
    } else if (type < 7.5) {
      over(o, vec3(0.75, 0.55, 0.3), 1.0 - smoothstep(0.012, 0.02, seg(q, vec2(-0.14, -0.04), vec2(0.14, 0.04))));
    } else if (type < 8.5) {
      over(o, vec3(0.85, 0.2, 0.15), fill(max(abs(q.x) - 0.07, abs(q.y) - 0.05), 0.01));
    } else if (type < 9.5) {
      over(o, GOLD * 0.9, fill(length(q - vec2(0.0, -0.02)) - 0.065, 0.01));
    } else {
      over(o, vec3(0.6, 0.38, 0.2), 1.0 - smoothstep(0.012, 0.02, seg(q, vec2(-0.22, -0.1), vec2(0.22, 0.1))));
      over(o, vec3(0.7, 0.45, 0.25), fill(length(q - vec2(-0.2, -0.09)) - 0.07, 0.01));
      over(o, vec3(0.7, 0.45, 0.25), fill(length(q - vec2(0.2, 0.09)) - 0.05, 0.01));
    }
  }

  // ───────────── the cosmos inside the body ─────────────
  vec3 cosmos(vec2 p) {
    float n = fbm(p * 2.5 + vec2(uTime * 0.02, 0.0));
    vec3 c = mix(vec3(0.03, 0.03, 0.12), vec3(0.25, 0.08, 0.35), n);
    c = mix(c, vec3(0.05, 0.3, 0.45), smoothstep(0.55, 0.8, fbm(p * 4.0 - 3.0)));
    vec2 g = floor(p * 60.0);
    float st = step(0.985, hash(g)) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(g + 7.0) * 30.0));
    c += vec3(1.0, 0.95, 0.85) * st * (1.0 - smoothstep(0.0, 0.5, length(fract(p * 60.0) - 0.5)));
    vec2 gq = rot(uTime * 0.05) * (p - vec2(0.16, -0.62));
    float r = length(gq), a = atan(gq.y, gq.x);
    float spiral = pow(0.5 + 0.5 * cos(2.0 * (a - log(r + 0.01) * 3.0)), 6.0) * exp(-r * 9.0);
    c += vec3(0.9, 0.8, 1.0) * (spiral * 1.2 + exp(-r * 40.0));
    return c;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(2.0 * ${ASPECT.toFixed(2)}, 2.0);
    float t = uTime;
    vec2 head = vec2(0.0, 0.3);
    float fs = 0.3;
    vec4 o = vec4(0.0);

    // 1) Radiance of a thousand suns, and the ring of flames behind the head
    vec2 rq = p - head;
    float rr = length(rq), ra = atan(rq.y, rq.x);
    float rays = pow(0.5 + 0.5 * cos(ra * 28.0 + t * 0.15), 10.0) + 0.6 * pow(0.5 + 0.5 * cos(ra * 11.0 - t * 0.1), 6.0);
    float halo = exp(-rr * 1.6) * (0.55 + 0.45 * rays);
    over(o, mix(vec3(1.0, 0.75, 0.35), vec3(1.0, 0.97, 0.88), exp(-rr * 4.0)), clamp(halo * 1.1, 0.0, 1.0));
    over(o, GOLD, fill(abs(rr - 0.5) - 0.012, 0.01) * 0.9);
    for (int f = 0; f < 36; f++) {
      float a = float(f) / 36.0 * 6.2832;
      vec2 fq = rot(-a + 1.5708) * (rq - vec2(cos(a), sin(a)) * 0.52);
      over(o, mix(GOLD, vec3(1.0, 0.45, 0.1), 0.4), fill(lens(fq, 0.02, 0.045 + 0.01 * sin(t * 4.0 + float(f))), 0.006) * 0.9);
    }

    // 2) Serpent hoods: Ananta's seven heads, or sheltering Viṣṇu
    if (uHoodsBehind > 0.5 || uFaces > 2.5) {
      bool serpent = uFaces > 2.5;
      for (int i = 0; i < 7; i++) {
        float a = mix(0.45, 2.69, float(i) / 6.0);
        vec2 c = head + vec2(cos(a), sin(a) * 0.9) * (serpent ? 0.42 : 0.36) + vec2(0.0, serpent ? -0.05 : 0.02);
        vec2 hq = rot(a - 1.5708) * (p - c);
        float hood = length(hq * vec2(1.0, 0.75)) - (serpent ? 0.2 : 0.15);
        vec3 scales = mix(vec3(0.15, 0.5, 0.45), vec3(0.3, 0.7, 0.55), 0.5 + 0.5 * sin(hq.x * 60.0) * sin(hq.y * 60.0));
        over(o, scales, fill(hood, 0.01));
        over(o, mix(GOLD, vec3(0.95), 0.4), 1.0 - smoothstep(0.006, 0.016, abs(hood)));
        if (serpent) {
          vec2 eq = (hq - vec2(0.0, 0.03)) / 0.18;
          eye(o, eq, vec2(-0.42, 0.0), -1.0, uOpen, 1.0, uIris, uSkin);
          eye(o, eq, vec2(0.42, 0.0), 1.0, uOpen, 1.0, uIris, uSkin);
        }
      }
    }

    // 3) Many arms fanning out like a wheel, each holding a divine attribute
    for (int i = 0; i < ${MAX_ARMS}; i++) {
      if (float(i) >= uArmCount) break;
      float side = mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0;
      float k = floor(float(i) / 2.0);
      float perSide = ceil(uArmCount / 2.0);
      float spread = perSide <= 1.0 ? 0.5 : k / (perSide - 1.0);
      float ang = mix(0.35, 2.4, spread) + 0.04 * sin(t * 0.8 + float(i));
      vec2 shoulder = vec2(side * 0.24, -0.1);
      vec2 elbow = shoulder + vec2(side * cos(ang) * 0.33, sin(ang) * 0.3);
      vec2 hand = elbow + vec2(side * cos(ang - 0.5) * 0.3, sin(ang - 0.5) * 0.28 + 0.1);
      float arm = min(seg(p, shoulder, elbow) - 0.045, seg(p, elbow, hand) - 0.038);
      over(o, INK, fill(arm - 0.012, 0.008));
      over(o, uSkin * (0.85 + 0.15 * sin(t + float(i))), fill(arm, 0.008));
      over(o, GOLD, fill(length(p - mix(elbow, hand, 0.8)) - 0.046, 0.006) * step(arm, 0.0));
      symbol(o, (p - hand) / 1.25, uArms[i]);
    }

    // 4) Hanumān's tail curling up behind
    if (uTail > 0.5) {
      float tail = 1e3;
      for (int i = 0; i < 24; i++) {
        float s0 = float(i) / 24.0, s1 = float(i + 1) / 24.0;
        vec2 a0 = vec2(0.55 + 0.45 * sin(s0 * 3.0 + 0.4), -0.6 + s0 * 1.35 + 0.1 * sin(t + s0 * 6.0));
        vec2 a1 = vec2(0.55 + 0.45 * sin(s1 * 3.0 + 0.4), -0.6 + s1 * 1.35 + 0.1 * sin(t + s1 * 6.0));
        tail = min(tail, seg(p, a0, a1) - mix(0.045, 0.02, s0));
      }
      over(o, uSkin * 0.85, fill(tail, 0.008));
    }

    // 5) The body: shoulders and chest filled with the whole universe, rimmed in gold
    float chest = length((p - vec2(0.0, -0.62)) / vec2(0.52, 0.5)) - 1.0;
    float shoulders = length((p - vec2(0.0, -0.2)) / vec2(0.42, 0.14)) - 1.0;
    float neck = max(abs(p.x) - 0.1, abs(p.y - 0.02) - 0.14);
    float body = min(min(chest, shoulders), neck * 3.0);
    if (uFaces < 2.5) {
      over(o, cosmos(p), fill(body, 0.02));
      over(o, GOLD, (1.0 - smoothstep(0.005, 0.025, abs(body))) * 0.9);
      for (int i = 0; i < 15; i++) {
        float s = float(i) / 14.0;
        vec2 fp = vec2(mix(-0.3, 0.3, s), -0.18 - 0.45 * (1.0 - pow(abs(s * 2.0 - 1.0), 1.6)));
        vec3 fc = mod(float(i), 3.0) < 1.0 ? vec3(1.0, 0.45, 0.2) : (mod(float(i), 3.0) < 2.0 ? vec3(1.0, 0.85, 0.3) : vec3(0.95, 0.95, 0.9));
        over(o, fc, fill(length(p - fp) - 0.022, 0.006));
      }
    } else {
      for (int i = 0; i < 3; i++) {
        float y = -0.35 - float(i) * 0.22;
        float coil = abs(length((p - vec2(0.0, y)) / vec2(0.62 - float(i) * 0.05, 0.12)) - 1.0) * 0.12 - 0.035;
        over(o, mix(cosmos(p), vec3(0.55, 0.85, 0.75), 0.35), fill(coil, 0.008));
        over(o, GOLD, (1.0 - smoothstep(0.003, 0.01, abs(coil))) * 0.8);
      }
    }

    // 6) Faces: many (viśva-rūpa), four (Brahmā), or one
    vec3 tints[4];
    tints[0] = uSkin; tints[1] = vec3(1.0, 0.78, 0.4); tints[2] = vec3(0.95, 0.92, 0.88); tints[3] = vec3(0.95, 0.55, 0.35);
    if (uFaces > 0.5 && uFaces < 1.5) {
      for (int i = 0; i < 8; i++) {
        float a = mix(0.25, 2.89, float(i) / 7.0);
        vec2 c = head + vec2(cos(a) * 0.36, sin(a) * 0.3 + 0.08);
        face(o, p, c, fs * 0.42, tints[int(mod(float(i), 4.0))], uOpen, 1.0, 1.0, 0.0);
      }
    } else if (uFaces > 1.5 && uFaces < 2.5) {
      face(o, p, head + vec2(-0.27, -0.02), fs * 0.62, uSkin * 0.92, uOpen, 1.0, uTilak, 0.0);
      face(o, p, head + vec2(0.27, -0.02), fs * 0.62, uSkin * 0.92, uOpen, 1.0, uTilak, 0.0);
      face(o, p, head + vec2(0.0, 0.3), fs * 0.5, uSkin * 0.85, uOpen, 1.0, uTilak, 0.0);
    }
    if (uFaces < 2.5) {
      if (uStream > 0.5) {
        float jata = length((p - head - vec2(0.0, 0.34)) / vec2(0.2, 0.17)) - 1.0;
        over(o, vec3(0.2, 0.13, 0.1) * (0.8 + 0.2 * sin(p.x * 80.0 + p.y * 40.0)), fill(jata, 0.02));
      }
      face(o, p, head, fs, uSkin, uOpen, uCrown, uTilak, uMuzzle);
    }

    // 7) Kṛṣṇa's peacock feather, Śiva's crescent, Gaṅgā pouring from His hair
    if (uFeather > 0.5) {
      vec2 fq = rot(-0.35) * (p - head - vec2(0.1, 0.62));
      float vane = length(fq * vec2(1.6, 0.75)) - 0.075;
      float es = length(fq * vec2(1.6, 0.9) - vec2(0.0, 0.03));
      if (vane < 0.0) {
        vec3 c = vec3(0.1, 0.55, 0.4);
        c = mix(c, vec3(0.1, 0.3, 0.85), smoothstep(0.06, 0.035, es));
        c = mix(c, vec3(0.95, 0.75, 0.2), smoothstep(0.035, 0.025, es));
        c = mix(c, vec3(0.05, 0.1, 0.4), smoothstep(0.02, 0.01, es));
        over(o, c, 1.0);
      }
    }
    if (uCrescent > 0.5) {
      vec2 cq = p - head - vec2(-0.13, 0.4);
      float moon = max(length(cq) - 0.065, -(length(cq - vec2(0.03, 0.02)) - 0.058));
      over(o, vec3(0.98, 0.97, 0.9), fill(moon, 0.006));
    }
    if (uStream > 0.5) {
      float x = 0.06 + 0.05 * sin(p.y * 4.0 + t * 0.6) - (head.y + 0.4 - p.y) * 0.4;
      float w = 0.03 + 0.012 * sin(p.y * 9.0 - t * 4.0);
      float stream = smoothstep(w, w * 0.4, abs(p.x - x)) * step(p.y, head.y + 0.45) * step(-0.95, p.y);
      vec3 water = mix(vec3(0.6, 0.85, 1.0), vec3(1.0), 0.5 + 0.5 * sin(p.y * 50.0 + t * 8.0));
      over(o, water, stream * 0.9);
    }

    // 8) Universes drifting out like bubbles (Mahā-Viṣṇu)
    if (uBubbles > 0.5) {
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        vec2 c = vec2(sin(fi * 2.4 + t * 0.07) * 1.05, mod(fi * 0.37 + t * 0.04, 2.0) - 1.0);
        float r = 0.035 + 0.03 * hash(vec2(fi, 1.0));
        over(o, vec3(0.8, 0.9, 1.0), (1.0 - smoothstep(0.003, 0.01, abs(length(p - c) - r))) * 0.9);
        over(o, vec3(0.6, 0.7, 1.0), fill(length(p - c) - r, 0.004) * 0.25);
      }
    }

    // 9) Clouds at the feet of the form
    float cloud = fbm(p * 1.8 + vec2(t * 0.03, -t * 0.012));
    float below = smoothstep(-0.55, -0.98, p.y);
    float cloudMask = clamp((cloud * 1.6 - 0.25) * below + below * 0.5, 0.0, 1.0);
    over(o, mix(vec3(1.0, 0.92, 0.8), uSkin * 0.5 + 0.5, 0.3) * (0.8 + 0.3 * cloud), cloudMask);

    float edge = smoothstep(1.0, 0.9, abs(vUv.x * 2.0 - 1.0)) * smoothstep(1.0, 0.92, abs(vUv.y * 2.0 - 1.0));
    gl_FragColor = vec4(o.rgb * uGlow, o.a * edge * uFade);
    #include <colorspace_fragment>
  }
`;

export class CelestialWatcher {
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private look = new THREE.Vector2();
  private nextBlink = 3;
  private blink = 0;
  private readonly style: VariantStyle;
  private readonly ndcA = new THREE.Vector3();
  private readonly ndcB = new THREE.Vector3();
  private baseScale = 1;

  constructor(variant: WatcherVariant) {
    this.style = STYLES[variant];
    const s = this.style;
    const arms = new Array(MAX_ARMS).fill(0);
    s.arms.slice(0, MAX_ARMS).forEach((a, i) => (arms[i] = a));
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSkin: { value: new THREE.Color(s.skin) },
        uIris: { value: new THREE.Color(s.iris) },
        uLook: { value: new THREE.Vector2() },
        uOpen: { value: s.opening },
        uTilak: { value: s.tilak },
        uFaces: { value: s.faces },
        uArmCount: { value: Math.min(MAX_ARMS, s.arms.length) },
        uArms: { value: arms },
        uCrown: { value: s.crown ? 1 : 0 },
        uFeather: { value: s.feather ? 1 : 0 },
        uMuzzle: { value: s.muzzle ? 1 : 0 },
        uCrescent: { value: s.crescent ? 1 : 0 },
        uStream: { value: s.stream ? 1 : 0 },
        uBubbles: { value: s.bubbles ? 1 : 0 },
        uHoodsBehind: { value: s.hoodsBehind ? 1 : 0 },
        uTail: { value: s.tail ? 1 : 0 },
        uFade: { value: 0 },
        uGlow: { value: 1 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * ASPECT, 2), this.material);
    this.mesh.renderOrder = -5;
    this.mesh.frustumCulled = false;
  }

  /**
   * Stands the form in the world where `camera` currently sees screen point (ndcX, ndcY),
   * `distance` away and `heightFraction` of the screen tall. It then stays there, far behind the
   * world (which therefore stays in front of it), even as the camera moves.
   */
  placeInView(camera: THREE.PerspectiveCamera, ndcX: number, ndcY: number, distance: number, heightFraction: number): void {
    camera.updateMatrixWorld();
    const p = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera);
    const dir = p.sub(camera.position).normalize();
    this.mesh.position.copy(camera.position).addScaledVector(dir, distance);
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.baseScale = (visibleHeight * heightFraction) / 2;
    this.mesh.scale.setScalar(this.baseScale);
    this.mesh.quaternion.copy(camera.quaternion);
  }

  /** Neon worlds bloom anything bright: keep the form a little dimmer there. */
  setGlow(amount: number): void {
    this.material.uniforms.uGlow.value = amount;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }

  /** Eyes follow `target`; slow blinks; always faces the camera. */
  update(dt: number, elapsed: number, camera: THREE.Camera, target: THREE.Vector3): void {
    const u = this.material.uniforms;
    u.uTime.value = elapsed;
    u.uFade.value = Math.min(1, u.uFade.value + dt * 0.4);
    this.mesh.quaternion.copy(camera.quaternion);
    if (this.style.breathe) {
      // Passing along W, the part of Him in our world swells and shrinks
      this.mesh.scale.setScalar(this.baseScale * (0.82 + 0.18 * (0.5 + 0.5 * Math.sin(elapsed * 0.45))));
    }

    this.ndcA.copy(this.mesh.position).project(camera);
    this.ndcB.copy(target).project(camera);
    const want = new THREE.Vector2(this.ndcB.x - this.ndcA.x, this.ndcB.y - this.ndcA.y);
    if (want.lengthSq() > 1) want.normalize();
    this.look.lerp(want, Math.min(1, dt * 3));
    u.uLook.value.copy(this.look);

    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = 1;
      this.nextBlink = 3.5 + Math.random() * 3;
    }
    this.blink = Math.max(0, this.blink - dt * 6);
    u.uOpen.value = this.style.opening * (1 - Math.sin(this.blink * Math.PI));
  }
}
