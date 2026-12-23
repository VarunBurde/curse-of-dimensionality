import { passerby } from '../core/world/People';
import * as THREE from 'three';
import { SEA, TOWNS, ground, townAt } from '../core/world/Land';
import { GATE, HOUSES, MILLS } from '../core/world/Cities';
import { BEATS, MIST, RINGS, driftAt, type JourneyRun, type Spot } from '../core/world/Journey';
import { outside } from '../core/world/Solid';
import type { Explorer } from '../core/world/Explorer';
import type { Realm } from '../core/world/Realm';
import { FOLK, QUESTS } from '../core/world/Towns';
import { RETRY, loadHumanAssets } from '../entities/HumanCharacter';
import { PACE } from '../entities/Manner';
import { RiggedPerson } from '../earth/EarthHumans';
import { Motorbike } from '../render/Motorbike';
import type { Batch } from '../roads/Archipelago';

/** The four birds, biggest first, and their notes. */
const BIRDS = [0x2f7f5a, 0xd9482f, 0x3f6fd0, 0xf0c040];
export const NOTES = [147, 220, 294, 440];
const PALE = 0xfff0d0;
/** How many walk about the town you are in. */
const WALKERS = 9;
interface Walker {
  who?: RiggedPerson;
  town: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  wait: number;
}

/** What the long story and the towns' own life look like. */
export class StoryView {
  private mist: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** Banks of it, rolling round the foot of the dome. */
  private banks: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private walkers: Walker[] = Array.from({ length: WALKERS }, () => ({ town: -1, x: 0, z: 0, tx: 0, tz: 0, wait: 0 }));
  private asked = 0;
  private lamp = new THREE.Vector3(1e6, 0, 0);
  private feather = new THREE.Vector3(1e6, 0, 0);
  /** When each hidden bird was last still sitting. */
  private sat: number[] = [];
  private rider?: Motorbike;
  private alive = true;
  private n = { nx: 0, nz: 0 };

  constructor(
    private scene: THREE.Scene,
    private realm: Realm,
    private me: Explorer
  ) {
    this.mist = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uT: { value: 0 }, uK: { value: realm.veiled ? 1 : 0 }, uC: { value: new THREE.Color() } },
        vertexShader: 'varying vec3 vP,vN,vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
        fragmentShader: `varying vec3 vP,vN,vV; uniform float uT,uK; uniform vec3 uC;
          float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z); }
          void main(){ vec3 q=vP*vec3(7.,5.,7.)+vec3(uT*.05,-uT*.03,uT*.04); float f=n(q)*.6+n(q*2.7+uT*.06)*.4;
            // thin at its outline, so it has no edge
            float a=smoothstep(.05,.62,abs(dot(normalize(vN),normalize(vV)))*(.7+.6*f))*(.86+.3*f); a*=smoothstep(1.-uK,1.25-uK,f*.6+.62*uK);
            gl_FragColor=vec4(uC*(.66+.24*f),clamp(a,0.,1.)*step(.002,uK));
            #include <colorspace_fragment>
          }`,
      })
    );
    this.mist.position.set(MIST.x, ground(MIST.x, MIST.z) - 3, MIST.z);
    this.mist.renderOrder = 5;
    this.banks = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.mist.material.uniforms,
        vertexShader: `uniform float uT; varying vec2 vU; varying float vS;
          void main(){ vec3 o=instanceMatrix[3].xyz; float s=instanceMatrix[0].x, w=instanceMatrix[3].x*.7+instanceMatrix[3].z; vU=uv*2.-1.; vS=w;
            o.xz*=1.+.03*sin(uT*.25+w); o.y+=1.2*sin(uT*.3+w*1.7);
            vec4 p=modelViewMatrix*vec4(o,1.); p.xy+=position.xy*vec2(s,s*.62); gl_Position=projectionMatrix*p; }`,
        fragmentShader: `uniform float uK; uniform vec3 uC; varying vec2 vU; varying float vS;
          void main(){ float r=length(vU+.12*sin(vU.yx*5.+vS)); gl_FragColor=vec4(uC*(.8+.08*vU.y),.95*uK*smoothstep(1.,.15,r));
            #include <colorspace_fragment>
          }`,
      }),
      84
    );
    const o = new THREE.Object3D();
    for (let i = 0; i < 84; i++) {
      const a = i * 2.3999,
        d = MIST.r + ((i * 7) % 13) - 7,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      o.position.set(x, ground(MIST.x + x, MIST.z + z) + 1 + (i % 5), z);
      o.scale.setScalar(26 + ((i * 5) % 14));
      o.updateMatrix();
      this.banks.setMatrixAt(i, o.matrix);
    }
    this.banks.position.set(MIST.x, 0, MIST.z);
    this.banks.renderOrder = 6;
    this.banks.frustumCulled = false;
    scene.add(this.mist, this.banks);
  }

  /** `fog`: the colour of the far air just now. */
  draw(b: Batch, dt: number, t: number, run: JourneyRun, fog: THREE.Color): void {
    const m = this.mist.material.uniforms,
      r = this.realm;
    m.uT.value = t;
    m.uK.value = Math.max(0, Math.min(1, m.uK.value + (r.veiled ? dt : -dt / 9)));
    (m.uC.value as THREE.Color).copy(fog).lerp(WHITE, 0.25);
    this.mist.visible = this.banks.visible = m.uK.value > 0;
    this.mist.scale.setScalar(MIST.r + 2);
    this.mist.scale.y = 44;
    this.sails(b, t);
    if (!r.veiled) this.gate(b, dt);
    this.stroll(dt);
    this.beat(b, dt, t, run);
  }

  private ajar = 0;
  /** The south gate of the lost city, shut until someone opens it, and the guest book beside it. */
  private gate(b: Batch, dt: number): void {
    const { x, z } = GATE,
      y = ground(x, z);
    if (Math.hypot(x - this.me.x, z - this.me.z) > 260) return;
    this.ajar += ((this.realm.woken ? 1.75 : 0) - this.ajar) * Math.min(1, dt * 0.9);
    for (const s of [-1, 1]) {
      b.add('block', 0x8d8478, x + s * 4, y + 2.6, z, 1.5, 6, 1.5);
      b.add('crown', 0x6a6258, x + s * 4, y + 6.1, z, 1.1, 1.2, 1.1, 0.4);
      const a = s * this.ajar;
      for (let i = 0; i < 4; i++) {
        const u = 0.42 + i * 0.8;
        b.add('block', i % 2 ? 0x6a4a34 : 0x5a3e2c, x + s * (3.2 - Math.cos(a) * u), y + 2.1, z - Math.abs(Math.sin(a)) * u, 0.78, 4.4, 0.16, a);
      }
      for (const h of [1, 3.3]) b.add('block', 0x3a3230, x + s * (3.2 - Math.cos(a) * 1.6), y + h, z - Math.abs(Math.sin(a)) * 1.6, 3.1, 0.22, 0.24, a);
      for (let i = 0; i < 5; i++) b.add('block', 0x8d8478, x + s * (6.6 + i * 3.7), ground(x + s * (6.6 + i * 3.7), z - i * i * 0.35) + 1.1, z - i * i * 0.35, 3.8, 3 - (i % 2) * 0.7, 0.9, s * i * 0.18);
    }
    b.add('block', 0x7a6a58, x, y + 5.7, z, 8.6, 0.7, 1.1);
    b.add('block', 0x5a3e2c, x + 1.4, y + 0.5, z - 4, 0.7, 1, 0.5);
    b.add('block', 0xf0e6d0, x + 1.4, y + 1.05, z - 4, 0.8, 0.08, 0.55, 0, 0, 0.2);
  }

  private sails(b: Batch, t: number): void {
    for (const i of MILLS) {
      const h = HOUSES[i],
        // turned to face the middle of the town
        a = Math.atan2(TOWNS[6].x - h.x, TOWNS[6].z - h.z),
        y = ground(h.x, h.z) + h.h - 2.4,
        out = h.hx * 1.35,
        x = h.x + Math.sin(a) * out,
        z = h.z + Math.cos(a) * out;
      if (Math.hypot(h.x - this.me.x, h.z - this.me.z) > 500) continue;
      b.add('block', 0x5a4030, x, y, z, 0.6, 0.6, 1.4, a);
      for (let k = 0; k < 4; k++) {
        const w = t * (0.5 + (i % 3) * 0.12) + k * 1.5708,
          up = Math.cos(w),
          side = Math.sin(w);
        b.add('block', 0x5a4030, x + Math.cos(a) * side * 3 + Math.sin(a) * 0.5, y + up * 3, z - Math.sin(a) * side * 3 + Math.cos(a) * 0.5, 0.16, 6, 0.16, a, -w);
        b.add('block', k % 2 ? 0xf6ecd8 : 0xd8542f, x + Math.cos(a) * (side * 3.4 + up * 0.55) + Math.sin(a) * 0.55, y + up * 3.4 - side * 0.55, z - Math.sin(a) * (side * 3.4 + up * 0.55) + Math.cos(a) * 0.55, 1.05, 4.4, 0.05, a, -w);
      }
    }
  }

  // ── people about the town ──────────────────────────────────────────────
  /** Somewhere in this town one can stand and see from here without a wall between. */
  private free(x: number, z: number): boolean {
    if (ground(x, z) < 0) return false;
    for (const s of this.realm.near(x, z)) if (s.y0 < ground(x, z) + 1.6 && s.y1 > ground(x, z) + 0.1 && outside(s, x, z, this.n) < 0.6) return false;
    return true;
  }
  private goal(w: Walker): void {
    const c = TOWNS[w.town];
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * 6.283,
        d = 6 + Math.random() * 16,
        x = w.x + Math.cos(a) * d,
        z = w.z + Math.sin(a) * d;
      if (Math.hypot(x - c.x, z - c.z) > c.r - 3) continue;
      let clear = true;
      for (let k = 1; clear && k <= d; k++) clear = this.free(w.x + Math.cos(a) * k, w.z + Math.sin(a) * k);
      if (clear) return void ((w.tx = x), (w.tz = z));
    }
    w.wait = 1;
  }
  // shortcut: each player's screen has its own passers-by, share their seed if they ever matter to play
  /** A horn, close by: whoever is walking there steps well aside. */
  honk(x: number, z: number): void {
    for (const w of this.walkers) {
      const d = Math.hypot(w.x - x, w.z - z) || 1;
      if (w.town < 0 || d > 12) continue;
      const tx = w.x + ((w.x - x) / d) * 6,
        tz = w.z + ((w.z - z) / d) * 6;
      if (this.free(tx, tz)) [w.tx, w.tz] = [tx, tz];
    }
  }
  private stroll(dt: number): void {
    const here = townAt(this.me.x, this.me.z),
      town = here ? TOWNS.indexOf(here) : -1,
      open = town >= 0 && (town !== 7 || this.realm.woken);
    this.asked -= dt;
    for (const w of this.walkers) {
      const far = w.town >= 0 ? Math.hypot(w.x - this.me.x, w.z - this.me.z) : 1e9;
      if (open && w.town !== town && far > 70 && this.asked <= 0) {
        // moves in, out of sight if it can
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * 6.283,
            d = Math.sqrt(Math.random()) * (TOWNS[town].r - 6),
            x = TOWNS[town].x + Math.cos(a) * d,
            z = TOWNS[town].z + Math.sin(a) * d;
          if (!this.free(x, z)) continue;
          [w.x, w.z, w.tx, w.tz, w.town] = [x, z, x, z, town];
          this.asked = 0.25;
          break;
        }
        if (!w.who && w.town === town) {
          const i = this.walkers.indexOf(w);
          void loadHumanAssets().then((assets) => {
            if (!this.alive || w.who) return;
            const who = passerby(i);
            w.who = new RiggedPerson(assets, { height: who.old ? 1.5 + (i % 3) * 0.05 : 1.25 + ((i * 5) % 6) * 0.09, dye: 1 + (i % 7), who }, i * 2); // (the short ones are children)
            this.scene.add(w.who.group);
          }).catch(() => setTimeout(() => (w.town = -1), RETRY)); // (moves in again, and is asked for again)
        }
      }
      const g = w.who?.group;
      if (!g) continue;
      g.visible = far < 95 && (w.town !== 7 || this.realm.woken);
      if (!g.visible) continue;
      const dx = w.tx - w.x,
        dz = w.tz - w.z,
        d = Math.hypot(dx, dz);
      w.wait -= dt;
      const by = far < 2.2;
      if (d < 0.3 && w.wait <= 0) {
        w.wait = Math.random() < 0.4 ? 2 + Math.random() * 5 : 0;
        if (!w.wait) this.goal(w);
      }
      const go = d >= 0.3 && !by;
      if (go) {
        w.x += (dx / d) * PACE * dt;
        w.z += (dz / d) * PACE * dt;
      }
      const to = by ? Math.atan2(this.me.x - w.x, this.me.z - w.z) : go ? Math.atan2(dx, dz) : g.rotation.y,
        turn = to - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 5);
      g.position.set(w.x, ground(w.x, w.z), w.z);
      w.who!.play(go ? 'walk' : 'idle');
      w.who!.notice(far);
      w.who!.update(dt, go ? PACE : 0); // (so the feet keep pace)
    }
  }

  // ── the part of the story under way ────────────────────────────────────
  private beam(b: Batch, p: Spot, hue = PALE): void {
    const far = Math.hypot(p.x - this.me.x, p.z - this.me.z),
      w = THREE.MathUtils.clamp((far - 5) / 110, 0.03, 0.7);
    b.add('dash', hue, p.x, p.y + 46, p.z, w, 88, w);
  }
  private beat(b: Batch, dt: number, t: number, run: JourneyRun): void {
    const r = this.realm,
      me = this.me,
      s = run.beat;
    if (this.rider) this.rider.group.visible = s?.act === 'pursue';
    if (!s) return;
    if (s.act === 'talk') {
      const f = FOLK[s.who!],
        y = ground(f.x, f.z),
        // over any errand's own mark
        up = QUESTS.some((q) => q.who === s.who) ? 3.3 : 2.7;
      b.star(0xffffff, f.x, y + up + 0.06 * Math.sin(t * 2), f.z, 0.42);
      b.add('ring', PALE, f.x, y + 0.07, f.z, 0.9 + 0.12 * Math.sin(t * 3));
      return this.beam(b, { x: f.x, y: y + 4, z: f.z });
    }
    if (s.act === 'pursue') {
      const p = run.quarry(),
        y = ground(p.x, p.z);
      if (!this.rider) this.scene.add((this.rider = new Motorbike('#77747c')).group);
      this.rider.group.position.set(p.x, y, p.z);
      this.rider.group.rotation.y = p.face;
      this.rider.group.visible = true;
      this.rider.pose(dt, t, 23, 0, 0, false, true);
      // a coat, with nobody in it
      const fx = Math.sin(p.face),
        fz = Math.cos(p.face);
      b.add('crown', 0x8b8890, p.x - fx * 0.3, y + 1.45, p.z - fz * 0.3, 0.44, 1.1, 0.34, p.face, 0, 0.25);
      for (const [i, k] of [-1, 1].entries()) if (!r.hasBit(i)) b.add('block', 0x8b8890, p.x + fx * 0.1 + fz * k * 0.36, y + 1.55, p.z + fz * 0.1 - fx * k * 0.36, 0.17, 0.17, 0.8, p.face, 0, 0.5);
      for (let i = 0; i < 4; i++) b.add('dash', 0x77747c, p.x - fx * (0.8 + i * 0.4), y + 1.1 + 0.12 * Math.sin(t * 13 + i), p.z - fz * (0.8 + i * 0.4), 0.7 - i * 0.12, 0.05, 0.42, p.face, 0.14 * Math.sin(t * 9 + i));
      return this.beam(b, { x: p.x, y: y + 5, z: p.z });
    }
    if (s.act === 'walk') {
      const e = run.elder()!,
        to = s.spots[run.next];
      b.add('ring', e.going ? 0x8aff9a : PALE, e.x, e.y + 0.07, e.z, 0.9 + 0.12 * Math.sin(t * 3));
      if (to && !e.going) {
        // where he is to go next: with friends, one of them holds the lamp here
        b.add('ring', 0xffc878, to.x, to.y + 0.08, to.z, 1.3 + 0.1 * Math.sin(t * 2));
        b.add('drum', 0x5a4030, to.x, to.y + 0.6, to.z, 0.05, 1.2, 0.05);
        b.add('ember', 0xffb050, to.x, to.y + 1.35 + 0.03 * Math.sin(t * 7), to.z, 0.14, 0.24, 0.14);
      }
      return this.beam(b, { x: e.x, y: e.y + 4, z: e.z });
    }
    if (s.chapter === 3) {
      // the book of nights, open on its stand at the end of the great stair
      const { x, y } = BOOK,
        z = BOOK.z - 0.25;
      b.add('block', 0x6d4a2c, x, y + 0.5, z, 0.2, 1, 0.2);
      b.add('block', 0x4a3020, x, y + 1.04, z, 1.1, 0.06, 0.7, 0, 0, 0.35);
      for (const e of [-1, 1]) b.add('block', 0xf4ead2, x + e * 0.26, y + 1.12, z, 0.5, 0.06, 0.62, 0, e * 0.12, 0.35);
    }
    const next = run.next;
    s.spots.forEach((_, i) => {
      const p = run.place(i),
        got = r.hasBit(i);
      if (Math.hypot(p.x - me.x, p.z - me.z) > 260 && i !== next) return;
      switch (s.act) {
        case 'reach':
          if (p.y === SEA) {
            // the evening boat, with one cup in it
            const y = p.y + 0.06 * Math.sin(t * 1.4);
            b.add('block', 0x3a2a2a, p.x, y + 0.15, p.z, 1.3, 0.55, 4.4, 0.5);
            b.add('block', 0xa87c50, p.x, y + 0.42, p.z, 1, 0.06, 4.1, 0.5);
            b.add('drum', 0xf0e2c8, p.x, y + 0.56, p.z, 0.1, 0.2, 0.1);
            b.add('ember', 0xffc060, p.x + 0.9, y + 1.3 + 0.05 * Math.sin(t * 9), p.z + 1.6, 0.14, 0.24, 0.14);
          } else if (s.chapter === 3) {
            b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1.4 + 0.12 * Math.sin(t * 3));
          } else for (let k = 0; k < 2; k++) b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1 + ((t * 0.7 + k / 2) % 1) * 3.4);
          break;
        case 'follow': {
          if (i !== next) return;
          if (s.chapter === 2) {
            // a feather on the wind, always one gust ahead
            const f = this.feather;
            if (f.distanceTo(p as THREE.Vector3) > 40) f.set(p.x, p.y, p.z);
            f.lerp(p as THREE.Vector3, 1 - Math.exp(-2.2 * dt));
            const x = f.x + 0.35 * Math.sin(t * 1.3),
              y = f.y + 1.35 + 0.22 * Math.sin(t * 2.1),
              z = f.z + 0.35 * Math.cos(t * 1.1),
              lean = 0.5 * Math.sin(t * 1.7);
            b.add('leaf', 0x4f9a6a, x, y, z, 0.13, 0.02, 0.42, t * 0.9, lean, 0.4);
            b.add('leaf', 0xe8f4d8, x, y + 0.012, z, 0.03, 0.02, 0.5, t * 0.9, lean, 0.4);
            for (let k = 0; k < 3; k++) b.add('ember', 0xc8ffd8, x - 0.3 * Math.sin(t * 2 + k * 2.1), y - 0.15 - k * 0.16, z - 0.3 * Math.cos(t * 2 + k * 2.1), 0.05 - k * 0.01);
            b.add('ring', run.turns ? 0x8a94a8 : PALE, p.x, p.y + 0.08, p.z, 1.2 + 0.12 * Math.sin(t * 3));
            break;
          }
          // someone small, always one bend ahead
          if (this.lamp.x > 1e5) this.lamp.set(p.x, 0, p.z);
          const dx = p.x - this.lamp.x,
            dz = p.z - this.lamp.z,
            d = Math.hypot(dx, dz),
            go = Math.min(d, 8.5 * dt);
          if (d > 0.05) (this.lamp.x += (dx / d) * go), (this.lamp.z += (dz / d) * go);
          const { x, z } = this.lamp,
            y = ground(x, z) + (d > 0.3 ? Math.abs(Math.sin(t * 9)) * 0.12 : 0);
          b.add('crown', 0x5a6478, x, y + 0.42, z, 0.26, 0.84, 0.26);
          b.add('leaf', 0x8a94a8, x, y + 1, z, 0.17);
          b.add('ember', 0xffb050, x + 0.36, y + 0.75 + 0.04 * Math.sin(t * 7), z, 0.13, 0.2, 0.13);
          for (let k = 0; k < 3; k++) b.add('ring', 0xffc878, x + 0.36, y + 0.75, z, 0.24 + k * 0.1, 0.24 + k * 0.1, 0.24 + k * 0.1, t + k, 0, Math.PI / 2);
          return;
        }
        case 'catch':
          if (got) return;
          for (let k = 0; k < 4; k++) {
            // a torn strip of cloth with a word on it, and what comes off it
            const q = driftAt(i, r.beatTime - k * 0.09),
              a = Math.atan2(p.x - q.x, p.z - q.z);
            if (k) b.add('ember', PALE, q.x, q.y, q.z, 0.09 - k * 0.02);
            else for (let j = 0; j < 3; j++) b.add('block', j === 1 ? 0xb8322a : 0xf0e2c0, p.x + 0.3 * (j - 1), p.y + 0.09 * Math.sin(t * 8 + j * 1.3), p.z, 0.32, 0.36, 0.03, 0.3 * Math.sin(t * 5 + j) + a, 0.35 * Math.sin(t * 6 + j));
          }
          b.add('ring', PALE, p.x, ground(p.x, p.z) + 0.07, p.z, 0.6);
          break;
        case 'listen': {
          // small and brown, and seen only from close by
          if (!got) this.sat[i] = t;
          const up = t - (this.sat[i] ?? -9);
          if (up > 2.2 || (!got && Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z) > 6)) return;
          // (it stands on whatever is under it, hops, and turns to look at you)
          // (found, it is up and away from you)
          const a = Math.atan2(me.x - p.x, me.z - p.z) + (got ? Math.PI : 0),
            off = 1.6 * up * up,
            x = p.x + Math.sin(a) * off,
            z = p.z + Math.cos(a) * off,
            y = (p.y > ground(p.x, p.z) + 2 ? p.y : ground(p.x, p.z)) + (got ? 1.5 * up + 0.6 * up * up : 0.05 * Math.max(0, Math.sin(t * 7) - 0.6)),
            put = (key: 'leaf' | 'block' | 'thorn', hue: number, side: number, h0: number, on: number, w: number, h: number, d: number, rx = 0, rz = 0) =>
              b.add(key, hue, x + Math.sin(a) * on + Math.cos(a) * side, y + h0, z + Math.cos(a) * on - Math.sin(a) * side, w, h, d, a, rz, rx);
          put('leaf', 0x8a6440, 0, 0.17, 0, 0.095, 0.095, 0.15, -0.35);
          put('leaf', 0xe2c49a, 0, 0.155, 0.045, 0.08, 0.08, 0.1, -0.35);
          put('leaf', 0x9a7048, 0, 0.3, 0.1, 0.072, 0.07, 0.075);
          put('thorn', 0xf0a030, 0, 0.295, 0.2, 0.02, 0.08, 0.02, 1.57);
          put('block', 0x5c4028, 0, 0.17, -0.2, 0.07, 0.02, 0.18, 0.5);
          for (const e of [-1, 1]) {
            const beat = 0.8 * Math.sin(t * 34);
            if (got) put('leaf', 0x6a4a2e, e * 0.2, 0.22 + 0.13 * beat, -0.02, 0.17, 0.015, 0.09, 0, e * beat);
            else put('leaf', 0x6a4a2e, e * 0.085, 0.185, -0.04, 0.02, 0.06, 0.13, -0.3);
            put('leaf', 0x14100c, e * 0.048, 0.315, 0.142, 0.011, 0.012, 0.011);
            if (!got) put('block', 0xd08830, e * 0.035, 0.045, 0.02, 0.012, 0.09, 0.012);
          }
          return;
        }
        case 'hold': {
          if (s.chapter === 6) {
            // a door to knock at: its lamp burns while they are awake
            const on = run.turning(i);
            b.add('ring', on ? 0x8aff9a : PALE, p.x, p.y + 0.08, p.z, 2.4);
            b.add('drum', 0x5a5464, p.x, p.y + 0.6, p.z, 0.1, 1.2, 0.1);
            if (on) for (let j = 0; j < 3; j++) b.add('ember', 0xffc060, p.x, p.y + 1.35 + j * 0.14, p.z, 0.2 - j * 0.05, 0.3, 0.2 - j * 0.05, t * 2 + j);
            break;
          }
          const on = run.turning(i),
            w = on ? t * 3 : 0;
          b.add('drum', 0x5d5868, p.x, p.y + 0.45, p.z, 0.3, 0.9, 0.3);
          for (let k = 0; k < 3; k++) b.add('block', on ? 0xe0b35a : 0x8a6a3a, p.x, p.y + 1, p.z, 2.3, 0.12, 0.16, w + k * 1.047);
          b.add('ring', on ? 0x8aff9a : PALE, p.x, p.y + 1.08, p.z, 1.2);
          b.add('ring', on ? 0x8aff9a : PALE, p.x, p.y + 0.08, p.z, 2.4);
          break;
        }
        case 'order': {
          const k = 0.62 - i * 0.12,
            y = p.y + k + (got ? 0.25 * Math.abs(Math.sin(t * 5 + i)) : 0.03 * Math.sin(t * 2 + i)),
            flap = got ? Math.sin(t * 14 + i) * 0.7 : 0.1;
          b.add('leaf', BIRDS[i], p.x, y, p.z, k * 0.55, k * 0.75, k * 0.6);
          b.add('leaf', BIRDS[i], p.x + 0.08, y + k * 0.8, p.z, k * 0.36);
          b.add('thorn', 0xf0a030, p.x + k * 0.5, y + k * 0.78, p.z, k * 0.12, k * 0.4, k * 0.12, 0, -1.57);
          for (const e of [-1, 1]) b.add('block', BIRDS[(i + 1) % 4], p.x - 0.05, y + 0.05, p.z + e * k * 0.55, k * 0.8, k * 0.08, k * 0.6, 0, 0, e * flap);
          b.add('ring', got ? 0x8aff9a : PALE, p.x, p.y + 0.06, p.z, 0.5 + k);
          return;
        }
        case 'align': {
          if (i === 3) {
            b.add('drum', 0xe8d2b4, p.x, p.y + 0.12, p.z, 1.3, 0.3, 1.3);
            b.add('ring', run.sight ? 0x8fe0ff : PALE, p.x, p.y + 0.3, p.z, 1.4 + 0.1 * Math.sin(t * 3));
            return;
          }
          const hand = (v: number, hue: number, y: number, glow: boolean) => {
            const a = (v % 8) * (Math.PI / 4);
            b.add(glow ? 'dash' : 'block', hue, p.x + Math.sin(a) * 0.8, y, p.z - Math.cos(a) * 0.8, 0.2, 0.12, 1.6, -a);
            b.add(glow ? 'ember' : 'jewel', hue, p.x + Math.sin(a) * 1.75, y + 0.05, p.z - Math.cos(a) * 1.75, 0.24);
          };
          b.add('drum', 0xc87058, p.x, p.y + 0.35, p.z, 2, 0.7, 2);
          for (let k = 0; k < 8; k++) b.add('block', 0xf0e2c8, p.x + Math.sin(k * 0.785) * 1.8, p.y + 0.72, p.z - Math.cos(k * 0.785) * 1.8, 0.1, 0.06, 0.3, -k * 0.785);
          hand(RINGS.from[i] + r.ring(i), 0xd9a441, p.y + 0.85, false);
          if (run.sight) hand(RINGS.to[i], 0x8fe0ff, p.y + 1.7, true);
          return;
        }
        case 'gather':
          if (s.chapter === 4) {
            if (got) return;
            b.add('drum', 0x6d4a2c, p.x, p.y + 1.1, p.z, 0.05, 2.2, 0.05);
            b.add('dash', [0x3f6fc0, 0xf0ece2, 0xc8402f, 0x4f9a50, 0xe8c040][i % 5], p.x + 0.6, p.y + 1.8, p.z, 1.1, 0.7, 0.04, 0.3 * Math.sin(t * 3 + i));
          } else if (s.chapter === 5) {
            b.add('drum', 0xb06a34, p.x, p.y + 0.35, p.z, 0.7, 0.7, 0.7);
            if (got) for (let k = 0; k < 3; k++) b.add('ember', 0xffc060, p.x, p.y + 1 + k * 0.35, p.z, 0.4 - k * 0.11, 0.6 + 0.08 * Math.sin(t * 11 + k), 0.4 - k * 0.11, t);
          } else {
            b.add('ring', got ? 0x6a6660 : PALE, p.x, p.y + 0.08, p.z, 1.1);
            if (!got) b.add('jewel', 0xffffff, p.x, p.y + 1.3 + 0.1 * Math.sin(t * 2 + i), p.z, 0.16, 0.3, 0.16, t);
          }
          if (got) return;
          break;
        case 'choose':
          b.add('drum', 0x5a5464, p.x, p.y + 0.6, p.z, 0.24, 1.2, 0.24);
          for (let j = 0; j < 4; j++) b.add('ember', i ? 0x5ab0ff : 0xffc060, p.x, p.y + 1.4 + j * 0.13, p.z, 0.2 - j * 0.04, 0.3, 0.2 - j * 0.04, t * 2 + j);
      }
      // the way there, but never a hint at a puzzle's answer
      if ((i === next && !run.full) || (s.act === 'gather' && s.chapter !== 4)) this.beam(b, p);
    });
    if ((s.act === 'order' || s.act === 'listen') && Math.hypot(s.spots[0].x - me.x, s.spots[0].z - me.z) > 60) this.beam(b, { x: TOWNS[4].x, y: 30, z: TOWNS[4].z });
  }
  dispose(): void {
    this.alive = false;
    this.mist.geometry.dispose();
    this.mist.material.dispose();
    this.banks.geometry.dispose();
    this.banks.material.dispose();
    this.banks.dispose();
    for (const w of this.walkers) w.who?.dispose();
    this.rider?.dispose();
  }
}
const WHITE = new THREE.Color(1, 1, 1);
const BOOK = BEATS.find((b) => b.act === 'reach' && b.chapter === 3)!.spots[0];
