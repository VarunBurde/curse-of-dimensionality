import * as THREE from 'three';
import { CelestialWatcher, WatcherVariant } from '../entities/CelestialWatcher';

/**
 * A small live portrait of a Watcher's cosmic form for the creature card: the same art that
 * stands in that world's sky, blinking and glowing, rendered into its own little canvas.
 */
export class CardPortrait {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1.25, 1.25, 1, -1, 0.1, 10);
  private watcher: CelestialWatcher | null = null;
  private raf = 0;
  private last = 0;
  private elapsed = 0;
  private readonly lookAt = new THREE.Vector3(0, -0.6, 1);

  constructor(private canvas: HTMLCanvasElement) {
    this.camera.position.z = 2;
  }

  show(variant: WatcherVariant): void {
    if (!this.renderer) {
      try {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      } catch {
        return; // no WebGL for the card: the emblem still shows
      }
    }
    if (this.watcher) {
      this.scene.remove(this.watcher.mesh);
      this.watcher.dispose();
    }
    this.watcher = new CelestialWatcher(variant);
    this.scene.add(this.watcher.mesh);
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.elapsed += dt;
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (w > 0 && h > 0 && this.renderer && this.watcher) {
        const size = this.renderer.getSize(new THREE.Vector2());
        if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, false);
        // Fit the whole 1.25:1 form inside the canvas
        const aspect = w / h;
        const halfW = Math.max(1.25, aspect);
        const halfH = halfW / aspect;
        this.camera.left = -halfW;
        this.camera.right = halfW;
        this.camera.top = halfH;
        this.camera.bottom = -halfH;
        this.camera.updateProjectionMatrix();
        this.watcher.update(dt, this.elapsed, this.camera, this.lookAt);
        this.renderer.render(this.scene, this.camera);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }
}
