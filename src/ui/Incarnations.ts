import * as THREE from 'three';
import { Bacterium1D } from '../entities/DimensionalBeings';
import { PaperPal } from '../entities/FriendlyCreatures';
import { PLAYER_COLORS } from '../net/CoopSession';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';

/** A close-up view in the paused journey. Its clock and clones are independent
 * of the playable creatures, so inspecting a form cannot advance a puzzle. */
export class Incarnations {
  private root = document.getElementById('incarnations')!;
  private canvas = document.getElementById('portrait') as HTMLCanvasElement;
  private buttons = this.root.querySelectorAll<HTMLButtonElement>('[data-body]');
  private caption = document.getElementById('portrait-caption')!;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
  private renderer?: THREE.WebGLRenderer;
  private worm?: Bacterium1D;
  private paper?: PaperPal;
  private traveller?: HumanCharacter;
  private pending = false;
  private selected = 2;
  private angle = -0.38;
  private pointer?: number;
  private lastX = 0;
  private moved = 0;
  private action = 0;
  private clock = 0;
  private dirty = true;
  private colour = '#f5c451';

  constructor() {
    const key = new THREE.DirectionalLight(0xffecd5, 2.32);
    key.position.set(4, 4, 3);
    const rim = new THREE.DirectionalLight(0xffc273, 3.3);
    rim.position.set(-3, 2, -3);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xe9f6ff, 0xddab9a, 1.9));
    this.buttons.forEach((b, i) => (b.onclick = () => this.select(i)));
    this.canvas.onpointerdown = (e) => {
      this.pointer = e.pointerId;
      this.lastX = e.clientX;
      this.moved = 0;
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.onpointermove = (e) => {
      if (this.pointer !== e.pointerId) return;
      const dx = e.clientX - this.lastX;
      this.angle += dx * 0.014;
      this.moved += Math.abs(dx);
      this.lastX = e.clientX;
      this.dirty = true;
    };
    this.canvas.onpointerup = (e) => {
      if (this.pointer !== e.pointerId) return;
      this.pointer = undefined;
      if (this.moved < 5) this.action = 1.7;
      this.dirty = true;
    };
    this.canvas.onlostpointercapture = () => {
      this.pointer = undefined;
    };
  }

  /** `outside`: in the open world, where each player looks different. */
  open(stage: number, human: boolean, colour?: string, outside = false): void {
    this.colour = colour ?? '#f5c451';
    this.slot = outside ? Math.max(0, PLAYER_COLORS.indexOf(this.colour)) : 0;
    this.dress();
    // the worm and the paper creature belong to the Journey: outside there is only Ajita
    this.buttons.forEach((b) => (b.hidden = outside));
    this.select(outside || human || stage > 2 ? 2 : stage === 2 ? 1 : 0);
  }

  private slot = 0;
  private dress(): void {
    if (!this.traveller) return;
    this.traveller.setAccent(this.colour);
    if (this.slot) this.traveller.become(this.slot);
  }

  private select(i: number): void {
    if (this.buttons[i].disabled) return;
    this.selected = i;
    this.buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    this.angle = i === 2 ? -0.38 : 0;
    this.action = 0;
    this.clock = 0;
    this.dirty = true;
    this.caption.textContent = [
      'Every step casts the same spark.',
      'One eye watches the edge of the page.',
      'Tārā tied her bell to Ajita’s wrist.',
    ][i];
  }

  private prepare(): void {
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      this.camera.position.z = 4.42;
    }
    if (this.selected === 0 && !this.worm) {
      this.worm = new Bacterium1D(0.92);
      this.scene.add(this.worm.group);
    }
    if (this.selected === 1 && !this.paper) {
      this.paper = new PaperPal(0.74);
      this.scene.add(this.paper.group);
    }
    if (this.selected === 2 && !this.traveller && !this.pending) {
      this.pending = true;
      this.caption.textContent = 'Preparing Ajita…';
      void loadHumanAssets()
        .then((assets) => {
          this.traveller = new HumanCharacter(assets, 1.92);
          this.traveller.group.position.y = -0.94;
          this.dress();
          this.scene.add(this.traveller.group);
          if (this.selected === 2) this.select(2);
        })
        .catch(() => {
          this.buttons[2].disabled = true;
          if (this.selected === 2) this.select(1);
        });
    }
  }

  update(dt: number, keys: Set<string>, calm: boolean): void {
    const width = this.canvas.clientWidth,
      height = this.canvas.clientHeight;
    if (!width || !height || document.hidden) return;
    if (keys.has('ArrowLeft') || keys.has('ArrowRight'))
      this.select((this.selected + (keys.has('ArrowLeft') ? 2 : 1)) % 3);
    if (keys.has('KeyF')) this.action = 1.7;
    if (calm && !this.dirty && this.action <= 0 && this.camera.aspect === width / height) return;
    try {
      this.prepare();
    } catch {
      // On low-memory devices a second WebGL context may be unavailable.
      this.root.classList.add('hidden');
      return;
    }
    this.dirty = false;
    const renderer = this.renderer!;
    if (
      this.canvas.width !== Math.floor(width * renderer.getPixelRatio()) ||
      this.canvas.height !== Math.floor(height * renderer.getPixelRatio())
    ) {
      renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
    if (!calm || this.action > 0) this.clock += dt;
    this.action = Math.max(0, this.action - dt);
    const t = this.clock,
      active = this.action > 0.68;
    if (this.worm) {
      this.worm.group.visible = this.selected === 0;
      if (this.worm.group.visible) {
        this.worm.group.position.set(0.23 * Math.cos(this.angle), 0.052 * Math.sin(t * 2), 0);
        this.worm.group.rotation.y = this.angle;
        this.worm.update(dt, t, active ? 3 : 0, active ? 0.55 : 0);
      }
    }
    if (this.paper) {
      this.paper.group.visible = this.selected === 1;
      if (this.paper.group.visible) {
        this.paper.update(dt, t, 0, 0, 0);
        this.paper.group.rotation.set(
          Math.PI / 2 - 0.18,
          this.angle,
          0.12 * Math.sin(2 * t) + (active ? 0.49 : 0),
          'YXZ'
        );
      }
    }
    if (this.traveller) {
      this.traveller.group.visible = this.selected === 2;
      if (this.traveller.group.visible) {
        this.traveller.group.rotation.y = this.angle;
        this.traveller.update(dt, 0, active ? 1 : 0);
      }
    }
    renderer.render(this.scene, this.camera);
  }
}
