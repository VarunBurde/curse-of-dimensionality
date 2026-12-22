import * as THREE from 'three';
import { GUESTS, slack } from '../../../core/ElevenDirections';
import { clamp01, glowMat, smooth, textSprite } from '../../human/WorldKit';

const GUEST = 0xfde68a, SHELL = 0x67e8f9, MAX = 9;
const SHELL_NAMES = ['TWO POINTS', 'A LOOP', 'A SHELL'];

/** 11D being I · what can hold what. A guest fills some of space's directions; the shell round it
 *  must fill all the others, and share none. */
export class Shells {
  readonly group = new THREE.Group();
  round = 0;
  /** The size of the shell being offered (1: a loop, 2: a ball's skin …). */
  shell = 0;
  /** Seconds since it closed, or −1. */
  shut = -1;
  private bars: { mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>; cross: THREE.Mesh }[] = [];
  private guest = new THREE.Group();
  private hoops: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[] = [];
  private name?: THREE.Sprite;
  private tag?: THREE.Sprite;

  constructor(centre: THREE.Vector3) {
    this.group.position.copy(centre);
    const box = new THREE.BoxGeometry(0.42, 1, 0.12), ex = new THREE.BoxGeometry(0.62, 0.16, 0.16);
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(box, glowMat(0x334155)), cross = new THREE.Mesh(ex, glowMat(0xf87171));
      cross.rotation.z = 0.8;
      this.bars.push({ mesh, cross });
      this.group.add(mesh, cross);
    }
    for (let i = 0; i < MAX; i++) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.035, 8, 64), glowMat(SHELL, 0.9));
      h.rotation.set((i * Math.PI) / MAX, (i * 2.4) % Math.PI, 0);
      this.hoops.push(h);
      this.group.add(h);
    }
    this.group.add(this.guest);
    this.goTo(0);
  }
  get done(): boolean {
    return this.round >= GUESTS.length;
  }
  get at() {
    return GUESTS[Math.min(this.round, GUESTS.length - 1)];
  }
  get slack(): number {
    return slack(this.at, this.shell);
  }
  goTo(round: number): void {
    this.round = round;
    this.shut = -1;
    this.guest.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.guest.clear();
    const m = glowMat(GUEST), p = this.at.size;
    if (p === 0) this.guest.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), m));
    else if (p === 1) this.guest.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 8).rotateZ(1.2), m));
    // Five directions can only be drawn here as sheets within sheets
    else for (let i = 0; i < p - 1; i++) this.guest.add(new THREE.Mesh(new THREE.PlaneGeometry(2.2 - i * 0.2, 1.5 - i * 0.15, 6, 4).rotateX(-1 + i * 0.5), new THREE.MeshBasicMaterial({ color: GUEST, wireframe: true })));
    this.name = this.label(this.name, this.at.name, '#fde68a', 4.6, `fills ${p} of ${this.at.space} directions`, 2.35);
    this.offer(0);
  }
  offer(shell: number): void {
    this.shell = Math.max(0, Math.min(MAX, shell));
    const k = this.shell;
    this.tag = this.label(this.tag, SHELL_NAMES[k] ?? `A ${k}-SPHERE`, '#a5f3fc', 3.2, `fills ${k + 1} direction${k ? 's' : ''}`, -1.95);
  }
  private label(old: THREE.Sprite | undefined, text: string, colour: string, width: number, sub: string, y: number): THREE.Sprite {
    if (old) {
      this.group.remove(old);
      old.material.map?.dispose();
      old.material.dispose();
    }
    const s = textSprite(text, colour, width, sub, true);
    s.position.set(0, y, 0);
    this.group.add(s);
    return s;
  }
  /** True when the closing has played out. */
  update(dt: number, t: number): boolean {
    const g = this.at, k = this.shell, n = g.space, was = this.shut;
    if (this.shut >= 0) this.shut += dt;
    const close = smooth(clamp01(this.shut / 0.6)), slip = this.shut >= 0 && this.slack > 0, burst = this.shut >= 0 && this.slack < 0;
    this.bars.forEach(({ mesh, cross }, i) => {
      const x = (i - (n - 1) / 2) * 0.6, mine = i < g.size, its = i >= n - (k + 1);
      mesh.visible = i < n;
      mesh.position.set(x, -3.2, 0);
      mesh.material.color.setHex(mine ? GUEST : its ? SHELL : 0x475569);
      mesh.scale.y = mine || its ? 1 : 0.3 + 0.06 * Math.sin(t * 5 + i);
      cross.visible = i < n && mine && its;
      cross.position.set(x, -3.2, 0.15);
    });
    this.hoops.forEach((h, i) => {
      h.visible = i < Math.max(1, k);
      h.scale.setScalar((k === 0 ? 0.08 : 1.25 - 0.4 * close) * (burst ? 1 + this.shut : 1));
      h.rotation.z = t * 0.2 * (i % 2 ? 1 : -1);
      h.material.opacity = burst ? Math.max(0, 0.9 - this.shut) : 0.9;
      h.material.color.setHex(this.shut >= 0 && this.slack === 0 ? 0x6ee7b7 : SHELL);
    });
    // Not held: it slides out through the free direction
    this.guest.position.x = slip ? 5 * this.shut ** 2 : burst ? Math.sin(t * 60) * 0.06 : 0;
    this.guest.rotation.y = g.size === 1 ? 0 : t * 0.3;
    const end = this.slack === 0 ? 1.6 : 1.1;
    return was >= 0 && was < end && this.shut >= end;
  }
}
