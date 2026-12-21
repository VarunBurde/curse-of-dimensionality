import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ResolutionGovernor } from '../core/Resolution';

export const DimensionalLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0018 },
    uWarp: { value: 0.0 },
    uVignette: { value: 0.40 },
    uGrade: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uWarp;
    uniform float uGrade;
    uniform float uVignette;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

      // Dimensional Breakout radial warp pulse
      vec2 uv = vUv - dir * sin(dist * 9.0 - uTime * 8.0) * uWarp * 0.06;

      // Radial chromatic aberration driven by dimensional strain
      float ca = uChromatic * (0.4 + dist * 2.2) + uWarp * 0.006;
      float r = texture2D(tDiffuse, clamp(uv + dir * ca, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
      float b = texture2D(tDiffuse, clamp(uv - dir * ca, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // In physical scenes, separate cold skylight in the shadows
      // from warm key light. Keep puzzle pigments and dark detail.
      float luma = dot(col, vec3(.2126,.7152,.0722));
      vec3 cool = vec3(.82, .98, 1.14);
      vec3 warm = vec3(1.065,1.0,.93);
      vec3 graded = col * mix(cool, warm, smoothstep(.05,.62,luma));
      graded = mix(vec3(luma),graded,1.08);
      col = mix(col, graded, uGrade);

      // Subtle cinematic grain & OLED vignette
      float grain = (rand(vUv + fract(uTime)) - 0.5) * 0.007 * min(1., luma * 9.);
      col += grain;
      float vig = 1.0 - dist * dist * uVignette * 1.9;
      col *= clamp(vig, 0.38, 1.0);

      // Bright flash near peak warp transition
      col += vec3(0.85, 0.95, 1.0) * pow(uWarp, 2.2) * 0.55;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Multisample a composer's targets. The canvas's own `antialias` only covers direct draws, so
 * without this every edge drawn through the post pipeline is jagged.
 */
export function smoothEdges(composer: EffectComposer, renderer: THREE.WebGLRenderer): void {
  const samples = renderer.getPixelRatio() < 2 ? 4 : 2; // dense screens need less
  composer.renderTarget1.samples = composer.renderTarget2.samples = samples;
}

export class PostPipeline {
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  readonly lensPass: ShaderPass;
  /** Proper tone mapping + sRGB output, for chambers with realistic (PBR) characters. */
  readonly outputPass: OutputPass;
  private governor: ResolutionGovernor;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Phones and tablets have very dense screens but small GPUs: draw at most 1.5 pixels per point there
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    this.governor = new ResolutionGovernor(this.renderer.getPixelRatio(), Math.min(1, this.renderer.getPixelRatio()));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.composer = new EffectComposer(this.renderer);
    smoothEdges(this.composer, this.renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.85, // strength
      0.48, // radius
      0.28 // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.lensPass = new ShaderPass(DimensionalLensShader);
    this.composer.addPass(this.lensPass);

    this.outputPass = new OutputPass();
    this.outputPass.enabled = false;
    this.composer.addPass(this.outputPass);
  }

  /**
   * The neon chambers were tuned without a final tone-map/sRGB step; realistic chambers
   * (real 3D humans, HDR lighting) need it or skin and materials look wrong.
   */
  /** No lens fringing at all (the island is meant to look clean and painted). */
  cleanLens = false;
  /** Settings → calm visuals: no colour fringing anywhere. */
  calm = false;

  setRealisticOutput(enabled: boolean): void {
    this.outputPass.enabled = enabled;
    this.lensPass.uniforms.uGrade.value = enabled ? 1 : 0;
    this.bloomPass.threshold = enabled ? 1.2 : 0.5;
    this.renderer.toneMappingExposure = enabled ? 0.82 : 1.15;
  }

  /** Once a frame: trade render resolution for a steady frame rate (every view shares this renderer). */
  adapt(dt: number): void {
    if (!this.governor.update(dt)) return;
    this.renderer.setPixelRatio(this.governor.scale);
    this.composer.setPixelRatio(this.governor.scale);
    this.resize(window.innerWidth, Math.max(1, window.innerHeight));
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  render(elapsed: number, strainLevel: number, warpPulse: number): void {
    this.lensPass.uniforms.uTime.value = elapsed;
    this.lensPass.uniforms.uChromatic.value = this.cleanLens || this.calm ? 0 : 0.00015 + strainLevel * 0.0016;
    this.lensPass.uniforms.uWarp.value = warpPulse;
    const bloomBase = this.outputPass.enabled ? 0.17 : 0.47;
    this.bloomPass.strength = bloomBase + strainLevel * 0.45 + warpPulse * 0.7;
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
    this.renderer.dispose();
  }
}
