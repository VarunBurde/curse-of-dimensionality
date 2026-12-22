import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { ESCAPE, fall, Falling, RING_SIZE, RINGS, ringX, ringZ, START, STONE, throwLamp } from '../../core/ThreeDirections';
import { isMyPart, myPartsLabel, partColourHex, TeamInfo } from '../../core/TeamParts';
import { floatingLabel, floorRing, TempleHost, TempleStep, TempleTrial } from './TempleTrial';

/**
 * "The lamp that keeps falling" (west court). Throw a lamp round a heavy stone. Too slow and it falls in;
 * at √2 times the circle's speed it leaves for ever; in between it falls round and always comes back to
 * your hand. Pick the speed whose path goes through the ring. Co-op: each ring is one player's.
 */
const C = new THREE.Vector3(-13, 0, 0.9);
const HAND = new THREE.Vector3(C.x, 0, C.z + START + 0.8);
const HIGH = 1.2, REACH = 1.7, STEP = 1 / 480, TRAIL = 260, LONGEST = 11;
const COLOURS = [0xffc44a, 0x7dd3fc, 0xf9a8d4];
const tau = Math.PI * 2;

interface Lamp extends Falling {
  flying: boolean;
  t: number;
  turn: number;
  /** Closest it has come to its ring. */
  close: number;
  speed: number;
  drawn: number;
  /** Throws so far × 1000 + speed × 100: how friends see the same throw. */
  code: number;
  ball: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  trail: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

export class FallingLamp implements TempleTrial {
  readonly group = new THREE.Group();
  done = [false, false, false];
  speed = 1;
  private solved = false;
  private lamps: Lamp[] = [];
  private rings: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>[] = [];
  private flash = [0, 0, 0];
  private arrow: THREE.Mesh;
  private aim = new THREE.Group();
  private pad = floorRing(0.6, 0.72, 0xffd27a, 0.9);
  private teamKey = '';
  private hum = 0;

  constructor() {
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(STONE, 3), new THREE.MeshStandardMaterial({ color: 0x3b2f5c, emissive: 0x4c1d95, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.5 }));
    stone.position.set(C.x, HIGH, C.z);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, HIGH - 0.3, 20), new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.8 }));
    stand.position.set(C.x, (HIGH - 0.3) / 2, C.z);
    // The pull weakens as it spreads: rings on the floor, wider and fainter
    for (let i = 1; i <= 4; i++) {
      const m = floorRing(i * 1.1 - 0.015, i * 1.1 + 0.015, 0xa78bfa, 0.7 / i);
      m.position.set(C.x, 0.025, C.z);
      this.group.add(m);
    }
    this.pad.position.set(HAND.x, 0.03, HAND.z);
    this.group.add(stone, stand, this.pad);
    RINGS.forEach((_, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_SIZE, 0.055, 12, 40), new THREE.MeshStandardMaterial({ color: COLOURS[i], emissive: COLOURS[i], emissiveIntensity: 0.6, roughness: 0.3 }));
      ring.position.set(C.x + ringX(i), HIGH, C.z + ringZ(i));
      if (i < 2) ring.rotation.y = Math.PI / 2; // it is crossed sideways at the far point, end on at the quarter
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, HIGH - RING_SIZE, 8), ring.material);
      post.position.set(ring.position.x, (HIGH - RING_SIZE) / 2, ring.position.z);
      this.rings.push(ring);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: COLOURS[i], transparent: true, opacity: 0.75 }));
      trail.frustumCulled = false;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 12), new THREE.MeshBasicMaterial({ color: COLOURS[i] }));
      trail.visible = ball.visible = false;
      this.lamps.push({ x: 0, z: START, vx: 0, vz: 0, flying: false, t: 0, turn: 0, close: 99, speed: 1, drawn: 0, code: 0, ball, trail });
      this.group.add(ring, post, ball, trail);
    });
    // Your throw as an arrow, with a mark at the circle's speed and one where nothing returns
    this.arrow = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.aim.add(this.arrow);
    for (const [v, word, colour] of [[1, 'ROUND', '#86efac'], [ESCAPE, 'GONE', '#fca5a5']] as [number, string, string][]) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), new THREE.MeshBasicMaterial({ color: colour }));
      mark.position.x = v * 1.5;
      const label = floatingLabel(1.0, 0.25);
      label.draw(word, v === 1 ? '×1' : '×1.41', colour);
      label.sprite.position.set(v * 1.5, -0.36, 0);
      this.aim.add(mark, label.sprite);
    }
    this.aim.position.set(C.x, HIGH, C.z + START);
    this.group.add(this.aim);
  }
  isSolid(x: number, z: number): boolean {
    return Math.hypot(x - C.x, z - C.z) < STONE + 0.4;
  }
  private mine(team: TeamInfo): number {
    return this.done.findIndex((d, i) => !d && isMyPart(i, team));
  }
  private throwIt(i: number, speed: number): void {
    const l = this.lamps[i];
    throwLamp(speed, l);
    l.speed = speed;
    l.flying = true;
    l.t = l.turn = l.drawn = 0;
    l.close = 99;
  }
  /** Fly one lamp on. Says how the throw ended, once. */
  private fly(l: Lamp, i: number, dt: number): 'home' | 'fell' | 'gone' | null {
    for (let left = dt; left > 0; left -= STEP) {
      const was = Math.atan2(l.x, l.z);
      fall(l, Math.min(STEP, left));
      const now = Math.atan2(l.x, l.z), r = Math.hypot(l.x, l.z);
      l.turn += Math.atan2(Math.sin(now - was), Math.cos(now - was));
      const d = Math.hypot(l.x - ringX(i), l.z - ringZ(i));
      if (d < RING_SIZE && l.close >= RING_SIZE) this.flash[i] = 1;
      l.close = Math.min(l.close, d);
      if (r < STONE) return 'fell';
      if (r > LONGEST) return 'gone';
      if (l.turn >= tau) return 'home';
    }
    l.t += dt;
    if (l.drawn < TRAIL && l.t * 45 >= l.drawn) {
      const p = l.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
      p.setXYZ(l.drawn++, C.x + l.x, HIGH, C.z + l.z);
      p.needsUpdate = true;
      l.trail.geometry.setDrawRange(0, l.drawn);
    }
    return null;
  }
  update(dt: number, _elapsed: number, input: InputState, host: TempleHost): TempleStep {
    const { audio } = host.ctx, i = this.mine(host.team);
    const there = Math.hypot(host.player.x - HAND.x, host.player.z - HAND.z) < REACH;
    if (this.done.every(Boolean)) {
      this.solved = true;
      return { metricText: '', centerPrompt: '', solved: true };
    }
    if (i < 0) return { metricText: `RINGS ${this.done.filter(Boolean).length} / 3`, centerPrompt: 'YOUR LAMP CAME HOME · A FRIEND IS STILL THROWING' };
    const l = this.lamps[i];
    if (there) {
      const by = Number(input.keys.has('KeyE')) - Number(input.keys.has('KeyQ'));
      if (by) {
        this.speed = Math.max(0.4, Math.min(1.6, this.speed + by * 0.28 * dt));
        this.hum -= dt;
        if (this.hum <= 0) {
          this.hum = 0.09;
          audio.playPulse(180 + this.speed * 260, 0.05, 'sine');
        }
      }
      if (input.justPressed.has('Space')) {
        const v = Math.round(this.speed * 100) / 100;
        l.code = (Math.floor(l.code / 1000) + 1) * 1000 + Math.round(v * 100);
        this.throwIt(i, v);
        audio.playWhoosh();
      }
    }
    if (l.flying) {
      const through = l.close < RING_SIZE, end = this.fly(l, i, dt);
      if (!through && l.close < RING_SIZE) audio.playTwoTones(660, 880, 0.35, 0.18);
      if (end) {
        l.flying = false;
        if (end === 'home' && l.close < RING_SIZE) {
          this.done[i] = true;
          this.flash[i] = 1;
          audio.playTwoTones(784, 1175, 0.8, 0.22);
          host.ctx.notifyCenterToast('THROUGH THE RING, AND BACK TO YOUR HAND', 2);
        } else if (end === 'home') {
          const near = l.close < RING_SIZE * 2.2;
          if (near) audio.playTwoTones(523, 659, 0.4, 0.12);
          else audio.playPulse(392, 0.14, 'triangle');
          host.ctx.notifyCenterToast(near ? 'SO CLOSE! A TOUCH MORE OR LESS' : 'IT CAME BACK, BUT MISSED THE RING', 1.6);
        } else if (end === 'fell') {
          audio.playImpact(0.7);
          host.ctx.notifyCenterToast('TOO SLOW: IT FELL INTO THE STONE', 1.6);
        } else {
          audio.playWhoosh();
          host.ctx.notifyCenterToast('TOO FAST: IT WILL NEVER COME BACK', 1.6);
        }
      }
    }
    return {
      metricText: `YOUR THROW: ×${this.speed.toFixed(2)} OF THE CIRCLE’S SPEED · RINGS ${this.done.filter(Boolean).length} / 3${l.code ? `\nLAST THROW: ×${l.speed.toFixed(2)}` : ''}`,
      centerPrompt: host.player.x > -7 ? 'THE WEST GATE IS OPEN · WALK THROUGH IT ←' : !there ? 'STAND ON THE GOLDEN RING, BY THE LAMP' : l.flying ? 'IT IS FALLING… AND MISSING THE STONE' : 'Q / E SLOWER / FASTER · SPACE TO THROW',
      reaching: there && !l.flying,
      strain: l.flying ? 0.3 : 0.12,
    };
  }
  animate(dt: number, elapsed: number, host: TempleHost): void {
    const key = `${host.team.size}:${host.team.rank}:${host.team.colours.join()}`;
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.lamps.forEach((l, i) => {
        const colour = host.team.size > 1 ? partColourHex(i, host.team) : COLOURS[i];
        for (const m of [l.ball.material, l.trail.material, this.rings[i].material]) m.color.setHex(colour);
        this.rings[i].material.emissive.setHex(colour);
      });
    }
    const now = this.solved ? -1 : this.mine(host.team);
    this.aim.visible = now >= 0;
    this.pad.visible = now >= 0;
    this.arrow.scale.x = this.speed * 1.5;
    this.arrow.position.x = this.speed * 0.75;
    this.lamps.forEach((l, i) => {
      // A lamp that found its ring goes on round it: they come home in their own time, slower the wider they swing
      if (i !== now && !l.flying && this.done[i]) this.throwIt(i, l.code ? (l.code % 1000) / 100 : [1.1, 0.79, 1.21][i]);
      if (i !== now && l.flying && this.fly(l, i, Math.min(dt, 0.05))) l.flying = false;
      l.ball.visible = l.flying || i === now;
      l.trail.visible = l.drawn > 1;
      l.ball.position.set(C.x + (l.flying ? l.x : 0), HIGH, C.z + (l.flying ? l.z : START));
      this.flash[i] = Math.max(0, this.flash[i] - dt * 1.2);
      const r = this.rings[i];
      r.material.emissiveIntensity = (this.done[i] ? 1.3 : i === now ? 0.8 + 0.4 * Math.sin(elapsed * 4) : 0.2) + this.flash[i] * 2;
      r.scale.setScalar(1 + this.flash[i] * 0.3);
    });
  }
  objective(host: TempleHost): THREE.Vector3 | null {
    if (host.player.x > -8) return new THREE.Vector3(-9, 0, 0);
    return Math.hypot(host.player.x - HAND.x, host.player.z - HAND.z) < REACH ? null : HAND.clone();
  }
  hint(host: TempleHost): string {
    const i = Math.max(0, this.mine(host.team));
    return [
      'HINT: At ×1.00 the lamp goes round in a circle. A little faster and its far side swings wider. Try about ×1.10 for the far ring. At ×1.41 it never comes back.',
      'HINT: This ring is nearer the stone than your hand is. Throw slower than the circle, and the lamp dives in close and climbs back out. Try about ×0.79.',
      'HINT: This ring is off to the side. The lamp must still be wide a quarter of the way round. Try about ×1.21.',
    ][i];
  }
  reset(): void {
    this.done = [false, false, false];
    this.solved = false;
    this.speed = 1;
    for (const l of this.lamps) {
      l.flying = false;
      l.drawn = 0;
    }
  }
  markSolved(): void {
    this.solved = true;
    this.done = [true, true, true];
  }
  teamPart(team: TeamInfo): string {
    return `Send ${myPartsLabel(3, team, 'lamp')} through the ring of its colour and back to your hand (Q / E speed, SPACE throw).`;
  }
  sharedFields(): SharedField[] {
    return [
      { key: 'orbitDone', kind: 'max', get: () => [...this.done], set: (v) => (v as boolean[]).forEach((d, i) => (this.done[i] = this.done[i] || d)) },
      { key: 'orbitThrows', kind: 'max', get: () => this.lamps.map((l) => l.code), set: (v) => (v as number[]).forEach((n, i) => {
        if (n <= this.lamps[i].code) return;
        this.lamps[i].code = n;
        this.throwIt(i, (n % 1000) / 100);
      }) },
    ];
  }
}
