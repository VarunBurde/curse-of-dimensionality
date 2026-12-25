import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { WorldLight } from './WorldLight';
import { DimensionalLensShader, lens, smoothEdges } from './PostPipeline';

/** Bloom, colour grade, vignette and impact fringing for the arenas (roads, duel, expeditions). */
export class ArenaPost {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private lens: ShaderPass;
  private light?: WorldLight;
  private size = new THREE.Vector2();
  private next = new THREE.Vector2();
  private t = 0;
  /** 0–1 impact strength: chromatic split and a bloom swell, decaying on its own. */
  punch = 0;
  /** 0–1 warp pulse for big moments (a relic, a guardian falling). */
  warp = 0;

  constructor(
    private renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    key?: THREE.DirectionalLight,
    direction?: THREE.Vector3
  ) {
    this.composer = new EffectComposer(renderer);
    smoothEdges(this.composer, renderer);
    // Two passes here swap buffers, so the scene is always drawn into the second; the first only takes flat copies.
    this.composer.renderTarget1.samples = 0;
    this.composer.addPass(new RenderPass(scene, camera));
    renderer.getDrawingBufferSize(this.size);
    this.bloom = new UnrealBloomPass(this.size.clone(), 0.62, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    this.lens = new ShaderPass(DimensionalLensShader);
    if (key && camera instanceof THREE.PerspectiveCamera && !globalThis.matchMedia?.('(pointer: coarse)').matches)
      this.light = new WorldLight(this.lens, this.composer.renderTarget2, camera, key, direction);
    this.lens.uniforms.uGrade.value = 1;
    this.lens.uniforms.uVignette.value = 0.55;
    this.composer.addPass(this.lens);
    this.composer.addPass(new OutputPass());
  }

  /** Sends every shader of the scene off to be compiled together: drawn cold, each is waited for in its turn. */
  warm(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.setRenderTarget(this.composer.renderTarget2); // (a shader made for the screen itself is another one)
    this.renderer.compile(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  render(dt: number, calm: boolean): void {
    // Buffer size, not CSS size: dynamic resolution changes the pixel ratio alone.
    const s = this.renderer.getDrawingBufferSize(this.next);
    if (!s.equals(this.size)) {
      this.size.copy(s);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(s.x / this.renderer.getPixelRatio(), s.y / this.renderer.getPixelRatio());
    }
    this.light?.update(s, this.renderer.getPixelRatio());
    this.t += dt;
    this.punch *= Math.exp(-7 * dt);
    this.warp *= Math.exp(-2.2 * dt);
    const u = this.lens.uniforms;
    u.uTime.value = this.t;
    u.uChromatic.value = calm ? 0 : 0.0004 + this.punch * 0.006;
    u.uWarp.value = calm ? 0 : this.warp;
    u.uCvd.value = lens.cvd;
    this.bloom.strength = 0.62 + this.punch * 0.5 + this.warp * 0.8;
    this.composer.render();
  }

  dispose(): void {
    for (const p of this.composer.passes) p.dispose(); // (the composer frees only its own two buffers)
    this.composer.dispose();
  }
}
