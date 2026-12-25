import { passerby, type Look } from '../core/world/People';
import * as THREE from 'three';
import { SEA, TOWNS, ground, townAt } from '../core/world/Land';
import { GATE, HOUSES, MILLS, RUIN } from '../core/world/Cities';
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
/** Whoever carries the lamp into the mist: small, hooded, and in no hurry to be known. */
const SMALL_ONE: Look = { ...passerby(3), skin: 0xa8683e, style: 'shawl', cloth: 0x4a5670, hair: 0x1c161c, old: false, glasses: false, girth: 0.9, wide: 1.08, long: 0.88, nose: 0.7, eyes: 1.3, beard: '', coat: [0x4a5670, 0x8a94a8, 0x2a3448], wear: 'kurta', print: 'plain', has: '' };
/** Towns where people dress for the cold, and for the sun. */
const COLD = [2, 5, 6];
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
  /** Dressed for the cold. */
  warm?: boolean;
}

/** What the long story and the towns' own life look like. */
export class StoryView {
  private mist: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** Banks of it, rolling round the foot of the dome. */
  private banks: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private walkers: Walker[] = Array.from({ length: WALKERS }, () => ({ town: -1, x: 0, z: 0, tx: 0, tz: 0, wait: 0 }));
  private asked = 0;
  private lamp = new THREE.Vector3(1e6, 0, 0);
  private child?: RiggedPerson;
  private childAsked = false;
  /** Where the picture is taken from: nobody stands about in front of it. */
  readonly eye = new THREE.Vector3();
  /** The town a wyrm has just let go of, and until when it dances. */
  glad = { town: -1, till: 0 };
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
    this.stroll(dt, t);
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
      // where it has fallen: broken ends, and what came off them
      for (const [i, p] of RUIN.entries()) if (p.s === s) {
        const ry = s * i * 0.4,
          g0 = ground(p.x, p.z);
        b.add('block', 0x8d8478, p.x, g0 + p.h / 2 - 0.3, p.z, 2.6, p.h + 0.6, 0.9);
        b.add('block', 0x7f776c, p.x + 0.5, g0 + p.h + 0.12, p.z, 1.1, 0.45, 0.8, 0.12 * s);
        for (let k = 0; k < 5; k++) {
          const a = k * 2.4 + i,
            q = 1.7 + (k % 3) * 0.75;
          b.add('block', k % 2 ? 0x8d8478 : 0x756d63, p.x + Math.cos(a) * q, g0 + 0.14, p.z + Math.sin(a) * q, 0.5 + (k % 3) * 0.22, 0.36, 0.44, a, 0.2 * Math.sin(k + ry), 0.16);
        }
      }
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
  private stroll(dt: number, t: number): void {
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
        const warm = COLD.includes(town);
        if (w.who && w.town === town && w.warm !== warm) {
          // other people live here
          w.who.group.removeFromParent();
          w.who.dispose();
          w.who = undefined;
        }
        if (!w.who && w.town === town) {
          const i = this.walkers.indexOf(w);
          w.warm = warm;
          void loadHumanAssets().then((assets) => {
            if (!this.alive || w.who) return;
            const who = passerby(i, warm);
            w.who = new RiggedPerson(assets, { height: who.old ? 1.5 + (i % 3) * 0.05 : 1.25 + ((i * 5) % 6) * 0.09, dye: 1 + (i % 7), who }, i * 2); // (the short ones are children)
            this.scene.add(w.who.group);
          }).catch(() => setTimeout(() => (w.town = -1), RETRY)); // (moves in again, and is asked for again)
        }
      }
      const g = w.who?.group;
      if (!g) continue;
      g.visible = far < 95 && (w.town !== 7 || this.realm.woken);
      if (!g.visible) continue;
      let aside = false;
      w.wait -= dt;
      const by = far < 2.2;
      // in the way of your feet, or between you and your own back: a few steps aside
      const ex = this.eye.x - this.me.x,
        ez = this.eye.z - this.me.z,
        long = Math.hypot(ex, ez) || 1,
        on = ((w.x - this.me.x) * ex + (w.z - this.me.z) * ez) / long,
        off = ((w.x - this.me.x) * ez - (w.z - this.me.z) * ex) / long;
      if (far < 0.95 || (on > 0 && on < long + 1 && Math.abs(off) < 1.1)) {
        const s = off < 0 ? -1 : 1,
          tx = w.x + (ez / long) * s * 1.6,
          tz = w.z - (ex / long) * s * 1.6;
        if (this.free(tx, tz)) (w.tx = tx), (w.tz = tz), (w.wait = 1.5);
        aside = true;
      }
      const dx = w.tx - w.x,
        dz = w.tz - w.z,
        d = Math.hypot(dx, dz);
      if (d < 0.3 && w.wait <= 0) {
        w.wait = Math.random() < 0.4 ? 2 + Math.random() * 5 : 0;
        if (!w.wait) this.goal(w);
      }
      const go = d >= 0.3 && (!by || aside);
      // (with a wyrm at the edge of town they hurry from door to door, and crouch between)
      const dread = this.realm.trouble(w.town) >= 0,
        pace = dread ? PACE * 1.7 : PACE;
      if (go) {
        w.x += (dx / d) * pace * dt;
        w.z += (dz / d) * pace * dt;
      }
      const to = by ? Math.atan2(this.me.x - w.x, this.me.z - w.z) : go ? Math.atan2(dx, dz) : g.rotation.y,
        turn = to - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 5);
      g.position.set(w.x, ground(w.x, w.z), w.z);
      w.who!.play(go ? 'walk' : dread ? 'sneak' : this.glad.town === w.town && this.glad.till > t ? 'dance' : 'idle');
      w.who!.notice(far);
      w.who!.update(dt, go ? pace : 0); // (so the feet keep pace)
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
    if (this.child) this.child.group.visible = s?.act === 'follow' && !s.look;
    if (!s) return;
    if (s.act === 'talk') {
      const f = FOLK[s.who!],
        y = ground(f.x, f.z),
        near = Math.hypot(f.x - me.x, f.z - me.z);
      // (close by, the words over their head say it)
      if (near < 2.6) return;
      b.star(0xffffff, f.x, y + 2.7 + 0.06 * Math.sin(t * 2), f.z, 0.42);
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
    if (s.look === 'book') {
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
          } else if (s.look === 'book') {
            b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1.4 + 0.12 * Math.sin(t * 3));
          } else for (let k = 0; k < 2; k++) b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1 + ((t * 0.7 + k / 2) % 1) * 3.4);
          break;
        case 'follow': {
          if (i !== next) return;
          if (s.look === 'tracks') {
            // prints, going on ahead to the next bend and a little past it
            const from = s.spots[i - 1] ?? me,
              d = Math.hypot(p.x - from.x, p.z - from.z) || 1,
              ux = (p.x - from.x) / d,
              uz = (p.z - from.z) / d,
              long = Math.min(d, 60);
            for (let k = 0; k < long; k += 1.1) {
              const side = Math.round(k / 1.1) % 2 ? 0.17 : -0.17,
                x = p.x - ux * k + uz * side,
                z = p.z - uz * k - ux * side;
              b.add('block', 0x3a3430, x, ground(x, z) + 0.03, z, 0.15, 0.04, 0.34, Math.atan2(ux, uz));
            }
            b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1.2 + 0.12 * Math.sin(t * 3));
            return this.beam(b, p);
          }
          if (s.look === 'feather') {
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
            y = ground(x, z),
            c = this.child;
          if (!c) {
            if (!this.childAsked) {
              this.childAsked = true;
              void loadHumanAssets().then((assets) => {
                if (!this.alive) return;
                this.child = new RiggedPerson(assets, { height: 1.08, dye: 1, who: SMALL_ONE }, 2);
                this.scene.add(this.child.group);
              }).catch(() => setTimeout(() => (this.childAsked = false), RETRY));
            }
          } else {
            // looks back over the way it came while it waits for you
            const to = d > 0.3 ? Math.atan2(dx, dz) : Math.atan2(me.x - x, me.z - z),
              turn = to - c.group.rotation.y;
            c.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
            c.group.position.set(x, y, z);
            c.play(d > 0.3 ? 'run' : 'idle');
            c.update(dt, d > 0.3 ? 5 : 0);
          }
          // the lamp, held out at the side: lit glass in a dark frame
          const a = c ? c.group.rotation.y : 0,
            lx = x - Math.cos(a) * 0.34 + Math.sin(a) * 0.16,
            lz = z + Math.sin(a) * 0.34 + Math.cos(a) * 0.16,
            ly = y + 0.56 + 0.03 * Math.sin(t * 7);
          b.add('ember', 0xffb050, lx, ly, lz, 0.075, 0.12, 0.075);
          for (const e of [-1, 1]) b.add('drum', 0x3a3230, lx, ly + e * 0.13, lz, 0.09, 0.03, 0.09);
          for (const [p1, p2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add('block', 0x3a3230, lx + p1 * 0.06, ly, lz + p2 * 0.06, 0.014, 0.26, 0.014);
          b.add('ring', 0xffc878, lx, y + 0.05, lz, 0.9 + 0.08 * Math.sin(t * 6));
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
          if (s.look === 'bells') {
            // under the snow until it is found; then it lies there, wrapped, with its rim to the sun
            if (got) this.bell(b, p, 0.7, t, false);
            else if (Math.hypot(p.x - me.x, p.z - me.z) < 5) b.add('leaf', 0xf2f6ff, p.x, p.y + 0.12, p.z, 0.8, 0.24 + 0.03 * Math.sin(t * 9), 0.8);
            return;
          }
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
          if (s.look === 'fires') {
            this.fire(b, p, run.turning(i), t);
            b.add('ring', run.turning(i) ? 0x8aff9a : PALE, p.x, p.y + 0.08, p.z, 2.4);
            break;
          }
          if (s.look === 'doors') {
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
          if (s.look === 'bells') {
            this.bell(b, p, 1.15 - i * 0.22, t, got);
            b.add('ring', got ? 0x8aff9a : PALE, p.x, p.y + 0.06, p.z, 1.3);
            return;
          }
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
          // the face leans up toward whoever looks at it, so that a hand reads as a direction and not as an edge
          const ex = p.x - this.eye.x,
            ez = p.z - this.eye.z,
            el = Math.hypot(ex, ez) || 1,
            tilt = 0.8,
            top = p.y + 1.7,
            // a place on the face: this way, so far out, and so far in front of it
            on = (a: number, far: number, out: number): [number, number, number] => {
              const dx = Math.sin(a) * far,
                dz = -Math.cos(a) * far,
                deep = (dx * ex + dz * ez) / el,
                k = deep * (Math.cos(tilt) - 1) - out * Math.sin(tilt);
              return [p.x + dx + (ex / el) * k, top + deep * Math.sin(tilt) + out * Math.cos(tilt), p.z + dz + (ez / el) * k];
            },
            rod = (shape: 'dash' | 'block', hue: number, w: number, u: [number, number, number], v: [number, number, number]) => {
              const dx = v[0] - u[0],
                dy = v[1] - u[1],
                dz = v[2] - u[2],
                flat = Math.hypot(dx, dz);
              b.add(shape, hue, (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, w, w, Math.hypot(flat, dy), Math.atan2(dx, dz), 0, -Math.atan2(dy, flat));
            },
            hand = (v: number, hue: number, w: number, out: number) => {
              const a = (v % 8) * (Math.PI / 4),
                tip = on(a, 1.75, out);
              rod('dash', hue, w, on(a, -0.7, out), tip);
              for (const e of [-1, 1]) rod('dash', hue, w, on(a + e * 0.42, 1.2, out), tip);
            },
            ry = Math.atan2(ex, ez);
          b.add('drum', 0x8a4a3c, p.x, p.y + 0.12, p.z, 0.9, 0.24, 0.9);
          b.add('drum', 0x6a3a30, p.x, p.y + 0.85, p.z, 0.2, 1.7, 0.2);
          b.add('drum', 0xc87058, p.x, top, p.z, 2.1, 0.12, 2.1, ry, 0, -tilt);
          b.add('drum', 0x4a2a24, ...on(0, 0, 0.05), 1.95, 0.08, 1.95, ry, 0, -tilt);
          for (let k = 0; k < 8; k++) rod('block', 0xf0e2c8, 0.09, on(k * 0.7854, 1.55, 0.12), on(k * 0.7854, 1.88, 0.12));
          hand(RINGS.from[i] + r.ring(i), 0xffc24a, 0.17, 0.16);
          // what the sighting stone shows lies on the same face: laid over the gold hand, it is right
          if (run.sight) hand(RINGS.to[i], 0x8fe0ff, 0.08, 0.34);
          return;
        }
        case 'gather':
          if (s.look === 'flags') {
            if (got) return;
            b.add('drum', 0x6d4a2c, p.x, p.y + 1.1, p.z, 0.05, 2.2, 0.05);
            b.add('dash', [0x3f6fc0, 0xf0ece2, 0xc8402f, 0x4f9a50, 0xe8c040][i % 5], p.x + 0.6, p.y + 1.8, p.z, 1.1, 0.7, 0.04, 0.3 * Math.sin(t * 3 + i));
          } else if (s.look === 'coats') {
            b.add('drum', 0x6d4a2c, p.x, p.y + 0.8, p.z, 0.09, 1.6, 0.09);
            b.add('block', 0x6d4a2c, p.x, p.y + 1.35, p.z, 1.1, 0.07, 0.07);
            b.add('crown', 0x8b8890, p.x, p.y + 0.95, p.z, 0.42, 0.95, 0.32, 0, 0.06 * Math.sin(t * 2 + i));
            if (!got) b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1.5);
          } else if (s.look === 'fires') {
            this.fire(b, p, got, t);
          } else if (s.look === 'floats') {
            if (got) return;
            const y = p.y + 0.06 * Math.sin(t * 1.6 + i);
            b.add('block', [0x8a5836, 0xc8402f, 0x5a7ab0, 0x5a9a7a][i % 4], p.x, y + 0.1, p.z, [0.24, 0.3, 0.36, 0.18][i % 4], 0.12, [0.5, 0.2, 0.8, 0.5][i % 4], t * 0.2 + i);
            b.add('ring', PALE, p.x, y + 0.04, p.z, 0.9 + ((t * 0.5 + i * 0.3) % 1) * 1.2);
          } else if (s.look === 'stars') {
            if (got) return;
            b.add('jewel', 0xcfd8ff, p.x, p.y + 0.35, p.z, 0.3, 0.6, 0.3, 0.4, 0.5);
            for (let k = 0; k < 3; k++) b.add('ember', 0xeaf0ff, p.x + Math.cos(t + k * 2.1) * 0.6, p.y + 0.5 + 0.3 * Math.sin(t * 1.7 + k), p.z + Math.sin(t + k * 2.1) * 0.6, 0.06);
          } else if (s.look === 'lamps') {
            b.add('drum', 0xb06a34, p.x, p.y + 0.35, p.z, 0.7, 0.7, 0.7);
            if (got) for (let k = 0; k < 3; k++) b.add('ember', 0xffc060, p.x, p.y + 1 + k * 0.35, p.z, 0.4 - k * 0.11, 0.6 + 0.08 * Math.sin(t * 11 + k), 0.4 - k * 0.11, t);
          } else {
            b.add('ring', got ? 0x6a6660 : PALE, p.x, p.y + 0.08, p.z, 1.1);
            if (!got) b.add('jewel', 0xffffff, p.x, p.y + 1.3 + 0.1 * Math.sin(t * 2 + i), p.z, 0.16, 0.3, 0.16, t);
          }
          if (got) return;
          break;
        case 'race': {
          // a post with a streamer: the next one burns
          const on = i === next;
          b.add('drum', 0x5a4030, p.x, p.y + 1.7, p.z, 0.06, 3.4, 0.06);
          for (let k = 0; k < 4; k++) b.add('dash', got ? 0x6a6660 : on ? 0xffb050 : 0xe8e2d0, p.x + 0.35 + k * 0.5, p.y + 3 + 0.12 * Math.sin(t * 7 + k * 0.9 + i), p.z, 0.52, 0.5 - k * 0.09, 0.03);
          if (on) b.add('ring', run.turns ? 0x8a94a8 : 0xffb050, p.x, p.y + 0.1, p.z, 5);
          break;
        }
        case 'carry': {
          if (!i) {
            const w = s.look;
            b.add('drum', 0x8a7a64, p.x, p.y + 0.4, p.z, 0.75, 0.8, 0.75);
            if (w === 'water') b.add('drum', 0x4ab8d8, p.x, p.y + 0.82, p.z, 0.6, 0.05, 0.6);
            else if (w === 'sack') for (let k = 0; k < 3; k++) b.add('crown', 0xe8dcc0, p.x + (k - 1) * 0.4, p.y + 1.05, p.z + (k % 2) * 0.2, 0.28, 0.5, 0.24, k);
            else if (w === 'light') b.add('jewel', 0xfff0b0, p.x, p.y + 1.15 + 0.05 * Math.sin(t * 2), p.z, 0.35, 0.35, 0.35, t);
            else this.flame(b, p.x, p.y + 0.95, p.z, t);
            b.add('ring', run.laden || run.full ? 0x6a6660 : PALE, p.x, p.y + 0.08, p.z, 2);
            break;
          }
          b.add('drum', 0x6d5a48, p.x, p.y + 0.45, p.z, 0.5, 0.9, 0.5);
          if (got && s.look !== 'sack' && s.look !== 'water') this.flame(b, p.x, p.y + 1, p.z, t);
          else if (got) b.add('crown', s.look === 'sack' ? 0xe8dcc0 : 0x6fa8c0, p.x, p.y + 1.1, p.z, 0.3, 0.45, 0.26);
          b.add('ring', got ? 0x8aff9a : run.laden ? 0xffb050 : 0x8a94a8, p.x, p.y + 0.08, p.z, 2);
          break;
        }
        case 'pick':
          if (s.look === 'wells') {
            b.add('drum', [0xb8a888, 0xa08a6c, 0x7a6a58][i % 3], p.x, p.y + 0.45, p.z, 0.95, 0.9, 0.95, 0, i === 1 ? 0.12 : 0);
            b.add('drum', 0x14181c, p.x, p.y + 0.92, p.z, 0.72, 0.04, 0.72, 0, i === 1 ? 0.12 : 0);
          } else if (s.look === 'cups') {
            b.add('drum', 0x6d4a2c, p.x, p.y + 0.35, p.z, 0.55, 0.7, 0.55);
            b.add('drum', 0xf0e2c8, p.x, p.y + 0.76, p.z, 0.2, 0.03, 0.2);
            b.add('crown', [0x5a8ab0, 0xe8dcc8, 0xf6f0e2, 0xb0785a][i % 4], p.x, p.y + 0.87, p.z, 0.12, 0.17, 0.12, 0, 0, i === 2 ? Math.PI : 0);
            if (i === 2) b.add('leaf', 0x8a4a3c, p.x + 0.34, p.y + 0.86, p.z, 0.17, 0.15, 0.17);
          } else if (s.look === 'trees') {
            const w = [0.35, 0.75, 0.5][i % 3],
              h = [4.6, 6.4, 5.2][i % 3];
            // (the trunk stands a step behind the ring, so that nobody is inside it)
            b.add('drum', 0x5a4030, p.x, p.y + h / 2, p.z - 2.2, w, h, w, 0, i ? 0 : 0.16);
            b.add('leaf', [0x5f8a3c, 0x3f7a3a, 0x7f9a4a][i % 3], p.x - (i ? 0 : 0.7), p.y + h + 0.6, p.z - 2.2, w * 4.6, w * 3.4, w * 4.6);
            if (i === 2) b.add('leaf', 0x14100c, p.x, p.y + 1.5, p.z - 1.68, 0.24, 0.5, 0.06);
          } else {
            b.add('block', 0x5a3e2c, p.x, p.y + 1.1, p.z, 1.3, 2.2, 0.14);
            b.add('block', [0xc8402f, 0x3f6fc0, 0x4f9a50][i % 3], p.x, p.y + 1.1, p.z, 1.06, 1.96, 0.2);
            b.add('block', 0xf0e6d0, p.x, p.y + 1.45, p.z + 0.11, 0.4, 0.3, 0.03);
            b.add('block', 0xf0e6d0, p.x, p.y + 1.45, p.z - 0.11, 0.4, 0.3, 0.03);
          }
          b.add('ring', PALE, p.x, p.y + 0.08, p.z, 1.6);
          break;
        case 'choose':
          b.add('drum', 0x5a5464, p.x, p.y + 0.6, p.z, 0.24, 1.2, 0.24);
          for (let j = 0; j < 4; j++) b.add('ember', i ? 0x5ab0ff : 0xffc060, p.x, p.y + 1.4 + j * 0.13, p.z, 0.2 - j * 0.04, 0.3, 0.2 - j * 0.04, t * 2 + j);
      }
      // the way there, but never a hint at a puzzle's answer
      if (s.act === 'pick' ? i === 1 && !run.sign : (i === next && !run.full) || (s.act === 'gather' && s.look !== 'flags')) this.beam(b, p);
    });
    if ((s.act === 'order' || s.act === 'listen') && Math.hypot(s.spots[0].x - me.x, s.spots[0].z - me.z) > 60) this.beam(b, { x: TOWNS[s.chapter].x, y: 30, z: TOWNS[s.chapter].z });
  }
  private flame(b: Batch, x: number, y: number, z: number, t: number): void {
    for (let j = 0; j < 3; j++) b.add('ember', j ? 0xffc060 : 0xff8a30, x, y + j * 0.16, z, 0.22 - j * 0.06, 0.32 + 0.05 * Math.sin(t * 11 + j), 0.22 - j * 0.06, t * 2 + j);
  }
  /** Stones round a hearth, and what burns in it. */
  private fire(b: Batch, p: Spot, on: boolean, t: number): void {
    for (let k = 0; k < 7; k++) b.add('block', 0x6e675e, p.x + Math.cos(k * 0.8976) * 0.75, p.y + 0.14, p.z + Math.sin(k * 0.8976) * 0.75, 0.42, 0.34, 0.3, -k * 0.8976);
    for (let k = 0; k < 3; k++) b.add('block', 0x4a3020, p.x, p.y + 0.22, p.z, 1, 0.14, 0.14, k * 1.047);
    if (on) for (let k = 0; k < 4; k++) b.add('ember', k ? 0xffc060 : 0xff7a2a, p.x + 0.12 * Math.sin(t * 5 + k * 2), p.y + 0.4 + k * 0.3, p.z, 0.42 - k * 0.09, 0.6 + 0.1 * Math.sin(t * 11 + k), 0.42 - k * 0.09, t + k);
  }
  /** A bronze bell in a frame, as big as `k`. */
  private bell(b: Batch, p: Spot, k: number, t: number, rung: boolean): void {
    const swing = rung ? 0.35 * Math.sin(t * 4) : 0;
    for (const e of [-1, 1]) b.add('block', 0x5a3e2c, p.x + e * k * 0.85, p.y + k * 0.95, p.z, 0.12, k * 1.9, 0.12);
    b.add('block', 0x5a3e2c, p.x, p.y + k * 1.9, p.z, k * 1.95, 0.13, 0.13);
    b.add('crown', 0xc08a3a, p.x + swing * k * 0.5, p.y + k * 1.25, p.z, k * 0.5, k * 0.95, k * 0.5, 0, swing);
    b.add('drum', 0xe0b35a, p.x + swing * k, p.y + k * 0.8, p.z, k * 0.56, 0.07, k * 0.56, 0, swing);
  }
  dispose(): void {
    this.alive = false;
    this.mist.geometry.dispose();
    this.mist.material.dispose();
    this.banks.geometry.dispose();
    this.banks.material.dispose();
    this.banks.dispose();
    for (const w of this.walkers) w.who?.dispose();
    this.child?.dispose();
    this.rider?.dispose();
  }
}
const WHITE = new THREE.Color(1, 1, 1);
const BOOK = BEATS.find((b) => b.look === 'book')!.spots[0];
