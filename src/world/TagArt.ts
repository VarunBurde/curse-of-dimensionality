import * as THREE from 'three';
import { CURVE, HALF, beside } from '../core/world/Globe';
import { ground } from '../core/world/Land';
import { PLAYER_COLORS } from '../net/CoopSession';
import type { Batch } from '../roads/Archipelago';

/** What a game of tag looks like, seen from anywhere: see WorldView.tag. */
export interface TagGame {
  it: { x: number; y: number; z: number } | null;
  ready: boolean;
  /** 0 to 1 while they must still stand. */
  charge: number;
  mine: boolean;
  reach: number;
  /** The slot of whoever is it, and everybody who plays (one bit each). */
  who?: number;
  plays?: number;
}
/** What there is to know here of somebody in the world (see Figure in WorldView). */
interface Rider {
  x: number;
  y: number;
  z: number;
  face: number;
  speed: number;
  down: boolean;
}
type Spot = { x: number; y: number; z: number };

/** The colour of whoever is it. */
export const HOT = 0xff5a3a;
const TAU = Math.PI * 2,
  smooth = THREE.MathUtils.smoothstep,
  damp = THREE.MathUtils.damp;

// ── light that lies behind somebody ──────────────────────────────────────
/** Seconds a ribbon lasts, points it can hold, and numbers to a point: place, colour, strength, age. */
const LIFE = 2.8,
  POINTS = 200,
  EACH = 8,
  /** The furthest two points may lie apart: the land is bent point by point. */
  APART = 16;
/** Shared by every ribbon: how many metres one pixel is at one metre off, how far one sees over level ground, and the haze. */
const lens = { uPixel: { value: 0.001 }, uSees: { value: 130 }, uFog: { value: 620 } };

/**
 * A strip of light through a row of places, always turned to the eye: from behind it lies along the road, from the side it
 * stands up from it. Never thinner than a few pixels; and where the land has sunk under the horizon it is lifted to it, so
 * that a runner four hundred metres off can still be followed. One draw, and nothing made anew.
 */
class Ribbon {
  readonly at = new Float32Array(POINTS * EACH);
  count = 0;
  private g = new THREE.BufferGeometry();
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private place = attribute(3);
  private along = attribute(3);
  private tint = attribute(4);
  private age = attribute(1);

  constructor(scene: THREE.Scene, wide: number, white: number) {
    const side = new Float32Array(POINTS * 2),
      ix: number[] = [];
    for (let i = 0; i < POINTS; i++) {
      side[i * 2] = -1;
      side[i * 2 + 1] = 1;
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    this.g.setAttribute('position', this.place);
    this.g.setAttribute('along', this.along);
    this.g.setAttribute('tint', this.tint);
    this.g.setAttribute('age', this.age);
    this.g.setAttribute('side', new THREE.BufferAttribute(side, 1));
    this.g.setIndex(ix);
    this.mesh = new THREE.Mesh(
      this.g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...lens, uWide: { value: wide }, uWhite: { value: white } },
        vertexShader: /* glsl */ `
          attribute vec3 along; attribute vec4 tint; attribute float age; attribute float side;
          uniform float uPixel, uSees, uWide;
          varying vec4 vTint; varying float vSide, vAge, vFar;
          void main(){
            vec3 p = position;
            float far = distance(p.xz, cameraPosition.xz);
            float under = max(0., far - uSees);
            p.y += under * under * ${(1 / (2 * CURVE)).toExponential(6)};
            vec3 eye = cameraPosition - p;
            vec3 across = cross(along, eye);
            across /= max(length(across), 1e-4);
            float wide = max(uWide * (.55 + .75 * min(1., age * 3.)) * (1. - age * age), length(eye) * uPixel * (3.6 - 2. * age));
            p.y += wide * abs(across.y);
            p += across * side * wide;
            vTint = tint; vSide = side; vAge = age; vFar = far;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uFog, uWhite;
          varying vec4 vTint; varying float vSide, vAge, vFar;
          void main(){
            float off = abs(vSide), left = clamp(1. - vAge, 0., 1.);
            float core = 1. - smoothstep(.0, .5, off), glow = 1. - smoothstep(.25, 1., off);
            float a = vTint.a * left * sqrt(left) * (.5 * glow + .5 * core);
            // (thin and far off, all of it is core)
            a = mix(a, vTint.a * sqrt(left) * (1. - off * off), .85 * smoothstep(90., 260., vFar));
            a *= smoothstep(4., 15., vFar) * (1. - .3 * smoothstep(.5 * uFog, 1.3 * uFog, vFar));
            if (a < .004) discard;
            gl_FragColor = vec4(mix(vTint.rgb, vec3(1.35, 1.2, 1.05), uWhite * core * left * left), a);
          }`,
      })
    );
    this.mesh.name = 'TagRibbon';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  push(x: number, y: number, z: number, c: THREE.Color, power: number, age = 0): void {
    const a = this.at;
    a.copyWithin(EACH, 0, (POINTS - 1) * EACH);
    (a[0] = x), (a[1] = y), (a[2] = z), (a[3] = c.r), (a[4] = c.g), (a[5] = c.b), (a[6] = power), (a[7] = age);
    this.count = Math.min(POINTS, this.count + 1);
  }
  /** Seconds go by: what is too old falls off the end. */
  wither(dt: number): void {
    for (let i = 0; i < this.count; i++) this.at[i * EACH + 7] += dt / LIFE;
    while (this.count && this.at[(this.count - 1) * EACH + 7] >= 1) this.count--;
  }
  shift(dx: number, dz: number): void {
    for (let i = 0; i < this.count; i++) (this.at[i * EACH] += dx), (this.at[i * EACH + 2] += dz);
  }
  commit(): void {
    const n = this.count,
      a = this.at;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    const p = this.place.array as Float32Array,
      l = this.along.array as Float32Array,
      t = this.tint.array as Float32Array,
      g = this.age.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const q = Math.max(0, i - 1) * EACH,
        r = Math.min(n - 1, i + 1) * EACH,
        x = a[q] - a[r],
        y = a[q + 1] - a[r + 1],
        z = a[q + 2] - a[r + 2],
        d = Math.hypot(x, y, z) || 1;
      for (let k = i * 2; k < i * 2 + 2; k++) {
        for (let j = 0; j < 3; j++) p[k * 3 + j] = a[i * EACH + j];
        (l[k * 3] = x / d), (l[k * 3 + 1] = y / d), (l[k * 3 + 2] = z / d);
        for (let j = 0; j < 4; j++) t[k * 4 + j] = a[i * EACH + 3 + j];
        g[k] = Math.min(1, a[i * EACH + 7]);
      }
    }
    this.g.setDrawRange(0, (n - 1) * 6);
    for (const b of [this.place, this.along, this.tint, this.age]) b.clearUpdateRanges(), b.addUpdateRange(0, n * 2 * b.itemSize), (b.needsUpdate = true);
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.g.dispose();
    this.mesh.material.dispose();
  }
}
const attribute = (size: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(POINTS * 2 * size), size).setUsage(THREE.DynamicDrawUsage);

// ── the circle ───────────────────────────────────────────────────────────
const ROUND = 96,
  /** Across it: a soft skirt within, the edge that catches (on the ground, then the foot of a low wall), and the top of the wall. */
  ROWS = 4;
/** A ring that lies on the land, whatever its shape, with a low wall of light on its edge: the wall is what is seen from far off. */
class Circle {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private place = new THREE.BufferAttribute(new Float32Array((ROUND + 1) * ROWS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(),
      at = new Float32Array((ROUND + 1) * ROWS * 2),
      ix: number[] = [];
    for (let i = 0; i <= ROUND; i++) for (let k = 0; k < ROWS; k++) {
      const v = i * ROWS + k;
      at[v * 2] = i / ROUND;
      at[v * 2 + 1] = [0, 1, 2, 3][k];
      if (i && k && k !== 2) ix.push(v - ROWS - 1, v - ROWS, v - 1, v - 1, v - ROWS, v);
    }
    g.setAttribute('position', this.place);
    g.setAttribute('at', new THREE.BufferAttribute(at, 2));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: {
          uHot: { value: new THREE.Color(HOT) }, uCold: { value: new THREE.Color(0xb4bfcb) },
          uReady: { value: 0 }, uCharge: { value: 0 }, uNear: { value: 0 }, uToward: { value: 0 }, uTurn: { value: 0 }, uShow: { value: 1 }, uLine: { value: 0.06 },
        },
        vertexShader: /* glsl */ `
          attribute vec2 at; varying vec2 vAt; varying float vFar;
          void main(){
            vAt = at;
            vec4 mv = modelViewMatrix * vec4(position, 1.);
            vFar = -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uHot, uCold;
          uniform float uReady, uCharge, uNear, uToward, uTurn, uShow, uLine;
          varying vec2 vAt; varying float vFar;
          void main(){
            float round = vAt.x * 6.2831853;
            float lit = max(uReady, step(vAt.x, uCharge));
            // the arc that faces whoever is all but inside
            float side = uNear * pow(.5 + .5 * cos(round - uToward), 5.);
            float a;
            if (vAt.y <= 1.) {
              float skirt = vAt.y * vAt.y * vAt.y;
              float line = smoothstep(1. - uLine * 1.6, 1. - uLine, vAt.y);
              a = mix(.08, .26 + .3 * side, lit) * skirt + mix(.5, .95, lit) * line;
            } else {
              float up = clamp(vAt.y - 2., 0., 1.);
              // slow bars go round within it, so that one sees it move with its bearer
              float bars = .8 + .2 * smoothstep(-.2, .2, sin(round * 12. - uTurn));
              a = pow(1. - up, 1.7) * mix(.2, .62 * bars + .38 * side, lit);
            }
            vec3 c = mix(uCold, uHot * 1.25, lit);
            c = mix(c, vec3(1.5, 1.2, .9), lit * clamp(side * .85, 0., 1.));
            // (never a pane of light right before the eye)
            a *= uShow * smoothstep(1.2, 6., vFar);
            if (a < .004) discard;
            gl_FragColor = vec4(c, min(1., a));
          }`,
      })
    );
    this.mesh.name = 'TagCircle';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }

  /** Round `p`, `r` metres to the edge and `high` to the top of the wall, higher on the side that `toward` says. */
  lay(p: Spot, r: number, high: number, near = 0, toward = 0): void {
    const v = this.place.array as Float32Array,
      // off the ground (on a roof, on a bridge, in the air) it goes level with the feet, and it gets there softly
      off = smooth(Math.abs(ground(p.x, p.z) - p.y), 0.8, 2.6),
      within = Math.min(r * 0.45, 0.7 + r * 0.14);
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * TAU,
        sx = Math.cos(a),
        sz = Math.sin(a),
        tall = high * (1 + 0.9 * near * (0.5 + 0.5 * Math.cos(a - toward)) ** 5);
      let k = i * ROWS * 3;
      for (let row = 0; row < 2; row++) {
        const q = row ? r : r - within,
          x = sx * q,
          z = sz * q,
          y = (ground(p.x + x, p.z + z) - p.y) * (1 - off) + 0.1;
        (v[k++] = x), (v[k++] = y), (v[k++] = z);
      }
      for (let row = 0; row < 2; row++) (v[k++] = sx * r), (v[k++] = v[i * ROWS * 3 + 4] + row * tall), (v[k++] = sz * r);
    }
    this.place.needsUpdate = true;
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.material.uniforms.uLine.value = Math.min(0.5, (0.1 + r * 0.012) / within);
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A column of light over somebody, turned to the eye, soft at its edges and gone at its top. */
class Pillar {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 1, 1, 12).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uHot: { value: new THREE.Color(HOT) }, uShow: { value: 0 }, uHollow: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          uniform vec3 uHot; uniform float uShow, uHollow; varying vec2 vUv;
          void main(){
            float off = abs(vUv.x * 2. - 1.);
            float body = mix(1. - smoothstep(.15, 1., off), smoothstep(.45, .85, off) * (1. - smoothstep(.88, 1., off)), uHollow);
            float a = uShow * body * (1. - smoothstep(.35, 1., vUv.y)) * smoothstep(0., .03, vUv.y);
            if (a < .004) discard;
            gl_FragColor = vec4(mix(uHot * 1.3, vec3(1.4, 1.15, .95), (1. - smoothstep(0., .4, off)) * .45 * (1. - uHollow)), a);
          }`,
      })
    );
    this.mesh.name = 'TagPillar';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }
  stand(p: Spot, foot: number, wide: number, tall: number, show: number, hollow: number, eye: THREE.Vector3): void {
    const m = this.mesh,
      u = m.material.uniforms;
    m.visible = show > 0.01;
    m.position.set(p.x, p.y + foot, p.z);
    m.scale.set(wide, tall, 1);
    m.rotation.y = Math.atan2(eye.x - p.x, eye.z - p.z);
    u.uShow.value = show;
    u.uHollow.value = hollow;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Seconds the fire takes from one to the other, and all of it together. */
const LEAP = 0.18,
  CATCH = 0.75;

/** A game of tag, as it is seen: the circle that catches, the pillar over it, the light behind the riders, and a catch. */
export class TagArt {
  private trails: Ribbon[];
  private fire: Ribbon;
  private circle: Circle;
  private wave: Circle;
  private pillar: Pillar;
  private strike: Pillar;
  private c = new THREE.Color();
  private hues = PLAYER_COLORS.map((c) => new THREE.Color(c).multiplyScalar(1.25));
  private hot = new THREE.Color(HOT).multiplyScalar(1.3);
  private who = -1;
  /** How wide the circle is drawn, how near somebody is to being in it, and on which side. */
  private r = 0;
  private near = 0;
  private toward = 0;
  /** A catch: who had it, who has it now, and for how long. */
  private leap: { by: number; to: number; from: Spot; at: Spot; t: number } | null = null;
  private waiting: { from: Spot | null; at: Spot } | null = null;
  /** For the view, on the frame it happens: 1 I was caught, −1 I caught them. */
  felt = 0;

  constructor(scene: THREE.Scene) {
    this.trails = [0, 1, 2].map(() => new Ribbon(scene, 0.46, 0.22));
    this.fire = new Ribbon(scene, 0.6, 0.8);
    this.circle = new Circle(scene);
    this.wave = new Circle(scene);
    this.pillar = new Pillar(scene);
    this.strike = new Pillar(scene);
  }

  /** The fire leaps from one to the other, and breaks over whoever it reaches. */
  caught(from: Spot | null, at: Spot): void {
    this.waiting = { from, at };
  }

  draw(b: Batch, dt: number, t: number, game: TagGame | null, figures: readonly (Rider | null)[], slot: number, cam: THREE.PerspectiveCamera, pixels: number, fog: number, calm: boolean): void {
    this.felt = 0;
    const eye = cam.position;
    lens.uPixel.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, pixels);
    lens.uSees.value = 0.86 * Math.sqrt(2 * CURVE * Math.max(1.5, eye.y - ground(eye.x, eye.z)));
    lens.uFog.value = fog;
    const it = game?.it ? (game.who ?? nearest(figures, game.it)) : -1;
    if (this.waiting) {
      const { from, at } = this.waiting,
        to = it >= 0 ? it : nearest(figures, at),
        by = from ? (this.who >= 0 && this.who !== to ? this.who : nearest(figures, from, to)) : -1;
      this.leap = { by, to, from: { ...(from ?? at) }, at: { ...at }, t: from ? 0 : LEAP };
      this.felt = to === slot ? 1 : by === slot ? -1 : 0;
      this.waiting = null;
    }
    if (it !== this.who) (this.who = it), (this.r = 0), (this.near = 0);
    this.lights(dt, game, figures, it);
    this.catching(dt, figures, eye, calm);
    this.round(b, dt, t, game, figures, it, eye, calm);
  }

  /** The light behind everybody who rides fast, in their own colour; whoever is it burns. */
  private lights(dt: number, game: TagGame | null, figures: readonly (Rider | null)[], it: number): void {
    for (let i = 0; i < 3; i++) {
      const r = this.trails[i],
        f = figures[i],
        plays = !!f && !!game?.it && (game.plays === undefined || !!(game.plays & (1 << i))) && !f.down,
        power = plays ? smooth(f.speed, 9, 24) : 0;
      r.wither(dt);
      if (f && (power > 0 || r.count)) {
        const x = f.x - Math.sin(f.face) * 1.1,
          y = f.y + 0.3,
          z = f.z - Math.cos(f.face) * 1.1,
          a = r.at,
          c = i === it ? this.hot : this.hues[i];
        // (a friend is known by the number nearest to me: that can jump by the whole way round)
        const over = r.count ? a[0] - x : 0;
        if (Math.abs(over) > HALF || (r.count && Math.abs(a[2] - z) > HALF)) r.shift(beside(a[0], x) - a[0], beside(a[2], z) - a[2]);
        if (!r.count) r.push(x, y, z, c, 0), r.push(x, y, z, c, power);
        else {
          // the first point is always where they are now; one more is laid down as soon as the one before is far enough behind
          const last = r.count > 1 ? EACH : 0,
            gone = Math.hypot(x - a[last], y - a[last + 1], z - a[last + 2]),
            step = Math.hypot(x - a[0], y - a[1], z - a[2]);
          if (step > 30 + f.speed * dt * 3) {
            // carried off: the ribbon ends there, and another begins here
            r.push(a[0], a[1], a[2], c, 0, a[7]), r.push(x, y, z, c, 0), r.push(x, y, z, c, power);
          } else {
            // (a slow frame at full speed: more than one)
            const n = Math.ceil(step / APART),
              ox = a[0],
              oy = a[1],
              oz = a[2];
            for (let k = 1; k < n; k++) r.push(ox + ((x - ox) * k) / n, oy + ((y - oy) * k) / n, oz + ((z - oz) * k) / n, c, power);
            if (gone > Math.max(1.6, f.speed * 0.036)) r.push(x, y, z, c, power);
            (a[0] = x), (a[1] = y), (a[2] = z), (a[3] = c.r), (a[4] = c.g), (a[5] = c.b), (a[6] = power), (a[7] = 0);
          }
        }
      }
      r.commit();
    }
  }

  private round(b: Batch, dt: number, t: number, g: TagGame | null, figures: readonly (Rider | null)[], it: number, eye: THREE.Vector3, calm: boolean): void {
    // (round the figure that is drawn, and not where the last word from them was)
    const p = g?.it ? (figures[it] ?? g.it) : null,
      m = this.circle.mesh;
    m.visible = !!p;
    this.pillar.mesh.visible = false;
    if (!g || !p) return void (this.r = 0);
    // after a catch the new circle opens as the fire arrives
    if (!this.leap || this.leap.t > LEAP) this.r = this.r ? damp(this.r, g.reach, 7, dt) : calm ? g.reach : 0.5;
    // who is about to be in it
    let close = 0,
      way = this.toward;
    if (g.ready) for (let i = 0; i < 3; i++) {
      const f = figures[i];
      if (i === it || !f || f.down || (g.plays !== undefined && !(g.plays & (1 << i)))) continue;
      const dx = f.x - p.x,
        dz = f.z - p.z,
        k = 1 - smooth(Math.hypot(dx, dz), g.reach + 1, g.reach * 2 + 6);
      if (k > close) (close = k), (way = Math.atan2(dz, dx));
    }
    if (this.near < 0.02) this.toward = way;
    else this.toward += Math.atan2(Math.sin(way - this.toward), Math.cos(way - this.toward)) * (1 - Math.exp(-12 * dt));
    this.near = damp(this.near, close, 9, dt);
    const u = m.material.uniforms;
    u.uReady.value = damp(u.uReady.value, +g.ready, g.ready ? 14 : 40, dt);
    u.uCharge.value = g.ready ? 1 : g.charge;
    u.uTurn.value = calm ? 0 : (t * 2.4) % TAU;
    u.uNear.value = this.near * (calm ? 1 : 0.8 + 0.2 * Math.sin(t * 16));
    u.uToward.value = this.toward;
    m.visible = this.r > 0.2;
    if (m.visible) this.circle.lay(p, this.r, (0.45 + this.r * 0.075) * (0.45 + 0.55 * u.uReady.value), this.near, this.toward);
    if (g.mine) return;
    b.star(g.ready ? HOT : 0x9aa4b0, p.x, p.y + 3.1 + (calm ? 0 : 0.1 * Math.sin(t * 4)), p.z, 0.55);
    // from far off, a pillar says where not to go (and the further, the taller: its foot is over the edge of the world)
    const far = Math.hypot(p.x - eye.x, p.z - eye.z),
      k = Math.min(1, Math.max(0, (far - 25) / 40)),
      tall = 75 * k + (Math.max(0, far - 120) ** 2 * 1.35) / (2 * CURVE);
    if (k) this.pillar.stand(p, 4, 0.22 + far * 0.0032, tall, 0.9 * k, 0, eye);
  }

  private catching(dt: number, figures: readonly (Rider | null)[], eye: THREE.Vector3, calm: boolean): void {
    const l = this.leap,
      f = this.fire;
    f.count = 0;
    this.strike.mesh.visible = this.wave.mesh.visible = false;
    if (l) {
      l.t += dt;
      if (l.t >= CATCH) this.leap = null;
      // both may be going at two hundred metres a second: from where they are now, to where they are now
      const by = figures[l.by] ?? l.from,
        to = figures[l.to] ?? l.at,
        k = l.t / LEAP,
        w = (l.t - LEAP) / (CATCH - LEAP);
      if (!calm && k < 1.6) {
        const n = 22,
          far = Math.hypot(to.x - by.x, to.z - by.z);
        for (let i = 0; i <= n; i++) {
          const u = Math.min(1, Math.max(0, k - 0.6 + (0.6 * i) / n)),
            rise = Math.sin(u * Math.PI) * (0.8 + far * 0.08);
          f.push(by.x + (to.x - by.x) * u, by.y + 1.1 + (to.y - by.y) * u + rise, by.z + (to.z - by.z) * u, this.hot, Math.min(1, (1.6 - k) * 2.5), (1 - i / n) * 0.9);
        }
      }
      if (w > 0 && w < 1) {
        const out = 1 - (1 - w) ** 3,
          m = this.wave.mesh,
          u = m.material.uniforms;
        // a ring runs out over the ground from under them, and a column goes up that the third player sees from anywhere
        m.visible = true;
        u.uReady.value = 1;
        u.uShow.value = (1 - w) ** 1.4;
        this.wave.lay(to, calm ? 6 : 1 + 17 * out, calm ? 0.6 : 0.5 + 1.6 * (1 - w));
        if (!calm) {
          const far = Math.hypot(to.x - eye.x, to.z - eye.z),
            mine = far < 20 ? 1 : 0;
          this.strike.stand(to, 0, (mine ? 1 + 1.1 * out : 1.1 + far * 0.008) * (1 - 0.5 * w), 60 + far * 0.1, (mine ? 0.75 : 1) * (1 - w) ** 1.3, mine, eye);
        }
      }
    }
    f.commit();
  }

  shift(dx: number, dz: number): void {
    for (const r of this.trails) r.shift(dx, dz);
    if (this.leap) for (const p of [this.leap.from, this.leap.at]) (p.x += dx), (p.z += dz);
  }
  dispose(): void {
    for (const p of [...this.trails, this.fire, this.circle, this.wave, this.pillar, this.strike]) p.dispose();
  }
}

/** Which of them stands nearest to here. */
function nearest(figures: readonly (Rider | null)[], p: Spot, but = -1): number {
  let who = -1,
    d0 = Infinity;
  for (let i = 0; i < figures.length; i++) {
    const f = figures[i],
      d = f && i !== but ? Math.hypot(f.x - p.x, f.z - p.z) : Infinity;
    if (d < d0) (who = i), (d0 = d);
  }
  return who;
}
