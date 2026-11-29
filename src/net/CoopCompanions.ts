import * as THREE from 'three';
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

  constructor(private scene: THREE.Scene) {}

  /** Called when the local stage changes: everyone is rebuilt as that stage's creature. */
  setStage(stage: number): void {
    if (stage === this.stage) return;
    this.clear();
    this.stage = stage;
  }

  clear(): void {
    for (const c of this.companions.values()) this.scene.remove(c.root);
    this.companions.clear();
  }

  update(dt: number, elapsed: number, friends: CoopPlayer[]): void {
    const seen = new Set<string>();
    for (const f of friends) {
      if (f.stage !== this.stage || !f.pos) continue;
      seen.add(f.id);
      let comp = this.companions.get(f.id);
      if (!comp) {
        comp = this.build(f);
        this.companions.set(f.id, comp);
        this.scene.add(comp.root);
      }
      comp.target.set(f.pos[0], f.pos[1], f.pos[2]);
      const before = comp.pos.clone();
      // Targets are already smooth (played back from a buffer); this only softens tiny steps
      comp.pos.lerp(comp.target, Math.min(1, dt * 30));
      comp.update(dt, elapsed, comp.pos, comp.pos.distanceTo(before) / Math.max(0.001, dt));
    }
    for (const [id, comp] of this.companions) {
      if (!seen.has(id)) {
        this.scene.remove(comp.root);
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

    if (this.stage === 1) {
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
    } else if (this.stage === 2) {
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
    } else if (this.stage === 3) {
      // 3D: a real animated human standing on a ring of their colour
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.7, 40),
        new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      root.add(ring);
      let human: HumanCharacter | null = null;
      void loadHumanAssets().then((assets) => {
        human = new HumanCharacter(assets);
        root.add(human.group);
      });
      let last = pos.clone();
      update = (dt, _elapsed, p, speed) => {
        // The shared point is head height; feet are on the floor
        ring.position.set(p.x, 0.02, p.z);
        if (human) {
          const d = p.clone().sub(last);
          if (d.x * d.x + d.z * d.z > 1e-6) human.group.rotation.y = Math.atan2(d.x, d.z);
          human.group.position.set(p.x, 0, p.z);
          human.update(dt, speed);
        }
        last = p.clone();
        placeTag(new THREE.Vector3(p.x, 0, p.z), 2.6, 2.6);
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

    return { root, pos, target, update };
  }
}
