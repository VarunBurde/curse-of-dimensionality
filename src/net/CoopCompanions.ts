import * as THREE from 'three';
import { defaultForm, type StageForm } from '../core/Form';
import { BeadBug, PaperPal } from '../entities/FriendlyCreatures';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { CoopPlayer } from './CoopSession';

/**
 * Your friends, drawn in your world as the same kind of creature you are in that stage,
 * each with a name tag in their colour. Positions are smoothed between network updates.
 */

interface Companion {
  /** Container added to the scene at the origin; each creature places itself in world space. */
  root: THREE.Group;
  /** Smoothed world position of the friend's creature. */
  pos: THREE.Vector3;
  target: THREE.Vector3;
  update: (dt: number, elapsed: number, pos: THREE.Vector3, speed: number) => void;
  /** Drawn as a faint ghost (e.g. a friend standing in another branch of 6D). */
  setGhost?: (on: boolean) => void;
  dispose?: () => void;
  /** A speech bubble over the name tag (emotes), and how long it has left. */
  bubble?: THREE.Sprite;
  bubbleT?: number;
  tag?: THREE.Sprite;
}

function nameTag(name: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const c = canvas.getContext('2d')!;
  c.font = 'bold 30px "Space Grotesk", sans-serif';
  const w = Math.min(244, c.measureText(name).width + 34);
  c.fillStyle = 'rgba(5,8,16,0.82)';
  c.beginPath();
  c.roundRect((256 - w) / 2, 8, w, 46, 23);
  c.fill();
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(name, 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.renderOrder = 50;
  return sprite;
}

export class CoopCompanions {
  private companions = new Map<string, Companion>();
  private stage = -1;
  private form: StageForm = 'human';

  constructor(private scene: THREE.Scene) {}

  /** Called when the local stage changes: everyone is rebuilt as that stage's creature. */
  /** The stage (and, 5D–11D, the form) being played: friends are drawn as that world's figure. */
  setStage(stage: number, form: StageForm = 'human'): void {
    if (stage === this.stage && form === this.form) return;
    this.clear();
    this.stage = stage;
    this.form = form;
  }

  /** A friend's quick emote: a bubble above their name tag for a few seconds. */
  showEmote(id: string, text: string, color: string): boolean {
    const comp = this.companions.get(id);
    if (!comp || !comp.tag) return false;
    if (comp.bubble) {
      comp.root.remove(comp.bubble);
      comp.bubble.material.map?.dispose();
      comp.bubble.material.dispose();
    }
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 96;
    const c = canvas.getContext('2d')!;
    c.font = 'bold 40px "Space Grotesk", sans-serif';
    const w = Math.min(308, c.measureText(text).width + 44);
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath();
    c.roundRect((320 - w) / 2, 6, w, 64, 28);
    c.fill();
    c.beginPath();
    c.moveTo(150, 68);
    c.lineTo(170, 68);
    c.lineTo(160, 88);
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect((320 - w) / 2, 6, w, 64, 28);
    c.stroke();
    c.fillStyle = '#111827';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 160, 39);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.renderOrder = 51;
    comp.root.add(sprite);
    comp.bubble = sprite;
    comp.bubbleT = 3.5;
    return true;
  }

  /** Testing: how many friends have a speech bubble up right now. */
  debugBubbles(): number {
    return [...this.companions.values()].filter((c) => !!c.bubble).length;
  }

  /** Testing: where each friend is drawn. */
  debugPositions(): number[][] {
    return [...this.companions.values()].map((c) => [+c.pos.x.toFixed(2), +c.pos.y.toFixed(2), +c.pos.z.toFixed(2)]);
  }

  /** Testing: which friends are drawn as ghosts right now. */
  debugGhosts(): boolean[] {
    return [...this.companions.values()].map((c) => c.root.children.some((o) => (o as THREE.Mesh).isMesh && o.visible && ((o as THREE.Mesh).material as THREE.Material).opacity === 0.3));
  }

  clear(): void {
    for (const c of this.companions.values()) this.remove(c);
    this.companions.clear();
  }

  /** Take a friend's figure out of the world, freeing their own name tag and speech bubble. */
  private remove(c: Companion): void {
    this.scene.remove(c.root);
    c.dispose?.();
    for (const s of [c.tag, c.bubble]) {
      if (!s) continue;
      s.material.map?.dispose();
      s.material.dispose();
    }
    c.bubble = undefined;
  }

  update(dt: number, elapsed: number, friends: CoopPlayer[], isGhost?: (f: CoopPlayer) => boolean): void {
    const seen = new Set<string>();
    for (const f of friends) {
      // (A friend still switching form is in a different world for a moment: not drawn)
      if (f.stage !== this.stage || !f.pos || (f.form ?? defaultForm(f.stage)) !== this.form) continue;
      seen.add(f.id);
      let comp = this.companions.get(f.id);
      if (!comp) {
        comp = this.build(f);
        this.companions.set(f.id, comp);
        this.scene.add(comp.root);
      }
      comp.target.set(f.pos[0], f.pos[1], f.pos[2]);
      const distance = comp.pos.distanceTo(comp.target);
      const blend = Math.min(1, dt * 30);
      // Targets are already smooth (played back from a buffer); this only softens tiny steps
      comp.pos.lerp(comp.target, blend);
      comp.update(dt, elapsed, comp.pos, distance * blend / Math.max(0.001, dt));
      comp.setGhost?.(isGhost ? isGhost(f) : false);
      if (comp.bubble && comp.tag) {
        comp.bubbleT = (comp.bubbleT ?? 0) - dt;
        const s = comp.tag.scale.x;
        comp.bubble.position.set(comp.tag.position.x, comp.tag.position.y + s * 0.42, comp.tag.position.z);
        comp.bubble.scale.set(s * 1.1, s * 0.33, 1);
        comp.bubble.material.opacity = Math.min(1, Math.max(0, comp.bubbleT));
        if (comp.bubbleT <= 0) {
          comp.root.remove(comp.bubble);
          comp.bubble.material.map?.dispose();
          comp.bubble.material.dispose();
          comp.bubble = undefined;
        }
      }
    }
    for (const [id, comp] of this.companions) {
      if (!seen.has(id)) {
        this.remove(comp);
        this.companions.delete(id);
      }
    }
  }

  private build(f: CoopPlayer): Companion {
    const root = new THREE.Group();
    const tag = nameTag(f.name, f.color);
    root.add(tag);
    const colour = new THREE.Color(f.color);
    const target = new THREE.Vector3(...(f.pos ?? [0, 0, 0]));
    const pos = target.clone();
    const placeTag = (p: THREE.Vector3, lift: number, w: number) => {
      tag.position.set(p.x, p.y + lift, p.z);
      tag.scale.set(w, w / 4, 1);
    };
    let update: Companion['update'];
    let setGhost: Companion['setGhost'];
    let dispose: Companion['dispose'];

    if (this.stage === 1 && this.form !== 'human') {
      // 1D: a bead-bug on the same wire, with a halo in your friend's colour
      const bug = new BeadBug(1);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.03, 8, 40),
        new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85 })
      );
      root.add(bug.group, halo);
      let lastX = pos.x;
      update = (dt, elapsed, p) => {
        const vx = (p.x - lastX) / Math.max(0.001, dt);
        lastX = p.x;
        bug.group.position.copy(p);
        halo.position.copy(p);
        halo.rotation.y = elapsed * 2;
        bug.update(dt, elapsed, vx);
        placeTag(p, 1.25, 2.2);
      };
    } else if (this.stage === 2 && this.form !== 'human') {
      // 2D: a one-eyed paper friend tinted in their colour
      const pal = new PaperPal(1.55, pos.x, pos.z);
      pal.group.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (Array.isArray(m)) (m[0] as THREE.MeshStandardMaterial).color.copy(colour).lerp(new THREE.Color(1, 1, 1), 0.45);
      });
      root.add(pal.group);
      update = (dt, elapsed, p) => {
        pal.update(dt, elapsed, p.x, p.z, 0.11, 0);
        placeTag(p, 2.2, 3.6);
      };
    } else if (this.form === 'human') {
      // 3D: a real animated human standing on a ring of their colour
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.7, 40),
        new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      root.add(ring);
      let human: HumanCharacter | null = null;
      let removed = false;
      void loadHumanAssets().then((assets) => {
        if (removed) return;
        human = new HumanCharacter(assets, this.stage === 3 ? undefined : 1.85);
        human.setAccent(f.color);
        root.add(human.group);
      });
      const last = pos.clone(), d = new THREE.Vector3(), shoulder = new THREE.Vector3();
      // A see-through stand-in for a friend who is in another branch of the world
      const ghost = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.32, 1.1, 4, 10),
        new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.3, depthWrite: false })
      );
      ghost.visible = false;
      root.add(ghost);
      dispose = () => {
        removed = true;
        human?.dispose();
        ring.geometry.dispose();
        ring.material.dispose();
        ghost.geometry.dispose();
        ghost.material.dispose();
      };
      let ghosted = false;
      setGhost = (on) => {
        ghosted = on;
        ghost.visible = on;
        if (human) human.group.visible = !on;
      };
      // 3D shares head height (feet on the floor at y = 0); the higher worlds share the feet
      const feetY = (p: THREE.Vector3) => (this.stage === 3 ? 0 : p.y);
      update = (dt, _elapsed, p, speed) => {
        ring.position.set(p.x, feetY(p) + 0.02, p.z);
        if (human) {
          d.subVectors(p,last);
          if (d.x * d.x + d.z * d.z > 1e-6) human.group.rotation.y = Math.atan2(d.x, d.z);
          human.group.position.set(p.x, feetY(p), p.z);
          human.group.visible = !ghosted;
          human.update(dt, speed);
        }
        ghost.position.set(p.x, feetY(p) + 0.9, p.z);
        last.copy(p);
        placeTag(shoulder.set(p.x, feetY(p), p.z), 2.6, 2.6);
      };
    } else {
      // Other worlds: a glowing orb of their colour
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), new THREE.MeshBasicMaterial({ color: colour }));
      const glow = new THREE.PointLight(colour, 6, 6, 2);
      root.add(orb, glow);
      update = (_dt, elapsed, p) => {
        orb.position.copy(p);
        glow.position.copy(p);
        orb.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.08);
        placeTag(p, 0.9, 2.4);
      };
    }

    return { root, pos, target, update, setGhost, tag, dispose };
  }
}
